// 本機模擬「原站掛掉」：不用 wrangler、不碰 Cloudflare、不碰正式站。
// 起兩個東西：假原站（可切 ok／530／503 維修／逾時／當掉）、假 Azure Blob（記憶體；用正式的 publish-azure.mjs 把 bundle 傳進去、正式的 createAzureBackup 讀出來），
// 然後把 core.mjs 的 handler 接在中間，用 Node 的 fetch 打一輪情境、印出結果。
// 用法：node scripts/failover/simulate.mjs <bundle 資料夾>（資料夾用 build-bundle.mjs 產生）
// 同樣的假原站／假 Azure Blob 也給 failover.test.ts 用（那邊用很小的 fixture）。
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
import { createHandler } from "./core.mjs";
import { createAzureBackup } from "./azure-blob.mjs";
import { publishBundle } from "./publish-azure.mjs";

/** 假原站：mode 可隨時改。ok＝回一頁正常 HTML；530＝Cloudflare Tunnel 斷線時的樣子；503＝維修頁；hang＝不回應；reset＝直接斷線；500＝程式錯誤 */
export function startOriginSim() {
  const state = { mode: "ok", hits: 0 };
  const server = http.createServer((req, res) => {
    state.hits++;
    if (state.mode === "hang") return; // 不回應，等 Worker 逾時
    if (state.mode === "reset") return req.socket.destroy();
    if (state.mode === "530") {
      res.writeHead(530, { "Content-Type": "text/html", Server: "cloudflare" });
      return res.end("error code: 1033");
    }
    if (state.mode === "503") {
      res.writeHead(503, { "Content-Type": "text/html" });
      return res.end("<!-- kbs0830-maintenance --><h1>維修中</h1>");
    }
    if (state.mode === "500") {
      res.writeHead(500, { "Content-Type": "text/plain" });
      return res.end("boom");
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "s-maxage=31536000" });
    res.end(`<!doctype html><html lang="zh-Hant"><head><title>ORIGIN</title></head><body>ORIGIN ${req.url}</body></html>`);
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve({ state, url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => (server.closeAllConnections?.(), server.close(r))) })),
  );
}

/**
 * 假 Azure Blob（記憶體）：path-style（/<account>/<container>/<blob>，跟 Azurite 一樣）。支援 List Blobs（含 marker 分頁、Encoded 名稱）、GET／PUT／DELETE。
 * 認證只看 SAS：sig 要是這個模擬器發出去的（issueSas）、sr=c、se 沒過期（用 sim.now()）、sp 含該操作需要的權限（讀 r、寫 w、刪 d、列 l）。
 * 簽名演算法本身是 Azure 的事（入口網站產生），這裡只模擬「token 有效／過期／權限不夠」三種結果。
 * 錯誤格式照 Azure：403 AuthenticationFailed（過期、簽名錯）、403 AuthorizationPermissionMismatch（權限不夠）、404 BlobNotFound，並帶 x-ms-error-code。
 * PUT 要有 x-ms-blob-type: BlockBlob；有 Content-MD5 就驗（不符回 400 Md5Mismatch）；Azure 自己算 Content-MD5 放進列表。
 */
export function startAzureSim({ account = "testaccount", container = "failover", pageSize = 5000, nowMs = () => Date.now() } = {}) {
  const store = new Map(); // key → { body, headers }
  const sasTokens = new Map(); // sig → { permissions, expiresMs }
  const stats = { puts: 0, gets: 0, deletes: 0, lists: 0, badAuth: 0 };
  const md5 = (b) => crypto.createHash("md5").update(b).digest("base64");
  const xmlEsc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let sigSeq = 0;
  /** 發一組 SAS（像入口網站 Shared access tokens 頁產生的字串）。expiresMs 預設一年後 */
  const issueSas = ({ permissions = "r", expiresMs = nowMs() + 365 * 86_400_000, resource = "c" } = {}) => {
    const sig = `sig-${++sigSeq}-${crypto.randomBytes(6).toString("hex")}`;
    sasTokens.set(sig, { permissions, expiresMs });
    return `sp=${permissions}&st=2026-01-01T00%3A00%3A00Z&se=${encodeURIComponent(new Date(expiresMs).toISOString().replace(/\.\d{3}Z$/, "Z"))}&spr=https&sv=2023-11-03&sr=${resource}&sig=${sig}`;
  };
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    const deny = (status, code) => {
      res.writeHead(status, { "Content-Type": "application/xml", "x-ms-error-code": code });
      res.end(`<?xml version="1.0"?><Error><Code>${code}</Code><Message>${code} sig=${u.searchParams.get("sig") ?? ""}</Message></Error>`); // 故意把 sig 放進錯誤訊息：測「錯誤訊息不外洩簽名」
    };
    const sas = sasTokens.get(u.searchParams.get("sig") ?? "");
    const m = /^\/([^/]+)\/([^/]+)\/?(.*)$/.exec(u.pathname);
    const need = req.method === "PUT" ? "w" : req.method === "DELETE" ? "d" : u.searchParams.get("comp") === "list" ? "l" : "r";
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      if (!sas || u.searchParams.get("sr") !== "c" || sas.expiresMs <= nowMs()) {
        stats.badAuth++;
        return deny(403, "AuthenticationFailed");
      }
      if (!sas.permissions.includes(need)) {
        stats.badAuth++;
        return deny(403, "AuthorizationPermissionMismatch");
      }
      if (!m || m[1] !== account || m[2] !== container) return deny(404, "ContainerNotFound");
      const key = decodeURIComponent(m[3]);
      if (req.method === "PUT") {
        if (req.headers["x-ms-blob-type"] !== "BlockBlob") return deny(400, "MissingRequiredHeader");
        const body = Buffer.concat(chunks);
        if (req.headers["content-md5"] && req.headers["content-md5"] !== md5(body)) return deny(400, "Md5Mismatch");
        stats.puts++;
        store.set(key, {
          body,
          headers: {
            "content-type": req.headers["x-ms-blob-content-type"],
            "content-encoding": req.headers["x-ms-blob-content-encoding"],
            "cache-control": req.headers["x-ms-blob-cache-control"],
          },
        });
        res.writeHead(201, { "Content-MD5": md5(body) });
        return res.end();
      }
      if (req.method === "DELETE") {
        stats.deletes++;
        if (!store.delete(key)) return deny(404, "BlobNotFound");
        res.writeHead(202);
        return res.end();
      }
      if (req.method === "GET" && u.searchParams.get("comp") === "list") {
        stats.lists++;
        const prefix = u.searchParams.get("prefix") ?? "";
        const keys = [...store.keys()].filter((k) => k.startsWith(prefix)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
        const start = Number(u.searchParams.get("marker") || 0);
        const page = keys.slice(start, start + pageSize);
        const more = start + pageSize < keys.length;
        const name = (k) => (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(k) ? `<Name Encoded="true">${encodeURIComponent(k)}</Name>` : `<Name>${xmlEsc(k)}</Name>`);
        const xml =
          `<?xml version="1.0"?><EnumerationResults ServiceEndpoint="x" ContainerName="${container}"><Blobs>` +
          page.map((k) => `<Blob>${name(k)}<Properties><Content-Length>${store.get(k).body.length}</Content-Length><Content-MD5>${md5(store.get(k).body)}</Content-MD5><BlobType>BlockBlob</BlobType></Properties></Blob>`).join("") +
          `</Blobs><NextMarker>${more ? start + pageSize : ""}</NextMarker></EnumerationResults>`;
        res.writeHead(200, { "Content-Type": "application/xml" });
        return res.end(xml);
      }
      if (req.method === "GET") {
        stats.gets++;
        const o = store.get(key);
        if (!o) return deny(404, "BlobNotFound");
        const h = Object.fromEntries(Object.entries(o.headers).filter(([, v]) => v));
        res.writeHead(200, { ...h, "x-ms-request-id": "sim", "x-ms-blob-type": "BlockBlob", ETag: '"0x8DC"' });
        return res.end(o.body);
      }
      res.writeHead(405);
      res.end();
    });
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => {
      const endpoint = `http://127.0.0.1:${server.address().port}`;
      resolve({
        store,
        stats,
        issueSas,
        /** 寫入用（r a c w d l）與唯讀（r）的 cfg；sas 直接是 token 字串 */
        cfg: { account, container, endpoint, sas: issueSas({ permissions: "racwdl" }) },
        readCfg: { account, container, endpoint, sas: issueSas({ permissions: "r" }) },
        close: () => new Promise((r) => (server.closeAllConnections?.(), server.close(r))),
      });
    }),
  );
}

/** 把假原站、假 Azure 接上 handler（備份用正式的 createAzureBackup 讀，讀的是「唯讀 SAS」那組 cfg）。originTimeoutMs 縮短，逾時情境才不用等 10 秒 */
export function makeSimHandler({ originUrl, azureCfg, now = () => Date.now(), originTimeoutMs = 500, breakerMs = 15_000 }) {
  const handler = createHandler(
    {
      // 字串相接，不用 new URL(path, base)：path 是 `//evil.com` 時會被當成 protocol-relative URL 連去別的主機（真的 Worker 把整個 request 往下送，沒有這個問題；這裡是模擬器自己要小心）
      fetchOrigin: (req, signal) => {
        const u = new URL(req.url);
        const target = originUrl.replace(/\/+$/, "") + u.pathname.replace(/^\/+/, "/") + u.search;
        if (!target.startsWith(originUrl)) throw new Error("模擬器：目標不是假原站");
        return fetch(target, { method: req.method, headers: req.headers, signal });
      },
      fetchBackup: createAzureBackup(azureCfg),
      now,
    },
    { originTimeoutMs, breakerMs },
  );
  return (url, init = {}, env = { FORCE_FAILOVER_ALLOWED: "1" }) => handler(new Request(url, init), env);
}

async function main() {
  const dir = path.resolve(process.argv[2] || "");
  if (!process.argv[2] || !fs.existsSync(path.join(dir, "index.html"))) {
    console.error("用法：node scripts/failover/simulate.mjs <bundle 資料夾>（先用 build-bundle.mjs 產生）");
    process.exit(2);
  }
  const origin = await startOriginSim();
  const az = await startAzureSim();
  const t0 = Date.now();
  const first = await publishBundle({ dir, cfg: az.cfg });
  console.log(`第一次發佈到假 Azure：上傳 ${first.upload} 檔／壓縮後 ${(first.bytesUpload / 1e6).toFixed(1)} MB／${Math.round((Date.now() - t0) / 1000)} 秒`);
  const second = await publishBundle({ dir, cfg: az.cfg });
  console.log(`第二次（內容沒變）：上傳 ${second.upload}（應該只有 manifest 以外的 0 檔）、跳過 ${second.skipped}`);
  let clock = 1_000_000;
  const call = makeSimHandler({ originUrl: origin.url, azureCfg: az.readCfg, now: () => clock });
  const BASE = "https://kbs0830.com";
  const rows = [];
  const run = async (label, mode, url, init) => {
    origin.state.mode = mode;
    const t = performance.now();
    const res = await call(BASE + url, init);
    const body = init?.method === "POST" ? "" : await res.text();
    const ms = Math.round(performance.now() - t);
    rows.push({
      情境: label,
      原站: mode,
      網址: url,
      狀態: res.status,
      "X-Failover": res.headers.get("x-failover") ?? "-",
      原因: res.headers.get("x-failover-reason") ?? "-",
      橫幅: body.includes("kbs-failover-css") ? "有" : "無",
      來源: body.includes("ORIGIN") ? "原站" : body ? "備份" : "-",
      毫秒: ms,
    });
  };
  await run("正常", "ok", "/");
  await run("Tunnel 斷線 530", "530", "/");
  clock += 20_000; // 斷路器過期
  await run("維修頁 503", "503", "/blog");
  clock += 20_000;
  await run("原站逾時", "hang", "/en");
  await run("斷路器開著（不再等原站）", "hang", "/ja");
  clock += 20_000;
  await run("連線被重設", "reset", "/privacy");
  clock += 20_000;
  await run("備份沒有的頁面", "530", "/radar");
  await run("靜態檔", "530", "/favicon.ico");
  await run("客戶端換頁 RSC", "530", "/blog?_rsc=abc", { headers: { rsc: "1" } });
  await run("上報 POST", "530", "/api/web-vitals", { method: "POST", body: "{}" });
  await run("API GET（原樣回錯誤）", "530", "/api/weather");
  clock += 20_000;
  await run("單頁 500（不觸發斷路器）", "500", "/blog");
  clock += 20_000;
  await run("原站恢復", "ok", "/");
  console.table(rows);
  await origin.close();
  await az.close();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
