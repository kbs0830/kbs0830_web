// 預覽站的 server（TODO U3，2026-11-30）：排程工作「kbs0830_Preview」直接執行這支（node.exe 直接追蹤，不包 wrapper，理由同 scripts/server.js）。
// 做的事只有「設好環境變數、再載入 scripts/server.js」：
//   - PORT=3300（3000 正式站、3100 CI、3200～3299 手動測試）
//   - NEXT_DIST_DIR=.preview/.next-preview：程式在乾淨副本 .preview（git worktree，scripts/preview-deploy.ps1 build 的），跟正式站的 .live 一樣的做法
//   - DATA_DIR／LOGS_DIR 指到 data-preview／logs-preview：**不碰正式的 data／logs**——統計、Web Vitals、問我紀錄、後台資料庫都寫到這裡，
//     預覽站的訪問不會混進正式的訪客統計，也不會寫正式的 server.log
//   - 不讀真的雷達（RADAR_HOST 空字串）、不記機場看板、不預熱 AI、不用 Spotify／YouTube 金鑰以外的東西都照 .env.local（唯讀）
//   - SERVER_TTL_MIN=0：常駐，不會 2 小時自己關
// 只有 Cloudflare Access 放行的人（站長）進得來；Access 擋掉其他人，所以不用另外做 noindex（爬蟲到不了登入頁後面）。
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const repo = path.join(__dirname, "..");
const dataDir = path.join(repo, "data-preview");
const logsDir = path.join(repo, "logs-preview");
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(logsDir, { recursive: true });

Object.assign(process.env, {
  PORT: process.env.PREVIEW_PORT || "3300",
  NEXT_DIST_DIR: ".preview/.next-preview",
  DATA_DIR: dataDir,
  LOGS_DIR: logsDir,
  RADAR_HOST: "",
  AIRPORT_DELAY_RECORDER: "0",
  OLLAMA_PREWARM: "0",
  SERVER_TTL_MIN: "0",
});

require("./server.js");
