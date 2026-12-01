// 叫前門（scripts/server.js）換槽的指令（TODO U1，2026-12-01）。deploy.ps1 用這支，手動也可以：
//
//   node scripts/frontdoor-ctl.js status
//   node scripts/frontdoor-ctl.js activate .live/.next-b   新版在旁邊開好、健檢過了才切（失敗的話線上沒動）
//   node scripts/frontdoor-ctl.js commit                   部署確認沒問題：舊版等手上的請求跑完再關
//   node scripts/frontdoor-ctl.js rollback                 切回還開著的舊版（瞬間）
//   node scripts/frontdoor-ctl.js code                     前門跑的程式跟磁碟上的一不一樣（重啟才會載入新的）、跟上線那一槽的 commit 比落不落後
//   選項：--data <資料夾>（預設 DATA_DIR 或正式站的 data\；測試 server 用它的暫存 data 資料夾）
//
// 前門的控制 API 只聽 127.0.0.1 的隨機 port，位址跟 token 在 <data>/frontdoor.json（前門開機時寫）。
// 結束代碼：0 成功；1 前門回報失敗（activate 失敗＝新版沒切上去，線上還是舊版）；2 連線／逾時；
//           3 沒有前門（狀態檔不在、process 不在、或還是 2026-12-01 以前的 server.js）→ deploy.ps1 改用重啟換槽
// code 的結束代碼：0 前門載入的程式跟磁碟上一樣；4 不一樣（重啟前門才會載入）；3 不知道（沒有 <data>/frontdoor-code.json、或那個前門已經不在）
"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { compareWithDisk, compareWithCommit, gitHead, SLOT_COMMIT_FILE } = require("./lib/frontdoor-code");
const { resolveSlot } = require("./lib/slots");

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

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const short = (c) => (c ? String(c).slice(0, 7) : "?");

/**
 * 前門程式的版本（2026-12-01，見 lib/frontdoor-code.js）。輸出一行 JSON（非 ASCII 一律 \u 跳脫：PowerShell 5.1 讀 native 輸出的編碼看主控台設定，跳脫了就不會變亂碼）：
 *   running  前門開機時記下的：pid、commit、程式指紋、檔案數
 *   disk     磁碟上同一批檔案（重啟會載入的）有沒有變 → 決定結束代碼（deploy.ps1 用）
 *   slot     上線中那一槽、它 build 的 commit（deploy.ps1 build 完寫在槽資料夾的 kbs-commit.txt）
 *   deployed 跟那個 commit 比，前門的程式落不落後（watchdog 用：部署失敗、build 沒過時磁碟會比線上新，那不算落後）
 */
function codeReport() {
  const ascii = (o) => JSON.stringify(o).replace(/[\u007f-￿]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
  const done = (code, o) => {
    console.log(ascii({ ok: code !== 3, ...o }));
    process.exit(code);
  };
  let m;
  try {
    m = JSON.parse(fs.readFileSync(path.join(dataDir, "frontdoor-code.json"), "utf8"));
  } catch {
    done(3, { verdict: "unknown", summary: `沒有前門版本紀錄（${path.join(dataDir, "frontdoor-code.json")}）：前門沒在跑，或是加這個功能（2026-12-01）以前就開著的前門` });
  }
  const running = { pid: m.pid, alive: alive(m.pid), mode: m.mode, commit: m.commit, codeHash: m.codeHash, startedAt: m.startedAt, files: Object.keys(m.files || {}).length };
  if (!running.alive) done(3, { verdict: "unknown", running, summary: `版本紀錄裡的前門 pid ${m.pid} 已經不在了` });

  const disk = { commit: gitHead(m.root), ...compareWithDisk(m) };

  // 上線中那一槽：前門狀態檔（單一 process 模式沒有）→ 指標檔
  let spec = null;
  try {
    const st = JSON.parse(fs.readFileSync(path.join(dataDir, "frontdoor.json"), "utf8"));
    if (st.pid === m.pid && st.active) spec = st.active.slot;
  } catch {}
  if (!spec) {
    try {
      spec = fs.readFileSync(path.join(m.root, "data", "next-dist-dir.txt"), "utf8").trim() || null;
    } catch {}
  }
  let slotInfo = null;
  let deployed = null;
  if (spec) {
    let commit = null;
    try {
      commit = fs.readFileSync(path.join(resolveSlot(m.root, spec).distAbs, SLOT_COMMIT_FILE), "utf8").trim() || null;
    } catch {}
    slotInfo = { spec, commit };
    if (commit) {
      try {
        deployed = { commit, ...compareWithCommit(m, commit) };
      } catch (e) {
        deployed = { commit, error: `git 讀不到 ${short(commit)}：${e && e.message}` };
      }
    }
  }

  const diskDiff = [...disk.changed, ...disk.missing.map((f) => `${f}（刪了）`)];
  const behind = deployed && !deployed.error ? [...deployed.changed, ...deployed.missing.map((f) => `${f}（刪了）`)] : null;
  const parts = [
    `前門 ${short(m.commit)}（程式 ${m.codeHash}、${running.files} 個檔、pid ${m.pid}、${m.startedAt} 開的）`,
    `Next 槽 ${slotInfo ? `${slotInfo.spec} ${slotInfo.commit ? short(slotInfo.commit) : "（沒有 build commit 紀錄）"}` : "？"}`,
  ];
  if (diskDiff.length) parts.push(`磁碟上（${short(disk.commit)}）前門的程式有變：${diskDiff.join("、")}——重啟前門才會載入`);
  else if (m.commit && disk.commit && m.commit !== disk.commit) parts.push(`前門的 commit 比磁碟上（${short(disk.commit)}）舊，但它載入的 ${running.files} 個檔內容都一樣，不用重啟`);
  else parts.push("前門的程式跟磁碟上一樣");
  if (behind && behind.length) parts.push(`跟上線那一槽的 commit ${short(deployed.commit)} 比，前門落後：${behind.join("、")}`);
  else if (deployed && deployed.error) parts.push(deployed.error);
  done(diskDiff.length ? 4 : 0, {
    verdict: diskDiff.length ? "changed" : "same",
    behindDeployed: behind ? behind.length > 0 : null,
    summary: parts.join("；"),
    running,
    disk,
    slot: slotInfo,
    deployed,
  });
}

if (cmd === "code") codeReport();

const routes = { status: ["GET", "/status"], activate: ["POST", "/activate"], commit: ["POST", "/commit"], rollback: ["POST", "/rollback"] };
if (!routes[cmd] || (cmd === "activate" && !slot)) {
  console.error("用法：node scripts/frontdoor-ctl.js status|activate <槽>|commit|rollback|code [--data <資料夾>]");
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
