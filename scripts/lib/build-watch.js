// build 卡住偵測（2026-12-13，健檢 §2.1／§4.2）：12/13 一個測試 build（平常 109 秒）卡在 postcss 超過 3 小時，
// 佔掉 2 個 build 名額之一，`test-server stop` 還停不掉。E2E 早就有 runWatched，build 沒有。
//
// 判斷「有沒有進度」：build 輸出檔（build.log）跟 build 資料夾（<distDir> 與它底下的 cache／server／static…）最新的寫入時間。
// 超過 stallMs（預設 15 分鐘，平常 109 秒的 ~8 倍）都沒有新寫入＝卡住。
// 只砍自己 spawn 的那棵行程樹（記下來的 pid），絕對不按名稱砍 node.exe。
"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const cp = require("node:child_process");

/** 砍掉一棵行程樹。只能用在記錄下來的 pid。Windows 用 taskkill /T（Node 的 process.kill 不砍子孫） */
function killTree(pid) {
  if (!pid) return;
  try {
    if (process.platform === "win32") cp.spawnSync("taskkill", ["/T", "/F", "/PID", String(pid)], { windowsHide: true, stdio: "ignore" });
    else process.kill(pid, "SIGKILL");
  } catch {
    // 已經不在了
  }
}

/** 這些路徑（檔案或資料夾）最新的 mtime（毫秒）。資料夾連同它第一層的內容一起看（最多 400 筆）；都不存在回 0 */
function latestMtime(paths, { maxChildren = 400 } = {}) {
  let best = 0;
  const see = (p) => {
    try {
      return fs.statSync(p);
    } catch {
      return null;
    }
  };
  for (const p of paths) {
    const st = see(p);
    if (!st) continue;
    best = Math.max(best, st.mtimeMs);
    if (!st.isDirectory()) continue;
    let names = [];
    try {
      names = fs.readdirSync(p).slice(0, maxChildren);
    } catch {
      continue;
    }
    for (const n of names) {
      const c = see(path.join(p, n));
      if (c) best = Math.max(best, c.mtimeMs);
    }
  }
  return best;
}

/**
 * 無進度偵測器（純函式＋注入時鐘，好測）。observe(mtime) 每次檢查呼叫一次：mtime 比上次新＝有進度。
 * @param {{ stallMs: number, now?: () => number }} o
 * @returns {{ observe: (mtimeMs?: number) => { stalled: boolean, idleMs: number, progressAt: number } }}
 */
function createStallDetector({ stallMs, now = Date.now }) {
  const start = now();
  let progressAt = start;
  let seen = 0;
  return {
    observe(mtimeMs = 0) {
      if (mtimeMs > seen) {
        seen = mtimeMs;
        progressAt = Math.max(progressAt, Math.min(now(), mtimeMs)); // 有新寫入：以寫入時間為準（不會比現在晚、不會比開始早）
      }
      const idleMs = now() - progressAt;
      return { stalled: idleMs >= stallMs, idleMs, progressAt };
    },
  };
}

/**
 * 號碼牌上的「疑似卡住」判斷（list 用）：跑著的牌子，最後進度（progressAt → E2E 的 progress.at → 開始時間）超過 stallMs
 * @returns {{ stuck: boolean, idleMs: number }}
 */
function suspectStuck(ticket, nowMs, stallMs) {
  if (!ticket || !ticket.startedAt) return { stuck: false, idleMs: 0 };
  const last = Math.max(ticket.progressAt ?? 0, ticket.progress?.at ?? 0, ticket.startedAt);
  const idleMs = Math.max(0, nowMs - last);
  return { stuck: idleMs >= stallMs, idleMs };
}

/**
 * 跑子程序並盯著進度：每 checkMs 問一次 progress()（回最新寫入的 mtime 毫秒），stallMs 內沒前進就砍整棵行程樹。
 * 結果 { code, stalled?: 原因, pid }。stdio 由呼叫端決定（build 是寫進 log 檔）
 * @param {string[]} args  給 process.execPath 的參數
 * @param {{ stallMs: number, checkMs: number, progress: () => number, onSpawn?: (c: import("node:child_process").ChildProcess) => void, onCheck?: (r: { progressAt: number, idleMs: number }) => void, kill?: (pid: number) => void, now?: () => number } & import("node:child_process").SpawnOptions} o
 */
function runStallWatched(args, { stallMs, checkMs, progress, onSpawn, onCheck, kill = killTree, now = Date.now, ...opts }) {
  return new Promise((resolve) => {
    const c = cp.spawn(process.execPath, args, { windowsHide: true, ...opts });
    try {
      if (c.pid) os.setPriority(c.pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
    } catch {
      // 改不了也照跑
    }
    onSpawn?.(c);
    const det = createStallDetector({ stallMs, now });
    let done = false;
    const finish = (r) => {
      if (done) return;
      done = true;
      clearInterval(timer);
      resolve({ pid: c.pid, ...r });
    };
    c.on("error", () => finish({ code: 1 }));
    c.on("exit", (code) => finish({ code: code ?? 1 }));
    const timer = setInterval(() => {
      if (done) return;
      let m = 0;
      try {
        m = progress();
      } catch {
        // 量不到當沒有新進度
      }
      const r = det.observe(m);
      try {
        onCheck?.(r);
      } catch {
        // 只是顯示用
      }
      if (!r.stalled) return;
      const why = `build 連續 ${Math.round((r.idleMs / 60_000) * 10) / 10} 分鐘沒有任何新寫入（輸出檔與 build 資料夾都沒變）`;
      kill(c.pid);
      finish({ code: 1, stalled: why });
    }, checkMs);
  });
}

module.exports = { killTree, latestMtime, createStallDetector, suspectStuck, runStallWatched };
