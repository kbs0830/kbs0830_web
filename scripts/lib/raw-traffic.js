// 未過濾流量（2026-11-06，使用者：「頁底加上沒清洗的瀏覽人數，包含 AI 等等的」）。
//
// 跟 Footer 原本的「共 N 次造訪」是兩套數字，故意分開：
//   - 造訪（/api/visitor-stats POST）：要瀏覽器真的執行 JS 才算，再濾掉 bot UA ——「真人」估計值
//   - 未過濾（這支）：server.js 收到的每一個頁面請求都算，AI 爬蟲、搜尋引擎、掃描器全部包含，
//     只是順便依 User-Agent 分類，看得出來誰在讀這個網站
//
// 只存「分類 → 次數」跟「爬蟲名稱 → 次數」，不存 IP、不存完整 UA、不存網址。
// 不算的只有三種「根本不是外面來的請求」：
//   - 沒有 cf-ipcountry（沒經過 Cloudflare：watchdog/部署健檢打 localhost、本機測試）
//   - UA 含 WindowsPowerShell（watchdog 每 5 分鐘從外網打一次首頁，一天 288 次，是自己）
//   - UA 含 kbs0830-（自己的工具：GitHub 外部監控 kbs0830-uptime、cloudflare-config 回查）
//   - Next.js 的連結預先載入（next-router-prefetch / sec-purpose: prefetch）：畫面上出現連結就會發，
//     不是有人打開那一頁
// 靜態資源（/_next/、圖片、字型）跟 /api/ 也不算：那是同一次瀏覽附帶的請求，不是另一次瀏覽。

const fs = require("node:fs");

const { classify } = require("./bot-patterns");
const { twDate } = require("./tw-time");
const { readJsonForUpdate, writeJsonAtomic } = require("./safe-json");

const ASSET_PATTERN = /\.(?:js|mjs|css|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|mp4|webm)$/i;

/** @param {{ method?: string, url?: string, headers: Record<string, string | string[] | undefined> }} req */
function shouldCount(req) {
  const h = req.headers;
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  if (!h["cf-ipcountry"]) return false;
  const ua = String(h["user-agent"] || "");
  if (ua.includes("WindowsPowerShell") || ua.includes("kbs0830-")) return false;
  if (h["next-router-prefetch"] || /prefetch/i.test(String(h["sec-purpose"] || h["purpose"] || ""))) return false;
  const pathname = (req.url || "/").split("?")[0];
  if (pathname.startsWith("/_next/") || pathname.startsWith("/api/")) return false;
  if (ASSET_PATTERN.test(pathname)) return false;
  return true;
}

function emptyStats() {
  const since = twDate();
  return { since, total: 0, browser: 0, ai: 0, search: 0, bot: 0, names: {} };
}

function readRawTraffic(file) {
  try {
    return { ...emptyStats(), ...JSON.parse(fs.readFileSync(file, "utf8")) };
  } catch {
    return null;
  }
}

// 逐日（日報／週報／月報用，2026-11-25 起）：daily[台灣日期] = { total, browser, ai, search, bot, names }，留 120 天、每天最多 40 個名字
const KEEP_DAYS = 120;
function addDaily(stats, kind, name, now) {
  const date = twDate(now.getTime());
  const daily = (stats.daily = stats.daily || {});
  const d = (daily[date] = daily[date] || { total: 0, browser: 0, ai: 0, search: 0, bot: 0, names: {} });
  d.total += 1;
  d[kind] += 1;
  if (name && (d.names[name] !== undefined || Object.keys(d.names).length < 40)) d.names[name] = (d.names[name] || 0) + 1;
  const dates = Object.keys(daily).sort();
  for (const old of dates.slice(0, Math.max(0, dates.length - KEEP_DAYS))) delete daily[old];
  return stats;
}

// 同步 read-modify-write：理由跟 /api/visitor-stats 一樣（單一 process、中間沒有 await，不會交錯）
function recordRawHit(file, req) {
  if (!shouldCount(req)) return false;
  const { kind, name } = classify(String(req.headers["user-agent"] || ""));
  // 壞檔（不是不存在）不能當成空的再整檔覆寫：readJsonForUpdate 已把壞檔改名保留並記 log，這一次不寫
  const cur = readJsonForUpdate(file);
  if (cur.state === "corrupt") return true;
  const stats = cur.state === "ok" ? { ...emptyStats(), ...cur.value } : emptyStats();
  stats.total += 1;
  stats[kind] += 1;
  if (name) stats.names[name] = (stats.names[name] || 0) + 1;
  addDaily(stats, kind, name, new Date());
  writeJsonAtomic(file, stats); // 寫檔失敗不影響回應，下次還有機會
  return true;
}

module.exports = { classify, shouldCount, readRawTraffic, recordRawHit };
