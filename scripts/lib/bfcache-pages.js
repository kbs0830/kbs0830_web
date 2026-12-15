// @ts-check
// 上一頁快取（bfcache）的白名單（2026-12-01，新技術第五輪 A1）：前門（lib/front-door.js）跟瀏覽器端（shared/layout/BfcacheRefresh.tsx）共用這一份。
//
// 為什麼：Cache Components 讀即時資料的頁（await connection()），Next 一律送
// `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`。Chrome 看到主文件有 no-store 就不放進 bfcache
// （notRestoredReasons 的 "response-cache-control-no-store"），訪客按上一頁要整頁重抓、重新渲染、3D 跟雷達重開。
// Next 不讓 next.config 的 headers() 蓋掉這個值（production 會被它自己的覆寫），所以在前門改：
// 這份清單上的頁，HTML 回應的 no-store 拿掉，改送 `private, no-cache, max-age=0, must-revalidate`：
// - private＋no-cache：Cloudflare 的快取規則是 respect_origin，看到 private／no-cache 照樣 BYPASS，不會開始把即時頁存在邊緣（部署後 curl -sI 看 cf-cache-status）
// - 瀏覽器每次正常進頁照樣回伺服器問（no-cache），只有「上一頁／下一頁」會直接把剛才那頁從記憶體拿回來
// - 從 bfcache 回來時畫面是離開那一刻的資料：BfcacheRefresh 在 pageshow（persisted）時 router.refresh()，useJson 也會重抓
//
// 只放「公開、所有人看到的內容都一樣」的頁。**後台（/admin，Cloudflare Access 後面）、/api、有個人資料或登入狀態的頁不要加**：
// no-store 擋掉 bfcache 正是它們要的（共用電腦登出後按上一頁不能再看到內容）。新的即時頁沒加進來只是維持 no-store，不會出事；
// scripts/lib/bfcache-pages.test.ts 會列出所有 await connection() 的頁，沒在這份、也沒在 KEEP_NO_STORE 的就失敗，提醒你決定要放哪邊。
"use strict";

/** 公開即時頁：前門把 no-store 換成 no-cache，讓上一頁可以用 bfcache */
const BFCACHE_PAGES = [
  "/radar",
  "/radar/zukan",
  "/radar/cards",
  "/airports",
  "/airports/khh",
  "/2026",
  "/status",
  "/stats",
  "/colophon",
  "/en/colophon",
  "/tools/taiwan-fukuoka",
  "/tools/japan-weather",
  "/tools/fukuoka-weather",
  "/tools/osaka-weather",
  "/tools/tokyo-weather",
  "/tools/sapporo-weather",
  "/tools/okinawa-weather",
  "/tools/kyoto-weather",
  "/tools/nagoya-weather",
  "/tools/hiroshima-weather",
  "/tools/sendai-weather",
  "/tools/kumamoto-weather",
  "/tools/taipei-weather",
  "/tools/taichung-weather",
  "/tools/kaohsiung-weather",
  "/tools/kagoshima-weather",
  "/tools/hakodate-weather",
  "/tools/kanazawa-weather",
  "/tools/okayama-weather",
  "/tools/yonago-weather",
  "/tools/miyazaki-weather",
  "/tools/saga-weather",
  "/tools/takamatsu-weather",
  "/tools/matsuyama-weather",
  "/tools/niigata-weather",
  "/tools/ski-weather",
  "/tools/khh-punctuality", // 小港準點率（2026-12-13）：公開、每人看到一樣
  "/credentials", // 公開的證照清單（2026-12-11）；驗證頁 /credentials/<id> 維持 no-store（見 KEEP_NO_STORE）
];

/** 刻意維持 no-store 的即時頁（前綴）：後台 */
const KEEP_NO_STORE = ["/admin", "/credentials/[id]"]; // 驗證頁只給拿到連結的人，不放進 bfcache

const RELAXED = "private, no-cache, max-age=0, must-revalidate";

/** 網址（可以帶 ?query）是不是白名單上的頁 @param {string | undefined} url */
function isBfcachePage(url) {
  let p = String(url || "/").split(/[?#]/)[0];
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return BFCACHE_PAGES.includes(p);
}

/**
 * 前門用：這個回應的 Cache-Control 要不要換掉。回傳新的值，或 null（不動）
 * 只換「GET／HEAD、200、HTML、白名單上的頁、原本有 no-store」：RSC 請求（換頁時 router 抓的資料，帶 rsc 標頭或 _rsc 參數）、
 * Markdown 版（Accept: text/markdown）、404／錯誤頁、API 都不動
 * @param {{ method?: string, url?: string, headers: Record<string, string | string[] | undefined> }} req
 * @param {number | undefined} status
 * @param {Record<string, string | string[] | undefined>} resHeaders
 */
function relaxedCacheControl(req, status, resHeaders) {
  if (process.env.KBS_BFCACHE === "0") return null; // 出問題時的開關：設了重啟前門就回到 no-store
  if ((req.method !== "GET" && req.method !== "HEAD") || status !== 200) return null;
  if (req.headers.rsc !== undefined || /[?&]_rsc=/.test(String(req.url || ""))) return null;
  if (!isBfcachePage(req.url)) return null;
  const type = String(resHeaders["content-type"] || "");
  if (!type.startsWith("text/html")) return null;
  const cc = String(resHeaders["cache-control"] || "");
  if (!/\bno-store\b/i.test(cc)) return null;
  return RELAXED;
}

module.exports = { BFCACHE_PAGES, KEEP_NO_STORE, RELAXED, isBfcachePage, relaxedCacheControl };
