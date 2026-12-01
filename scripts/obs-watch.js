// 直播用：盯著 /radar/live，網站出錯（403／5xx／連不上）之後恢復時，叫 OBS 的瀏覽器來源重新載入。
// 為什麼需要：部署換版那幾秒 OBS 的瀏覽器來源會抓到 Cloudflare 或伺服器的錯誤頁；錯誤頁沒有我們的程式，
// 不會自己重新載入，畫面就卡在 403／502（2026-11-29 實例）。畫面載入成功後的斷線由頁面自己的看門狗處理（RadarLiveScreen.tsx）。
// 網站有 frame-ancestors 'none'，不能用 iframe 外殼，所以從 OBS 這側刷新。
//
// 用法：node scripts/obs-watch.js            （常駐；啟動時機見 Startup 資料夾的 start-live-stream.bat）
//   OBS_WS=ws://localhost:4455  OBS_SOURCE=瀏覽器  WATCH_URL=https://kbs0830.com/radar/live  WATCH_DRY=1（只印不刷新）
// OBS 要開 WebSocket（工具 → WebSocket 伺服器設定）；目前沒設密碼，有密碼要另外處理。
// 同時只會跑一份（綁本機 port 47831 當鎖）。CommonJS，不要改成 ESM。

"use strict";
const net = require("node:net");
const { setTimeout: sleep } = require("node:timers/promises");

const WS_URL = process.env.OBS_WS || "ws://localhost:4455";
const SOURCE = process.env.OBS_SOURCE || "瀏覽器";
const URL_TO_WATCH = process.env.WATCH_URL || "https://kbs0830.com/radar/live";
const DRY = process.env.WATCH_DRY === "1";
const EVERY_MS = Number(process.env.WATCH_EVERY_MS) || 10_000;
const LOCK_PORT = Number(process.env.WATCH_LOCK_PORT) || 47831;

const log = (...a) => console.log(new Date().toISOString(), ...a);

/** 叫 OBS 重新載入瀏覽器來源（等同屬性視窗的「重新整理目前頁面的快取」按鈕） */
function refreshObs() {
  if (DRY) return Promise.resolve("dry-run");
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
      if (m.op === 2) ws.send(JSON.stringify({ op: 6, d: { requestType: "PressInputPropertiesButton", requestId: "r", requestData: { inputName: SOURCE, propertyName: "refreshnocache" } } }));
      if (m.op === 7) {
        clearTimeout(timer);
        ws.close();
        if (m.d.requestStatus?.result) resolve("ok");
        else reject(new Error(`OBS 回 ${m.d.requestStatus?.code} ${m.d.requestStatus?.comment ?? ""}`));
      }
    };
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

  log(`開始監看 ${URL_TO_WATCH} → OBS 來源「${SOURCE}」${DRY ? "（dry-run）" : ""}`);
  let badSince = 0;
  for (;;) {
    const status = await probe();
    if (status === 200) {
      if (badSince) {
        log(`恢復（壞了 ${Math.round((Date.now() - badSince) / 1000)} 秒），重新載入 OBS 瀏覽器來源`);
        try {
          log("OBS:", await refreshObs());
          badSince = 0;
        } catch (err) {
          log("刷新失敗，下一輪再試：", err.message); // badSince 保留 → 下一輪再刷
        }
      }
    } else if (!badSince) {
      badSince = Date.now();
      log(`異常（HTTP ${status || "連不上"}），等恢復後刷新`);
    }
    await sleep(EVERY_MS);
  }
}

main().catch((err) => {
  log("意外結束：", err && err.message ? err.message : err);
  process.exit(1);
});
