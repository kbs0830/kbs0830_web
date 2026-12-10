// 本機模擬「原站掛掉」：不用 wrangler、不碰 Cloudflare、不碰正式站。
// 起兩個東西：假原站（可切 ok／530／503 維修／逾時／當掉）、假 S3（記憶體；用正式的 publish-s3.mjs 把 bundle 傳進去、正式的 createS3Backup 讀出來），
// 然後把 core.mjs 的 handler 接在中間，用 Node 的 fetch 打一輪情境、印出結果。
// 用法：node scripts/failover/simulate.mjs <bundle 資料夾>（資料夾用 build-bundle.mjs 產生）
// 同樣的假原站／假 S3 也給 failover.test.ts 用（那邊用很小的 fixture）。
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
import { createHandler } from "./core.mjs";
import { createS3Backup } from "./s3.mjs";
import { publishBundle } from "./publish-s3.mjs";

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
 * 假 S3（記憶體）：path-style（/<bucket>/<key>）。支援 ListObjectsV2（含分頁、encoding-type=url）、GET／PUT／DELETE 物件。
 * 會檢查有帶 SigV4 的 Authorization（Credential 的 access key 要對），簽名內容本身不驗（簽名正確性由 sigv4 的官方向量測試負責）。
 * missingStatus：物件不存在回 403（bucket 沒給 ListBucket 權限時真 S3 的行為）或 404。
 */
export function startS3Sim({ bucket = "test-bucket", accessKeyId = "AKIATESTKEY", pageSize = 1000, missingStatus = 404 } = {}) {
  const store = new Map(); // key → { body, headers }
  const stats = { puts: 0, gets: 0, deletes: 0, lists: 0, badAuth: 0 };
  const md5 = (b) => crypto.createHash("md5").update(b).digest("hex");
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    const auth = req.headers.authorization ?? "";
    if (!auth.startsWith(`AWS4-HMAC-SHA256 Credential=${accessKeyId}/`) || !req.headers["x-amz-date"] || !req.headers["x-amz-content-sha256"]) {
      stats.badAuth++;
      res.writeHead(403, { "Content-Type": "application/xml" });
      return res.end("<Error><Code>InvalidAccessKeyId</Code></Error>");
    }
    const m = /^\/([^/]+)\/?(.*)$/.exec(u.pathname);
    if (!m || m[1] !== bucket) {
      res.writeHead(404);
      return res.end("<Error><Code>NoSuchBucket</Code></Error>");
    }
    const key = decodeURIComponent(m[2]);
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      if (req.method === "PUT") {
        stats.puts++;
        const body = Buffer.concat(chunks);
        store.set(key, { body, headers: { "content-type": req.headers["content-type"], "content-encoding": req.headers["content-encoding"], "cache-control": req.headers["cache-control"] } });
        res.writeHead(200, { ETag: `"${md5(body)}"` });
        return res.end();
      }
      if (req.method === "DELETE") {
        stats.deletes++;
        store.delete(key);
        res.writeHead(204);
        return res.end();
      }
      if (req.method === "GET" && key === "") {
        stats.lists++;
        const prefix = u.searchParams.get("prefix") ?? "";
        const keys = [...store.keys()].filter((k) => k.startsWith(prefix)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
        const start = Number(u.searchParams.get("continuation-token") || 0);
        const page = keys.slice(start, start + pageSize);
        const more = start + pageSize < keys.length;
        const enc = (k) => encodeURIComponent(k).replace(/%2F/g, "/");
        const xml =
          `<?xml version="1.0"?><ListBucketResult><IsTruncated>${more}</IsTruncated>` +
          page.map((k) => `<Contents><Key>${enc(k)}</Key><ETag>&quot;${md5(store.get(k).body)}&quot;</ETag><Size>${store.get(k).body.length}</Size></Contents>`).join("") +
          (more ? `<NextContinuationToken>${start + pageSize}</NextContinuationToken>` : "") +
          "</ListBucketResult>";
        res.writeHead(200, { "Content-Type": "application/xml" });
        return res.end(xml);
      }
      if (req.method === "GET") {
        stats.gets++;
        const o = store.get(key);
        if (!o) {
          res.writeHead(missingStatus, { "Content-Type": "application/xml" });
          return res.end("<Error><Code>NoSuchKey</Code></Error>");
        }
        const h = Object.fromEntries(Object.entries(o.headers).filter(([, v]) => v));
        res.writeHead(200, h);
        return res.end(o.body);
      }
      res.writeHead(405);
      res.end();
    });
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () =>
      resolve({
        store,
        stats,
        cfg: { bucket, region: "ap-northeast-1", accessKeyId, secretAccessKey: "secret-for-tests", endpoint: `http://127.0.0.1:${server.address().port}` },
        close: () => new Promise((r) => (server.closeAllConnections?.(), server.close(r))),
      }),
    ),
  );
}

/** 把假原站、假 S3 接上 handler（備份用正式的 createS3Backup 讀）。originTimeoutMs 縮短，逾時情境才不用等 10 秒 */
export function makeSimHandler({ originUrl, s3cfg, now = () => Date.now(), originTimeoutMs = 500, breakerMs = 15_000 }) {
  const handler = createHandler(
    {
      // 字串相接，不用 new URL(path, base)：path 是 `//evil.com` 時會被當成 protocol-relative URL 連去別的主機（真的 Worker 把整個 request 往下送，沒有這個問題；這裡是模擬器自己要小心）
      fetchOrigin: (req, signal) => {
        const u = new URL(req.url);
        const target = originUrl.replace(/\/+$/, "") + u.pathname.replace(/^\/+/, "/") + u.search;
        if (!target.startsWith(originUrl)) throw new Error("模擬器：目標不是假原站");
        return fetch(target, { method: req.method, headers: req.headers, signal });
      },
      fetchBackup: createS3Backup(s3cfg),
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
  const s3 = await startS3Sim();
  const t0 = Date.now();
  const first = await publishBundle({ dir, cfg: s3.cfg });
  console.log(`第一次發佈到假 S3：上傳 ${first.upload} 檔／壓縮後 ${(first.bytesUpload / 1e6).toFixed(1)} MB／${Math.round((Date.now() - t0) / 1000)} 秒`);
  const second = await publishBundle({ dir, cfg: s3.cfg });
  console.log(`第二次（內容沒變）：上傳 ${second.upload}（應該只有 manifest 以外的 0 檔）、跳過 ${second.skipped}`);
  let clock = 1_000_000;
  const call = makeSimHandler({ originUrl: origin.url, s3cfg: s3.cfg, now: () => clock });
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
  await s3.close();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
