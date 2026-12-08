// 直播用：盯著 /radar/live，網站出錯（403／5xx／連不上）之後恢復時，叫 OBS 的瀏覽器來源重新載入。
// 為什麼需要：部署換版那幾秒 OBS 的瀏覽器來源會抓到 Cloudflare 或伺服器的錯誤頁；錯誤頁沒有我們的程式，
// 不會自己重新載入，畫面就卡在 403／502（2026-11-29 實例）。畫面載入成功後的斷線由頁面自己的看門狗處理（RadarLiveScreen.tsx）。
// 網站有 frame-ancestors 'none'，不能用 iframe 外殼，所以從 OBS 這側刷新。
//
// 用法：node scripts/obs-watch.js            （常駐；啟動時機見 Startup 資料夾的 start-live-stream.bat）
//   OBS_WS=ws://localhost:4455  OBS_SOURCE=瀏覽器  WATCH_URL=https://kbs0830.com/radar/live  WATCH_DRY=1（只印不刷新）
// OBS 要開 WebSocket（工具 → WebSocket 伺服器設定）；目前沒設密碼，有密碼要另外處理。
// 2026-12-02：部署（data/deploying.lock）或前門 pid 變了（data/frontdoor-code.json）一律在結束後刷新一次，不靠探到錯誤（重啟只有幾秒，會漏探）。
// 2026-12-02 另加「看畫面」：每 2 分鐘從 OBS 抓一張小圖（GetSourceScreenshot），畫面是錯誤頁（大片白底）而網站回 200 就刷新；
// 連刷 3 次還是錯誤頁就寄告警信（scripts/obs-alert.ps1，走 watchdog 同一套 Send-Alert 冷卻）。判斷在 scripts/lib/obs-screen-check.js。
// 2026-12-08 另加「直播金鑰檢查」：每 5 分鐘讀 OBS 瀏覽器來源網址，沒帶 k= 或不對就補回（scripts/lib/obs-key-fix.js），狀態寫 data/obs-live-key.json。
// 同時只會跑一份（綁本機 port 47833 當鎖；舊版用 47831，新版啟動時若偵測到舊版還在就並行，不去殺它）。CommonJS，不要改成 ESM。

"use strict";
const net = require("node:net");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { setTimeout: sleep } = require("node:timers/promises");
const { isDeploying, readFrontdoorPid, createDeployTracker } = require("./lib/obs-deploy-watch");
const { analyzePng, createScreenTracker } = require("./lib/obs-screen-check");
const { checkAndFix, createKeyTracker, writeStatus } = require("./lib/obs-key-fix");
const { readEnvFile } = require("./lib/env-file");

const WS_URL = process.env.OBS_WS || "ws://localhost:4455";
const SOURCE = process.env.OBS_SOURCE || "瀏覽器";
const URL_TO_WATCH = process.env.WATCH_URL || "https://kbs0830.com/radar/live";
const DRY = process.env.WATCH_DRY === "1";
const EVERY_MS = Number(process.env.WATCH_EVERY_MS) || 10_000;
const FAST_MS = Number(process.env.WATCH_FAST_MS) || 2_000; // 部署中、等恢復時縮短探測間隔
const SETTLE_MS = Number(process.env.WATCH_SETTLE_MS) || 3_000; // 網站回 200 後讓 server 先暖一下再刷
const DATA_DIR = process.env.WATCH_DATA_DIR || path.join(__dirname, "..", "data");
const LOCK_PORT = Number(process.env.WATCH_LOCK_PORT) || 47833;
const OLD_LOCK_PORT = Number(process.env.WATCH_OLD_LOCK_PORT) || 47831; // 舊版（2026-12-02 之前）的鎖
const SHOT_EVERY_MS = Number(process.env.WATCH_SHOT_EVERY_MS) || 120_000; // 看畫面的間隔
const SHOT_RECHECK_MS = Number(process.env.WATCH_SHOT_RECHECK_MS) || 30_000; // 畫面刷新後多久再看一次
const KEY_EVERY_MS = Number(process.env.WATCH_KEY_EVERY_MS) || 300_000; // 直播金鑰檢查間隔（2026-12-08）
const KEY_FIRST_MS = Number(process.env.WATCH_KEY_FIRST_MS) || 45_000; // 開機後第一次檢查（OBS 通常已經起來）
const KEY_RETRY_MS = Number(process.env.WATCH_KEY_RETRY_MS) || 60_000; // 沒好的時候縮短重試間隔
const LAST_SHOT = path.join(os.tmpdir(), "kbs-obs-watch-last.png"); // 只留最後一張，方便除錯

const log = (...a) => console.log(new Date().toISOString(), ...a);

/** 對 OBS WebSocket 送一個請求，回 responseData（每次一條新連線，用完就關） */
function obsRequest(requestType, requestData) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL);
    const timer = setTimeout(() => {
      ws.close();
      reject(new Error("OBS 沒回應"));
    }, 8_000);
    ws.onerror = () => {
      clearTimeout(timer);
      reject(new Error("連不上 OBS WebSocket"));
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data));
      if (m.op === 0) ws.send(JSON.stringify({ op: 1, d: { rpcVersion: 1 } }));
      if (m.op === 2) ws.send(JSON.stringify({ op: 6, d: { requestType, requestId: "r", requestData } }));
      if (m.op === 7) {
        clearTimeout(timer);
        ws.close();
        if (m.d.requestStatus?.result) resolve(m.d.responseData ?? {});
        else reject(new Error(`OBS 回 ${m.d.requestStatus?.code} ${m.d.requestStatus?.comment ?? ""}`));
      }
    };
  });
}

/** 叫 OBS 重新載入瀏覽器來源（等同屬性視窗的「重新整理目前頁面的快取」按鈕） */
async function refreshObs() {
  if (DRY) return "dry-run";
  await obsRequest("PressInputPropertiesButton", { inputName: SOURCE, propertyName: "refreshnocache" });
  return "ok";
}

/** 從 OBS 抓瀏覽器來源的小圖（寬 320），回 PNG 位元組；只在暫存資料夾留最後一張 */
async function grabFrame() {
  const r = await obsRequest("GetSourceScreenshot", { sourceName: SOURCE, imageFormat: "png", imageWidth: 320, imageHeight: 180 });
  const png = Buffer.from(String(r.imageData).replace(/^data:image\/\w+;base64,/, ""), "base64");
  try { fs.writeFileSync(LAST_SHOT, png); } catch { /* 寫不進去不影響判斷 */ }
  return png;
}

/** 畫面連刷幾次都還是錯誤頁：呼叫 obs-alert.ps1（Windows PowerShell 5.1，裡面用 notify.ps1 的 Send-Alert，有冷卻） */
function sendStuckAlert(detail) {
  if (DRY) { log("（dry-run）會寄告警信：", detail); return; }
  const script = path.join(__dirname, "obs-alert.ps1");
  execFile("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Detail", detail], { windowsHide: true, timeout: 60_000 }, (err, out) => {
    log("告警信：", err ? `失敗 ${err.message}` : String(out).trim() || "已呼叫");
  });
}

/**
 * 直播金鑰檢查（2026-12-08）：OBS 瀏覽器來源網址指向 /radar/live 但沒有 k= 或 k= 不對，就補回 RADAR_LIVE_KEY。
 * 金鑰不進 log／信／data：只記代碼。補不回來連續超過 10 分鐘寄告警信（scripts/obs-key-alert.ps1，冷卻 6 小時）。
 */
async function keyCheck(keyTracker) {
  const key = String(readEnvFile().RADAR_LIVE_KEY ?? "");
  const obs = {
    getUrl: async () => {
      const r = await obsRequest("GetInputSettings", { inputName: SOURCE });
      return String(r.inputSettings?.url ?? "");
    },
    setUrl: async (url) => {
      await obsRequest("SetInputSettings", { inputName: SOURCE, inputSettings: { url }, overlay: true });
    },
  };
  const r = await checkAndFix(obs, key, { dry: DRY });
  const now = Date.now();
  const t = keyTracker.observe(r, now);
  writeStatus(DATA_DIR, r, now, t.fixedAt);
  if (r.status !== "ok") log(`直播金鑰：${r.status}（${r.reason}）`);
  if (t.alert) sendKeyAlert(r.reason);
  return r.status === "fail";
}

/** 補不回直播金鑰：呼叫 obs-key-alert.ps1（Windows PowerShell 5.1，Send-Alert 有冷卻）。只傳代碼 */
function sendKeyAlert(reason) {
  if (DRY) { log("（dry-run）會寄金鑰告警信：", reason); return; }
  const script = path.join(__dirname, "obs-key-alert.ps1");
  execFile("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Reason", reason], { windowsHide: true, timeout: 60_000 }, (err, out) => {
    log("金鑰告警信：", err ? `失敗 ${err.message}` : String(out).trim() || "已呼叫");
  });
}

async function probe() {
  try {
    const res = await fetch(URL_TO_WATCH, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(8_000), headers: { "user-agent": "kbs-obs-watch" } });
    await res.arrayBuffer();
    return res.status;
  } catch {
    return 0; // 連不上／逾時
  }
}

async function main() {
  // 單一執行個體：綁不到 port 就代表已經有一份在跑
  await new Promise((resolve) => {
    const srv = net.createServer().once("error", () => {
      log("已經有一份在跑，結束");
      process.exit(0);
    });
    srv.listen(LOCK_PORT, "127.0.0.1", resolve);
  });
  // 舊版用 47831 當鎖、而且不會換成新程式：還在的話兩份並行（刷新可能重複一次，沒關係），不去殺它
  await new Promise((resolve) => {
    const probeOld = net.createServer().once("error", () => {
      log("舊版還在（port " + OLD_LOCK_PORT + " 被佔），兩份並行，下次開機後只剩新版");
      resolve();
    });
    probeOld.listen(OLD_LOCK_PORT, "127.0.0.1", () => probeOld.close(resolve));
  });

  log(`開始監看 ${URL_TO_WATCH} → OBS 來源「${SOURCE}」${DRY ? "（dry-run）" : ""}`);
  const tracker = createDeployTracker();
  let badSince = 0;
  const screen = createScreenTracker({ maxRefresh: 3 });
  let wasBusy = false;
  let nextShotAt = Date.now() + SHOT_EVERY_MS;
  const keyTracker = createKeyTracker();
  let nextKeyAt = Date.now() + KEY_FIRST_MS;
  for (;;) {
    const state = tracker.observe({ deploying: isDeploying(DATA_DIR), pid: readFrontdoorPid(DATA_DIR) });
    if (state.busy && !wasBusy) log("偵測到部署開始，探測改成每 2 秒，部署結束後刷新 OBS");
    wasBusy = state.busy;
    const status = await probe();
    if (status === 200) {
      if (badSince || state.pending) {
        const why = state.pending ? `部署結束，刷新 OBS（${state.reason}）` : `恢復（壞了 ${Math.round((Date.now() - badSince) / 1000)} 秒），重新載入 OBS 瀏覽器來源`;
        log(why);
        await sleep(SETTLE_MS);
        try {
          log("OBS:", await refreshObs());
          badSince = 0;
          tracker.done();
        } catch (err) {
          log("刷新失敗，下一輪再試：", err.message); // badSince／待刷新 保留 → 下一輪再刷
        }
      }
    } else if (!badSince) {
      badSince = Date.now();
      log(`異常（HTTP ${status || "連不上"}），等恢復後刷新`);
    }
    // 看畫面：網站正常、沒在部署、沒有待刷新時才看（那些情況前面已經處理，畫面本來就可能是錯誤頁）
    if (status === 200 && !state.busy && !state.pending && !badSince && Date.now() >= nextShotAt) {
      nextShotAt = Date.now() + SHOT_EVERY_MS;
      try {
        const r = analyzePng(await grabFrame());
        const action = screen.observe(r.isError);
        if (action !== "ok") log(`畫面看起來是錯誤頁（淺色像素 ${(r.lightRatio * 100).toFixed(0)}%、平均亮度 ${r.meanLuma.toFixed(0)}），網站回 200 → ${action}（第 ${screen.refreshes} 次刷新）`);
        if (action === "refresh") {
          log("OBS:", await refreshObs());
          nextShotAt = Date.now() + SHOT_RECHECK_MS; // 刷完很快再看一次，沒好就接著刷
        } else if (action === "alert") {
          sendStuckAlert(`${screen.refreshes} refreshes did not help; light pixels ${(r.lightRatio * 100).toFixed(0)}%`);
        }
      } catch (err) {
        log("看畫面失敗（略過這次）：", err.message);
      }
    }
    // 直播金鑰：不管網站狀態，只看 OBS 那側的網址（沒好就每分鐘重試，OBS 還在開的時候也會自己好）
    if (Date.now() >= nextKeyAt) {
      let failed = true;
      try { failed = await keyCheck(keyTracker); } catch (err) { log("金鑰檢查失敗（略過這次）：", err.message); }
      nextKeyAt = Date.now() + (failed ? KEY_RETRY_MS : KEY_EVERY_MS);
    }
    await sleep(state.busy || state.pending || badSince ? FAST_MS : EVERY_MS);
  }
}

main().catch((err) => {
  log("意外結束：", err && err.message ? err.message : err);
  process.exit(1);
});
