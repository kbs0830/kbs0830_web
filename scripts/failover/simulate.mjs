// 本機模擬「原站掛掉」：不用 wrangler、不碰 Cloudflare、不碰正式站。
// 起三個東西：假原站（可切 ok／530／503 維修／逾時／當掉）、假 Pages（照 Cloudflare Pages 的規則服務 bundle 資料夾）、
// 然後把 core.mjs 的 handler 接在中間，用 Node 的 fetch 打一輪情境、印出結果。
// 用法：node scripts/failover/simulate.mjs <bundle 資料夾>（資料夾用 build-bundle.mjs 產生）
// 同樣的假原站／假 Pages 也給 failover.test.ts 用（那邊用很小的 fixture）。
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHandler } from "./core.mjs";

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

/** 假 Pages：/ → index.html、/a/b → a/b.html 或 a/b/index.html、有副檔名照檔案；找不到回 404.html（狀態 404） */
export function startPagesSim(rawDir) {
  const dir = path.resolve(rawDir);
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent((req.url || "/").split("?")[0]).replace(/\/+$/, "") || "/";
    const candidates = p === "/" ? ["index.html"] : /\.[a-z0-9]+$/i.test(p) ? [p.slice(1)] : [p.slice(1) + ".html", p.slice(1) + "/index.html"];
    for (const c of candidates) {
      const f = path.join(dir, c);
      if (f.startsWith(dir) && fs.existsSync(f) && fs.statSync(f).isFile()) {
        const type = f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : "application/octet-stream";
        res.writeHead(200, { "Content-Type": type, "Cache-Control": "public, max-age=0, must-revalidate" });
        return fs.createReadStream(f).pipe(res);
      }
    }
    const nf = path.join(dir, "404.html");
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    res.end(fs.existsSync(nf) ? fs.readFileSync(nf) : "not found");
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => (server.closeAllConnections?.(), server.close(r))) })),
  );
}

/** 把假原站、假 Pages 接上 handler。originTimeoutMs 縮短，逾時情境才不用等 10 秒 */
export function makeSimHandler({ originUrl, pagesUrl, now = () => Date.now(), originTimeoutMs = 500, breakerMs = 15_000 }) {
  const handler = createHandler(
    {
      fetchOrigin: (req, signal) => fetch(new URL(new URL(req.url).pathname + new URL(req.url).search, originUrl), { method: req.method, headers: req.headers, signal }),
      fetchBackup: (p) => fetch(new URL(p, pagesUrl), { redirect: "manual" }),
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
  const pages = await startPagesSim(dir);
  let clock = 1_000_000;
  const call = makeSimHandler({ originUrl: origin.url, pagesUrl: pages.url, now: () => clock });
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
  await pages.close();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
