// 部署後把 Cloudflare 邊緣快取重新填滿（2026-11-29）。deploy.ps1 在「Deploy succeeded」之後丟到背景跑，不拖慢部署。
//
// 為什麼：頁面 HTML 是 s-maxage 一年、Cloudflare 會快取，但每次部署都清掉（scripts/cloudflare-config.ps1 -Purge，/_next/ 不清），
// 那天一天部署 97 次，快取幾乎一直是空的：實測 MISS 的頁面 TTFB 約 0.9 秒、HIT 約 0.46 秒，訪客幾乎每次都要回到家裡的桌機拿。
// 這支照 sitemap 把每一頁經過 Cloudflare 打一次，台灣的邊緣節點就有新版了（別國的節點還是第一個訪客填）。
//
// - UA 帶 kbs0830-：未過濾流量（scripts/lib/raw-traffic.js）、真人統計（isBrowserUA）都不算它
// - 一次 3 個請求，不搶正式站；no-store 的頁面（/radar 這種即時頁）Cloudflare 本來就不快取，打了也只是 BYPASS
// - 又有新的部署開始預熱時，舊的這輪自己停（logs/edge-warm.run 記著最新一輪的 id）
// 手動跑：node scripts/edge-warm.js
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const SITE = "https://kbs0830.com";
const UA = "kbs0830-edge-warm (refill Cloudflare cache after deploy)";
const logDir = process.env.LOGS_DIR || path.join(__dirname, "..", "logs");
const runFile = path.join(logDir, "edge-warm.run");
const logFile = path.join(logDir, "edge-warm.log");
const runId = `${process.pid}-${Date.now()}`;

const log = (line) => {
  fs.mkdirSync(logDir, { recursive: true });
  fs.appendFileSync(logFile, `[${new Date().toISOString()}] ${line}\n`);
};
const superseded = () => {
  try {
    return fs.readFileSync(runFile, "utf8").trim() !== runId;
  } catch {
    return false;
  }
};

async function get(url) {
  const t = Date.now();
  try {
    const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20_000), redirect: "manual" });
    await res.arrayBuffer();
    return { status: res.status, cache: res.headers.get("cf-cache-status") || "-", ms: Date.now() - t };
  } catch (e) {
    return { status: 0, cache: "ERR", ms: Date.now() - t, err: e instanceof Error ? e.message : String(e) };
  }
}

async function main() {
  fs.mkdirSync(logDir, { recursive: true });
  fs.writeFileSync(runFile, runId);
  const t0 = Date.now();
  const xml = await (await fetch(`${SITE}/sitemap.xml`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20_000) })).text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => u.startsWith(SITE));
  const tally = {};
  let i = 0;
  let stopped = false;
  const worker = async () => {
    while (i < urls.length) {
      if (superseded()) { stopped = true; return; }
      const r = await get(urls[i++]);
      tally[r.cache] = (tally[r.cache] || 0) + 1;
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  const summary = Object.entries(tally).map(([k, n]) => `${k} ${n}`).join("、");
  log(`${stopped ? "被新的一輪取代，停在" : "完成"} ${i}/${urls.length} 頁，${Math.round((Date.now() - t0) / 1000)} 秒（預熱前狀態：${summary}）`);
}

main().catch((e) => log(`失敗：${e instanceof Error ? e.message : e}`));
