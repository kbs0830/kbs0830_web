// 叫前門（scripts/server.js）換槽的指令（TODO U1，2026-12-01）。deploy.ps1 用這支，手動也可以：
//
//   node scripts/frontdoor-ctl.js status
//   node scripts/frontdoor-ctl.js activate .live/.next-b   新版在旁邊開好、健檢過了才切（失敗的話線上沒動）
//   node scripts/frontdoor-ctl.js commit                   部署確認沒問題：舊版等手上的請求跑完再關
//   node scripts/frontdoor-ctl.js rollback                 切回還開著的舊版（瞬間）
//   選項：--data <資料夾>（預設 DATA_DIR 或正式站的 data\；測試 server 用它的暫存 data 資料夾）
//
// 前門的控制 API 只聽 127.0.0.1 的隨機 port，位址跟 token 在 <data>/frontdoor.json（前門開機時寫）。
// 結束代碼：0 成功；1 前門回報失敗（activate 失敗＝新版沒切上去，線上還是舊版）；2 連線／逾時；
//           3 沒有前門（狀態檔不在、process 不在、或還是 2026-12-01 以前的 server.js）→ deploy.ps1 改用重啟換槽
"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const dataDir = opt("data") || process.env.DATA_DIR || path.join(__dirname, "..", "data");
const [cmd, slot] = args;

function out(code, obj) {
  console.log(JSON.stringify(obj));
  process.exit(code);
}

const routes = { status: ["GET", "/status"], activate: ["POST", "/activate"], commit: ["POST", "/commit"], rollback: ["POST", "/rollback"] };
if (!routes[cmd] || (cmd === "activate" && !slot)) {
  console.error("用法：node scripts/frontdoor-ctl.js status|activate <槽>|commit|rollback [--data <資料夾>]");
  process.exit(64);
}

let state;
try {
  state = JSON.parse(fs.readFileSync(path.join(dataDir, "frontdoor.json"), "utf8"));
} catch {
  out(3, { ok: false, error: `沒有前門狀態檔（${path.join(dataDir, "frontdoor.json")}）：server.js 不是前門模式或沒在跑` });
}
try {
  process.kill(state.pid, 0);
} catch {
  out(3, { ok: false, error: `狀態檔裡的前門 pid ${state.pid} 已經不在了` });
}
if (!state.control) out(3, { ok: false, error: "前門還在開機（控制 API 還沒開）" });

const [method, p] = routes[cmd];
const body = cmd === "activate" ? JSON.stringify({ slot }) : "";
// activate 要等新版開機＋健檢＋預熱（最多約 4 分半），其他指令幾毫秒
const timeoutMs = cmd === "activate" ? 6 * 60_000 : 15_000;
const req = http.request(
  {
    host: "127.0.0.1",
    port: state.control,
    method,
    path: p,
    headers: { "x-frontdoor-token": state.token, "content-type": "application/json", "content-length": Buffer.byteLength(body) },
    timeout: timeoutMs,
  },
  (res) => {
    const chunks = [];
    res.on("data", (c) => chunks.push(c));
    res.on("end", () => {
      let r;
      try {
        r = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      } catch {
        r = { ok: false, error: `HTTP ${res.statusCode}` };
      }
      out(res.statusCode === 200 && r.ok ? 0 : 1, r);
    });
  },
);
req.on("timeout", () => req.destroy(new Error(`${timeoutMs / 1000} 秒沒有回應`)));
// 連不上控制 API：pid 還在但不是前門（pid 被別的程式重用）也算「沒有前門」
req.on("error", (e) => out(e.code === "ECONNREFUSED" ? 3 : 2, { ok: false, error: `連不上前門控制 API：${e.message}` }));
req.end(body);
