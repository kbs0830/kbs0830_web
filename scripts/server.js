// 自訂 production server：包一層 request/error log，寫進 logs/server.log。
// 用這個取代 `next start` 直接當 Task Scheduler 的 Action，
// 這樣才有實際的 server 端 log 可以查（之前完全沒有 —— server 掛了/回應異常都只能用 curl 反推）。
//
// 2026-12-01（TODO U1）起這支是「前門」：對外的 port（3000）一直是這個 process 在聽，Next 跑在子行程 scripts/next-worker.js
// （一個槽一個，只聽 127.0.0.1 的隨機 port），請求由 lib/front-door.js 原樣轉過去。部署時新版先在旁邊開好、健檢過了才切，
// 舊版等手上的請求跑完再關——網站不用停（以前每次部署停 3.5～4.7 秒、一天 30～47 次）。切換由 deploy.ps1 透過 scripts/frontdoor-ctl.js 叫。
// 請求 log、訪客統計、404 統計、回應時間、維修模式、雷達輪詢都留在前門：只有一個 process 寫這些檔，換槽也不會中斷。
//
// 注意：這個檔案本身就是 Task Scheduler 直接追蹤的那個 node.exe process。2026-07 全白頁面事件的根因是
// 「wrapper 開子行程、stop 殺不乾淨、子行程佔著 port」——現在的子行程不碰對外的 port，而且 IPC 一斷（前門被砍）就自己結束，
// Stop-ScheduledTask 照樣一次停乾淨（見 next-worker.js）。
// 前門自己有問題時的退路：data/frontdoor.disabled 存在（或環境變數 KBS_FRONT_DOOR=0）就退回舊的單一 process 模式（Next 跑在這個 process 裡），
// 重啟排程工作就生效；deploy.ps1 找不到前門會自動改用以前的「停排程 → 換槽 → 再啟動」。

// 正式站一律 production：next.config.ts 的 CSP 依 NODE_ENV 決定要不要給 dev 用的 eval／websocket，
// 用 next() 程式化啟動時 Next 不會自己設（`next start` CLI 才會）。要在 require("next") 之前
process.env.NODE_ENV = "production";

const path = require("node:path");
const { redactUrl } = require("./lib/redact-url");
const { setPeerHeader } = require("./lib/peer-header");
const { rotateIfNeeded: rotateLog, cleanStaleTmp } = require("./lib/log-rotate");
const fs = require("node:fs");
const http = require("node:http");
const { recordRawHit } = require("./lib/raw-traffic");
const { recordNotFound } = require("./lib/not-found");
const { createRecorder } = require("./lib/response-times");
const { startRadarPoller } = require("./lib/radar");
const { startRadarHealthPoller } = require("./lib/radar-health");
const { startHostHealthPoller } = require("./lib/host-health");
const { createProxy } = require("./lib/front-door");
const { createSlotManager, resolveSlot, warmUp } = require("./lib/slots");
const { recordCode } = require("./lib/frontdoor-code");
const { startProcHealth } = require("./lib/proc-health");
const { createRequestLog } = require("./lib/request-log");
const nodeReports = require("./lib/node-reports");

// projectDir＝正式站資料夾：data/、logs/、node_modules/、.env.local 都在這裡（Task Scheduler 直接跑這支 server.js）。
const projectDir = path.join(__dirname, "..");
// DATA_DIR／LOGS_DIR 可以從外面指到暫存資料夾（2026-11-29）：手動測試的 32xx server 之前一定寫正式站的 data/、logs/——
// 訪客統計、Web Vitals 這幾個路徑是寫死的，測試想換也換不掉；測試的請求 log 也混進 server.log，一小時就滿 5MB 輪替掉。
// 正式站（Task Scheduler）沒設這兩個變數，跟以前一樣
const dataDir = process.env.DATA_DIR || path.join(projectDir, "data");

// deploy.ps1 輪流 build 到兩個槽，data/next-dist-dir.txt 記著目前上線的是哪一槽（next.config.ts 讀 NEXT_DIST_DIR）。
// 2026-11-28（TODO C13）起槽放在乾淨副本 .live/ 裡（git worktree，只有已 push 的程式碼）：指標檔寫 ".live/.next-a"
// → 程式（appDir）在 .live，資料、log 還是用這裡的。舊格式 ".next-a" 就是這個資料夾本身（退回舊版時用得到）。
// 手動測試（3200）直接設 NEXT_DIST_DIR，同樣可以寫 ".live/.next-test"；沒有指標檔就是預設的 .next。
// 指標檔一律看正式站資料夾那份（測試的 DATA_DIR 裡沒有；測試本來就自己設 NEXT_DIST_DIR）
const distDirFile = path.join(projectDir, "data", "next-dist-dir.txt");
const slotSpec = process.env.NEXT_DIST_DIR || (fs.existsSync(distDirFile) ? fs.readFileSync(distDirFile, "utf8").trim() : "") || ".next";
const { appDir } = resolveSlot(projectDir, slotSpec);

// Task Scheduler 的工作沒有設「開始位置」，process.cwd() 會是 C:\Windows\System32。
// src/features/blog/lib/blog.ts 用 process.cwd() 找 content/blog：已 prerender 的文章沒差，但不存在的
// slug（掃描器亂打的 /blog/.env、/blog/wp-login.php）要即時渲染，readdirSync 找不到資料夾
// → 500 而不是 404（2026-11-05 才發現，Search Console 的 5xx 也有一部分是這個）。
// 切到 appDir：文章、架構圖 SVG、git log（/changelog）都讀乾淨副本裡的（前門模式由 lib/slots.js 把每個 worker 的 cwd 設成它那槽的 appDir）
process.chdir(appDir);
const logDir = process.env.LOGS_DIR || path.join(projectDir, "logs");

const envFile = path.join(projectDir, ".env.local");
// .env.local 在正式站資料夾（不進 git，.live 裡只有部署時複製的一份）：先載入這裡的，改了金鑰重啟就生效、不用等部署。
// 已經有的環境變數不蓋（Next 自己載入時也不蓋）：手動測試用 RADAR_HOST= 關掉雷達要照樣有效。
// 前門模式這個 process 沒有 Next，雷達輪詢要的 RADAR_HOST 只能靠這裡載入（worker 會繼承這些環境變數）
if (fs.existsSync(envFile)) {
  for (const [k, v] of Object.entries(require("./lib/env-file").readEnvFile(envFile))) {
    if (!(k in process.env)) process.env[k] = v;
  }
}
const logFile = path.join(logDir, "server.log");
const MAX_LOG_BYTES = 5 * 1024 * 1024; // 5MB，超過就輪替成 .log.1～.log.5（lib/log-rotate.js，2026-12-13 起多留幾份）

if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });

// 結構化 log（2026-12-13，使用者：「你幫我多做log，記錄伺服器各種問題以方便之後抓封包找問題～」）：
//   logs/health/   前門自己每分鐘的記憶體、event loop 延遲、handle 數；啟動（含上次是不是被砍掉）、結束原因、未處理的例外（lib/proc-health.js）
//   logs/requests/ 5xx 與 >2 秒的慢請求逐筆、其餘每分鐘彙總（lib/request-log.js；不記 IP、Cookie、查詢字串）
//   （logs/outbound/ 對外請求在 Next worker 裡記，見 src/shared/server/outbound-log.ts）
// 都是批次非同步寫、留 14 天、有總量上限，寫壞了不影響網站。看：node scripts/logs.js
/** @type {{ target: () => ({ inflight: number } | null) } | null} */
let slotsForHealth = null;
const health = startProcHealth({
  role: "frontdoor",
  logsDir: logDir,
  port: Number(process.env.PORT) || 3000,
  stateFile: path.join(logDir, "health", `.state-frontdoor-${Number(process.env.PORT) || 3000}.json`),
  extra: () => {
    const t = slotsForHealth && slotsForHealth.target();
    return t ? { inflight: t.inflight } : {};
  },
});
const requestLog = createRequestLog({ logsDir: logDir });

// Node 診斷報告（2026-12-13，lib/node-reports.js）：12/13 03:28 上線中的 worker 以 0xC0000005 死掉、原因不明，下次要有證據。
// worker 由 lib/slots.js 在 fork 時帶 --report-* 選項；前門自己在這裡從程式開同一套。報告只留最新 10 份
const reportDir = nodeReports.reportDirOf(logDir);
try {
  fs.mkdirSync(reportDir, { recursive: true });
  nodeReports.applyToSelf(reportDir);
  nodeReports.pruneReports(reportDir);
} catch {
  // 開不了報告也不影響網站
}

// 訪客來源國家統計的資料檔路徑（實際讀寫在 src/app/api/visitor-stats/route.ts，
// 由前端 VisitorStats.tsx 執行 JS 之後主動回報，不是這裡對每個 request 做判斷——
// 2026-07 才發現舊做法只看 User-Agent 有沒有寫 "bot" 完全擋不住偽裝成瀏覽器的掃描器，
// 混進了一筆假的訪客國家）。
// Task Scheduler 啟動這個 process 時沒有設定 working directory（process.cwd() 會是
// C:\Windows\System32 之類的地方，不是專案根目錄），所以把絕對路徑用環境變數傳給
// 那支 API route，不要讓那邊自己用 process.cwd() 猜路徑。
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
// 沒有個別環境變數的資料檔（admin.db 等）：shared/server/data-file.ts 用 DATA_DIR；草稿（不進 git，.live 裡沒有）用這裡的
process.env.DATA_DIR = process.env.DATA_DIR || dataDir;
process.env.BLOG_DRAFTS_DIR = process.env.BLOG_DRAFTS_DIR || path.join(projectDir, "content", "drafts");
process.env.VISITOR_STATS_FILE = process.env.VISITOR_STATS_FILE || path.join(dataDir, "visitor-stats.json");
process.env.WEB_VITALS_FILE = process.env.WEB_VITALS_FILE || path.join(dataDir, "web-vitals.json");
// 未過濾流量（含 AI 爬蟲／搜尋引擎／掃描器）：跟上面的「造訪」相反，這份就是要在 server 端對每個
// request 計數，才數得到不執行 JS 的爬蟲。細節見 lib/raw-traffic.js
process.env.RAW_TRAFFIC_FILE = process.env.RAW_TRAFFIC_FILE || path.join(dataDir, "raw-traffic.json");
// 404 統計（決策表 C3，lib/not-found.js）：週報用。測試時可以從外面指到暫存檔
const notFoundFile = process.env.NOT_FOUND_FILE || path.join(dataDir, "not-found.json");
// Cloudflare 每天的流量數字（src/features/stats/lib/cloudflare-analytics.ts 一小時抓一次、合併存在這裡）
process.env.CLOUDFLARE_STATS_FILE = process.env.CLOUDFLARE_STATS_FILE || path.join(dataDir, "cloudflare-daily.json");
// CSP report-only 的違規回報（src/app/api/csp-report/route.ts）
process.env.CSP_REPORT_FILE = process.env.CSP_REPORT_FILE || path.join(dataDir, "csp-reports.json");
// 訪客分析明細（src/features/stats/lib/visit-detail.ts）：頁面、來源、裝置、時段、新訪客
process.env.VISITS_DETAIL_FILE = process.env.VISITS_DETAIL_FILE || path.join(dataDir, "visits-detail.json");
// 新功能上線 12 小時（deploy.ps1 寫，分頁圖示櫻花粉）
process.env.FEATURE_RELEASE_FILE = process.env.FEATURE_RELEASE_FILE || path.join(dataDir, "feature-release.json");
// 自家 FR24 雷達的彙總（lib/radar.js；下面 prepare 之後開始每 5 秒讀，.env.local 要有 RADAR_HOST）
process.env.RADAR_FILE = process.env.RADAR_FILE || path.join(dataDir, "radar.json");
process.env.RADAR_HEALTH_FILE = process.env.RADAR_HEALTH_FILE || path.join(dataDir, "radar-health.json");
// 維運狀態頁 /status（src/features/ops/lib/status.ts）：watchdog 每 5 分鐘一行的可用率、deploy.log、watchdog.log
process.env.UPTIME_FILE = process.env.UPTIME_FILE || path.join(dataDir, "uptime.log");
process.env.LOGS_DIR = logDir;

// 寫 log 本身不能讓前門出錯（2026-12-13 健檢 §6.7）：輪替、寫檔都包 try，寫不進檔案至少還有 stdout
function log(line) {
  const msg = `[${new Date().toISOString()}] ${line}\n`;
  try {
    rotateLog(logFile, MAX_LOG_BYTES);
    fs.appendFileSync(logFile, msg);
  } catch {
    // 磁碟滿、被防毒鎖住：這一行只出現在 stdout
  }
  try {
    process.stdout.write(msg);
  } catch {
    // stdout 被關掉（排程工作沒有主控台）
  }
}

// 原子寫入留下的 `<檔名>.<pid>.tmp`（寫到一半 process 被砍）：開機清一次超過 10 分鐘的（健檢 §10-5，那天 data/ 有 2 個）
{
  const stale = cleanStaleTmp(dataDir);
  if (stale.length) log(`清掉 data/ 裡 ${stale.length} 個殘留暫存檔：${stale.join(", ")}`);
}

// 維修模式（2026-11-12）：data/maintenance.flag 存在時，頁面請求回 503＋維修頁（分頁圖示是琥珀色的視窗）。
// 開關：powershell -File scripts\maintenance.ps1 -On "原因"／-Off。檔案內容就是頁面上顯示的說明。
// 只擋「頁面」：/_next/、/api/、/status/、有副檔名的靜態檔照常放行——Cloudflare 快取裡的頁面還會來要 JS／CSS，
// 擋掉的話已經快取的頁面也會壞。watchdog、外部監控看到這頁不會當成網站掛了（見 watchdog.ps1／uptime.yml）。
// MAINTENANCE_FLAG：測試用，指到別的檔案（不然在這台桌機測維修模式會讓正式站真的進入維修）
const maintenanceFlag = process.env.MAINTENANCE_FLAG || path.join(dataDir, "maintenance.flag");
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function serveMaintenance(req, res) {
  if (!fs.existsSync(maintenanceFlag)) return false;
  const p = (req.url || "/").split("?")[0];
  if (p.startsWith("/_next/") || p.startsWith("/api/") || p.startsWith("/status/") || /\.[a-z0-9]+$/i.test(p)) return false;
  let reason = "";
  try {
    reason = fs.readFileSync(maintenanceFlag, "utf8").trim();
  } catch {}
  res.writeHead(503, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Retry-After": "600",
  });
  res.end(`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<!-- kbs0830-maintenance -->
<title>維修中 · Maintenance — PINGWEI LI</title><meta name="robots" content="noindex">
<link rel="icon" href="/status/maintenance.svg" type="image/svg+xml">
<style>body{margin:0;min-height:100svh;display:flex;align-items:center;justify-content:center;background:#fafaf8;color:#1a1a1a;font-family:system-ui,"Noto Sans TC",sans-serif;padding:24px;box-sizing:border-box}
main{max-width:420px;text-align:center}img{width:72px;height:72px}h1{font-weight:300;font-size:28px;margin:24px 0 8px}
p{color:#6b6b6b;line-height:1.8;margin:0 0 6px;font-size:15px}.en{font-size:13px}</style></head>
<body><main><img src="/status/maintenance.svg" alt=""><h1>維修中 · Maintenance</h1>
<p>${escapeHtml(reason || "網站正在維護，很快就回來。")}</p><p class="en">Back soon. Please try again in a few minutes.</p></main></body></html>`);
  return true;
}

// 預熱（2026-11-26／U2）：邏輯搬到 lib/slots.js（前門模式在切槽「之前」就先對新版打一輪，訪客不會碰到冷的新版）
function startWarmUp(p) {
  if (process.env.KBS_NO_WARMUP) return;
  warmUp(p)
    .then((r) => log(`warmup done ${r.paths} paths ${r.ms}ms`))
    .catch(() => {});
}

const port = Number(process.env.PORT) || 3000;
// 測試 server 時間到自己關（2026-11-29）：不是 3000（正式站）的就預設 2 小時後結束，SERVER_TTL_MIN 可以改、0＝不關。
// 那天有一個 3201 的測試 server 被 session 丟到背景後沒人關，開了一個多小時，還一直輪詢雷達、跟正式站搶同一個暫存檔
const ttlMin = process.env.SERVER_TTL_MIN !== undefined ? Number(process.env.SERVER_TTL_MIN) : port === 3000 ? 0 : 120;
if (ttlMin > 0) {
  setTimeout(() => {
    log(`test server on :${port} reached SERVER_TTL_MIN=${ttlMin}, exiting`);
    health.setExitReason(`ttl ${ttlMin}min`);
    process.exit(0);
  }, ttlMin * 60_000).unref();
}
// 正式站（3000）用「高於正常」的 CPU 優先順序（2026-11-29）：那天 18:14～18:32 好幾個 session 同時 build、跑 E2E，
// 正式站跟它們搶 CPU，首頁 10 秒沒回應、watchdog 重啟也救不回來，掛了約 18 分鐘。訪客的請求應該排在開發工作前面。
// 只調到 ABOVE_NORMAL（不用管理員權限；HIGH 會連系統服務都搶）。測試 server 由 scripts/test-server.js 調成低於正常。
// Windows 的子行程不會繼承 ABOVE_NORMAL（低於正常會繼承），所以 worker 要自己調：帶 KBS_WORKER_PRIORITY 過去
if (port === 3000) {
  try {
    require("node:os").setPriority(require("node:os").constants.priority.PRIORITY_ABOVE_NORMAL);
  } catch (e) {
    log(`[WARN] 調不了 CPU 優先順序：${e && e.message}`);
  }
}
// 回應時間趨勢（lib/response-times.js，TODO W4）：記憶體累積、每 5 分鐘寫進 data/response-times.json
process.env.RESPONSE_TIMES_FILE = process.env.RESPONSE_TIMES_FILE || path.join(dataDir, "response-times.json");
const responseTimes = createRecorder(process.env.RESPONSE_TIMES_FILE);
setInterval(() => responseTimes.flush(), 5 * 60_000).unref();
process.on("exit", () => responseTimes.flush());

/** 每個對外請求都經過這層：log、未過濾流量、404 統計、回應時間、維修模式。inner 是「真的處理請求」的那段（轉給 worker，或單一 process 模式的 Next） */
function withAccessLog(inner) {
  return (req, res) => {
    const start = Date.now();
    res.on("finish", () => {
      // 本機自己人的工具（開機預熱、部署後的 320px 檢查）成功的請求不寫（2026-11-30）：
      // 320px 檢查用真的瀏覽器開 sitemap 每一頁，一輪幾千行，一天部署幾十次，server.log（5MB）半天就輪替掉。4xx／5xx 照寫。
      // UA 誰都能偽造，所以還要「本機直連、沒經過 Cloudflare」：cloudflared 也是從 127.0.0.1 連進來，但一定帶 cf-connecting-ip；
      // 區網別台不是 loopback。外面的人把 UA 改成 kbs0830- 也藏不掉自己的請求（edge-warm.js 經過 Cloudflare，照寫）
      const from = req.socket.remoteAddress || "";
      const local = (from === "127.0.0.1" || from === "::1" || from === "::ffff:127.0.0.1") && !req.headers["cf-connecting-ip"];
      const ownTool = local && res.statusCode < 400 && String(req.headers["user-agent"] || "").includes("kbs0830-");
      if (!ownTool) log(`${req.method} ${redactUrl(req.url)} ${res.statusCode} ${Date.now() - start}ms`);
      recordRawHit(process.env.RAW_TRAFFIC_FILE, req);
      recordNotFound(notFoundFile, req, res.statusCode);
      responseTimes.record(req, Date.now() - start);
      requestLog.record(req, res, Date.now() - start);
    });
    if (serveMaintenance(req, res)) return;
    // 後台門禁要的「真正的對端位址」：單一 process 模式（Next 直接處理）在這裡蓋；前門模式在 lib/front-door.js 轉送時也會蓋（lib/peer-header.js）
    setPeerHeader(req.headers, req.socket);
    inner(req, res);
  };
}

// 前門自己的程式版本（2026-12-01，lib/frontdoor-code.js）：部署只換 Next 槽，這個 process 載入的程式（這支＋require 進來的 scripts/lib）
// 改了不會跟著換。開好之後把 require.cache 裡的檔案跟雜湊寫進 data/frontdoor-code.json，deploy.ps1（frontdoor-ctl.js code）比對磁碟、
// 有變就重啟前門；watchdog 比對上線那一槽的 commit，落後就寄信。10 分鐘補記一次後來才 require 的檔
const codeFile = path.join(dataDir, "frontdoor-code.json");
let codeManifest = null;
function recordOwnCode(mode) {
  try {
    const r = recordCode({ root: projectDir, file: codeFile, mode, port, previous: codeManifest });
    if (!codeManifest) log(`front door code ${r.commit ? r.commit.slice(0, 7) : "(沒有 git commit)"} hash ${r.codeHash}（${r.count} 個檔，${codeFile}）`);
    else if (r.added.length) log(`front door code：後來載入 ${r.added.join(", ")}，hash → ${r.codeHash}`);
    codeManifest = r.manifest;
  } catch (e) {
    log(`[WARN] 前門版本紀錄寫不進去：${e && e.message}`);
  }
}

// MQTT over WebSocket（2026-12-15，期末專題：自家雷達事件推播給 Android App；lib/mqtt-broker.js、lib/radar-mqtt.js、docs/mqtt.md）。
// .env.local 的 MQTT_ENABLED=1 才載入（沒開＝跟以前完全一樣：模組不 require、/mqtt 一般請求 404、WebSocket 426）。
// 掛在前門的 upgrade 路徑 /mqtt：部署換 Next 槽時前門不重啟，App 的連線不會斷。外面經 Cloudflare Tunnel，不開新 port
const mqttEnabled = /^(1|true|on|yes)$/i.test(String(process.env.MQTT_ENABLED || "").trim());
const mqtt = mqttEnabled ? require("./lib/mqtt-broker").createMqttBroker({ log, ...require("./lib/mqtt-broker").optionsFromEnv(process.env) }) : null;
const radarEvents = mqtt ? require("./lib/radar-mqtt").createRadarEvents({ publish: mqtt.publish, log }) : null;
if (mqtt) log(`MQTT broker on ws://localhost:${port}/mqtt（只能訂閱 kbs/radar/#${process.env.MQTT_USERNAME && process.env.MQTT_PASSWORD ? "，要帳密" : "，匿名"}）`);

function afterListen(mode) {
  log(`server ready on http://localhost:${port} (pid ${process.pid}, ${mode})`);
  recordOwnCode(mode);
  setInterval(() => recordOwnCode(mode), 10 * 60_000).unref();

  // 自家雷達：.env.local 的 RADAR_HOST（上面已經從正式站資料夾的 .env.local 載入）。
  // 沒設就不跑；RADAR_FILE 可以從外面指定（本機測試不要寫到正式的 data/radar.json）。前門模式下換槽也不會中斷輪詢
  if (process.env.RADAR_HOST) {
    startRadarPoller({ host: process.env.RADAR_HOST, file: process.env.RADAR_FILE, log, onTick: radarEvents ? radarEvents.onTick : undefined });
    log(`radar poller started (${process.env.RADAR_FILE})`);
    // 樹莓派本身的健康（溫度、供電、記憶卡），每 15 分鐘 SSH 讀一次，只給後台看（lib/radar-health.js）
    // 順便把樹莓派的系統 log 存一份到 logs/pi/（PI_LOG_DIR 可以改；本機測試不要寫到正式的資料夾）
    const piLogDir = process.env.PI_LOG_DIR || path.join(logDir, "pi");
    const piCursor = process.env.PI_LOG_CURSOR || path.join(dataDir, "pi-journal-cursor.txt");
    if (startRadarHealthPoller({ host: process.env.RADAR_HOST, file: process.env.RADAR_HEALTH_FILE, radarFile: process.env.RADAR_FILE, journalDir: piLogDir, cursorFile: piCursor, log }))
      log(`radar health poller started (${process.env.RADAR_HEALTH_FILE}; log → ${piLogDir})`);
  } else if (mqtt) {
    // 沒設 RADAR_HOST（測試站預設）：還是給一份 status，訂閱的人才知道為什麼沒有事件
    mqtt.publish("kbs/radar/status", { v: 1, online: false, reason: "not-configured", t: Date.now() }, { retain: true });
  }

  // 主機硬體紀錄（2026-12-02，lib/host-health.js）：只有正式站（3000）開，測試站／預覽站不要每台各開一個取樣器。HOST_HEALTH=1 強制開、0 關
  if (process.env.HOST_HEALTH === "1" || (port === 3000 && process.env.HOST_HEALTH !== "0")) {
    const hostFile = process.env.HOST_HEALTH_FILE || path.join(dataDir, "host-health.json");
    const hostLogDir = process.env.HOST_LOG_DIR || path.join(logDir, "host");
    startHostHealthPoller({ file: hostFile, logDir: hostLogDir, deployLock: path.join(dataDir, "deploying.lock"), log });
    log(`host health poller started (${hostFile}; log → ${hostLogDir})`);
  }

  // 2026-08 發現整站每隔約 3 天會完全沒回應一次（watchdog 自動重啟恢復，見
  // watchdog.log），process 沒有崩潰也沒有任何例外 log，事發前後都很安靜——
  // 懷疑是 Next.js 16.x 已知的幾個 fetch()/stream 相關 memory leak
  // （這個專案唯一的 server-side fetch() 在 /api/spotify/now-playing）。
  // 這段只是低成本的診斷用途：定期把記憶體/uptime 寫進同一份 server.log，
  // 下次再發生時才有實際數據可以比對，而不是像現在這樣事發前一片空白。
  // 前門模式下這行是前門自己的；Next 的記憶體由 worker 每 30 分鐘自己寫一行（[next <槽> pid …] MEM …）
  setInterval(() => {
    const m = process.memoryUsage();
    const mb = (n) => (n / 1048576).toFixed(1);
    log(
      `MEM rss=${mb(m.rss)}MB heapUsed=${mb(m.heapUsed)}MB ` +
        `external=${mb(m.external)}MB arrayBuffers=${mb(m.arrayBuffers)}MB ` +
        `uptime=${(process.uptime() / 3600).toFixed(1)}h`
    );
  }, 30 * 60 * 1000).unref();
}

const frontDoorOff = process.env.KBS_FRONT_DOOR === "0" || fs.existsSync(path.join(dataDir, "frontdoor.disabled"));

if (frontDoorOff) {
  // ── 單一 process 模式（2026-12-01 以前的做法，留著當退路）：Next 跑在這個 process 裡，換槽要重啟
  const { distDir } = resolveSlot(projectDir, slotSpec);
  process.env.NEXT_DIST_DIR = distDir;
  const next = require("next");
  const app = next({ dev: false, dir: appDir });
  const handle = app.getRequestHandler();
  app
    .prepare()
    .then(() => {
      const server = http.createServer(
        withAccessLog(async (req, res) => {
          try {
            if (mqtt && mqtt.handleHttp(req, res)) return;
            await handle(req, res);
          } catch (err) {
            log(`ERROR ${req.method} ${redactUrl(req.url)} ${err && err.stack ? err.stack : err}`);
            res.statusCode = 500;
            res.end("Internal Server Error");
          }
        }),
      );
      // 單一 process 模式以前沒有接 upgrade（Node 直接斷線）；MQTT 開著才接 /mqtt，其他一樣斷
      if (mqtt)
        server.on("upgrade", (req, socket, head) => {
          log(`UPGRADE ${redactUrl(req.url)} ${String(req.headers.upgrade || "")}`);
          if (mqtt.matches(req) && !fs.existsSync(maintenanceFlag)) return mqtt.handleUpgrade(req, socket, head);
          socket.on("error", () => {});
          socket.destroy();
        });
      server.listen(port, () => {
        afterListen(`single process, ${slotSpec}`);
        startWarmUp(port);
      });
    })
    .catch((err) => {
      log(`FATAL startup error: ${err && err.stack ? err.stack : err}`);
      health.setExitReason(`fatal startup: ${err && err.message ? err.message : err}`);
      process.exit(1);
    });
} else {
  // ── 前門模式：先把指標檔指的那一槽開好，才開始聽對外的 port（跟以前一樣：port 有在聽＝網站能用，watchdog／Wait-SiteReady 照舊）
  const slots = createSlotManager({
    projectDir,
    stateFile: path.join(dataDir, "frontdoor.json"),
    publicPort: port,
    log,
    workerEnv: port === 3000 ? { KBS_WORKER_PRIORITY: "above_normal" } : {},
    warm: !process.env.KBS_NO_WARMUP,
    onEvent: (ev, fields) => health.event(ev, fields),
    reportDir,
    healthDir: path.join(logDir, "health"),
  });
  slotsForHealth = slots;
  process.on("exit", () => slots.removeState());
  slots
    .start(slotSpec)
    .then(async (w) => {
      const proxy = createProxy({ getTarget: slots.target, staticFallbackDirs: slots.staticFallbackDirs, log });
      const server = http.createServer(withAccessLog(mqtt ? (req, res) => mqtt.handleHttp(req, res) || proxy.handle(req, res) : proxy.handle));
      // WebSocket 也要過維修模式、寫 log（2026-12-01 安全審查：不然 upgrade 會繞過 withAccessLog）。維修中直接回 503 斷線
      server.on("upgrade", (req, socket, head) => {
        log(`UPGRADE ${redactUrl(req.url)} ${String(req.headers.upgrade || "")}`);
        if (fs.existsSync(maintenanceFlag)) {
          socket.end("HTTP/1.1 503 Service Unavailable\r\nRetry-After: 600\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
          return;
        }
        if (mqtt && mqtt.matches(req)) return mqtt.handleUpgrade(req, socket, head);
        proxy.upgrade(req, socket, head);
      });
      // cloudflared 跟前門之間的 keep-alive 連線留久一點（預設 5 秒）：少一點重新握手
      server.keepAliveTimeout = 65_000;
      server.headersTimeout = 70_000;
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, resolve);
      });
      const controlPort = await slots.listenControl();
      afterListen(`front door → ${slotSpec} on 127.0.0.1:${w.port}, control 127.0.0.1:${controlPort}`);
      startWarmUp(w.port);
    })
    .catch((err) => {
      log(`FATAL startup error: ${err && err.stack ? err.stack : err}`);
      health.setExitReason(`fatal startup: ${err && err.message ? err.message : err}`);
      process.exit(1);
    });
}

process.on("uncaughtException", (err) => log(`UNCAUGHT EXCEPTION: ${err && err.stack ? err.stack : err}`));
process.on("unhandledRejection", (err) => log(`UNHANDLED REJECTION: ${err && err.stack ? err.stack : err}`));
process.on("SIGTERM", () => { log("received SIGTERM, shutting down"); health.setExitReason("SIGTERM"); process.exit(0); });
process.on("SIGINT", () => { log("received SIGINT, shutting down"); health.setExitReason("SIGINT"); process.exit(0); });
