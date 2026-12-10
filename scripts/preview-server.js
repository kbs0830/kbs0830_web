// 預覽站的 server（TODO U3，2026-11-30）：排程工作「kbs0830_Preview」直接執行這支（node.exe 直接追蹤，不包 wrapper，理由同 scripts/server.js）。
// 做的事只有「設好環境變數、再載入 scripts/server.js」：
//   - PORT=3300（3000 正式站、3100 CI、3200～3299 手動測試）
//   - NEXT_DIST_DIR：程式在乾淨副本 .preview（git worktree，scripts/preview-deploy.ps1 build 的），跟正式站的 .live 一樣的做法。
//     2026-12-01 起跟正式站一樣兩個槽輪流用（.preview/.next-preview-a／-b），上線的是哪一槽記在 data-preview/next-dist-dir.txt；
//     部署時由前門零停機切換（preview-deploy.ps1 → frontdoor-ctl.js --data data-preview），這裡只在開機時讀指標檔。
//     沒有指標檔（第一次）就是舊的單槽 .preview/.next-preview
//   - DATA_DIR／LOGS_DIR 指到 data-preview／logs-preview：**不碰正式的 data／logs**——統計、Web Vitals、問我紀錄、後台資料庫都寫到這裡，
//     預覽站的訪問不會混進正式的訪客統計，也不會寫正式的 server.log；前門的狀態檔 frontdoor.json 也在 data-preview（不會跟正式站的搞混）
//   - 不讀真的雷達（RADAR_HOST 空字串）、不記機場看板、不預熱 AI、不用 Spotify／YouTube 金鑰以外的東西都照 .env.local（唯讀）
//   - SERVER_TTL_MIN=0：常駐，不會 2 小時自己關
// 只有 Cloudflare Access 放行的人（站長）進得來；Access 擋掉其他人，所以不用另外做 noindex（爬蟲到不了登入頁後面）。
//
// 測試用（模擬預覽站、不碰 3300 跟正式的 data-preview）：PREVIEW_PORT、PREVIEW_DATA_DIR、PREVIEW_LOGS_DIR、SERVER_TTL_MIN 可以從外面指定，
// 搭配 `preview-deploy.ps1 -Port <同一個> -DataDir <同一個>`。
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const repo = path.join(__dirname, "..");
const dataDir = process.env.PREVIEW_DATA_DIR || path.join(repo, "data-preview");
const logsDir = process.env.PREVIEW_LOGS_DIR || path.join(repo, "logs-preview");
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(logsDir, { recursive: true });

// 上線的槽：只認 .preview/.next-preview、-a、-b 三種寫法（指標檔被寫壞也不會跑去開別的資料夾）；指到的槽不在就退回舊的單槽
const LEGACY_SLOT = ".preview/.next-preview";
function pickSlot() {
  let spec = "";
  try {
    spec = fs.readFileSync(path.join(dataDir, "next-dist-dir.txt"), "utf8").trim().replaceAll("\\", "/");
  } catch {
    return LEGACY_SLOT;
  }
  if (!/^\.preview\/\.next-preview(-[ab])?$/.test(spec)) return LEGACY_SLOT;
  return fs.existsSync(path.join(repo, spec)) ? spec : LEGACY_SLOT;
}

Object.assign(process.env, {
  PORT: process.env.PREVIEW_PORT || "3300",
  NEXT_DIST_DIR: pickSlot(),
  DATA_DIR: dataDir,
  LOGS_DIR: logsDir,
  RADAR_HOST: "",
  AIRPORT_DELAY_RECORDER: "0",
  OLLAMA_PREWARM: "0",
  SERVER_TTL_MIN: process.env.SERVER_TTL_MIN || "0",
});

require("./server.js");
