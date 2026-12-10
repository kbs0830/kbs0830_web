// Claude Code 的 Stop hook（.claude/settings.json）：session 要結束時檢查兩件事，有問題就擋一次：
//
// 1. 有 commit 還沒 push 到 origin/main：部署只 build 已 push 的程式碼（乾淨副本 .live，2026-11-28 TODO C13），沒推＝沒上線
// 2. （2026-11-29）在正式站資料夾裡留下沒 commit 的改動，而且是「這個 session 碰過的檔案」：
//    正式站資料夾是大家共用的工作區，部署每次要把它 fast-forward 到 origin/main，排程工作（watchdog、備份）也是跑這裡的 scripts\。
//    沒 commit 的改動會擋住更新（那天兩次：別人解衝突解到一半、沒 commit 的 deploy.ps1），排程就一直跑舊版。
//    「碰過」＝這個 session 自己用 Edit／Write 改過那個檔，或下過「像在寫檔」而且帶著那個路徑的指令（sed -i、> 檔案、git restore…）。
//    只出現在工具結果（git status 的輸出）、自己的文字、唯讀指令（git diff -- 檔案）都不算——
//    第一版連這些一起看，健檢時看過別人改的檔案就被擋（2026-11-29）
//
// - 只比本機的 origin/main（不 fetch，結束時不等網路）；push 會順便更新它，所以推完就不會再擋
// - stop_hook_active＝已經擋過一次，這次放行，不會無限迴圈（故意的，例如開 PR、等使用者確認，說明一下就能結束）
// - 不是 git 資料夾、沒有 origin/main、部署用的 .live／.pr-check：直接放行
"use strict";

const fs = require("node:fs");
const { execFileSync } = require("node:child_process");

function gitRaw(cwd, args) {
  return execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}
const git = (cwd, args) => gitRaw(cwd, args).trim();

// 指令裡有這些才算「可能改了檔案」：sed -i、寫入的重新導向（> 檔案，不含 2>/dev/null、2>&1）、tee、mv/cp/rm、會改工作區的 git 指令、
// python／node 腳本、PowerShell 的寫檔指令。只是 cat／grep／git diff 看一下的不算
const WRITE_CMD =
  /\bsed\s+(-[a-z]*i|--in-place)|(^|[^0-9&>])>{1,2}\s*(?!\/dev\/null|\$null|&)\S|\btee\b|\b(mv|cp|rm|touch)\s|\bgit\s+(checkout|restore|apply|stash|merge|rebase|reset|cherry-pick|am|pull|mv|rm)\b|\bpython3?\b|\bnode\s+(-e|--eval)\b|\b(Set-Content|Add-Content|Out-File|Remove-Item|Move-Item|Copy-Item|New-Item)\b/i;

/** 一個 tool_use 可能改到的路徑：編輯類工具的目標檔；Bash／PowerShell 只有像在寫檔的指令才算 */
function touchedText(c) {
  const input = c.input || {};
  if (["Edit", "Write", "MultiEdit", "NotebookEdit"].includes(c.name)) return String(input.file_path || input.notebook_path || "");
  if (["Bash", "PowerShell"].includes(c.name) && WRITE_CMD.test(String(input.command || ""))) return String(input.command);
  return "";
}

/**
 * 這個 session 自己發出、可能改到檔案的工具呼叫（對話紀錄最後 8MB 裡 assistant 的 tool_use），串成一個字串、反斜線統一成 /。
 * 不看工具結果跟一般文字，也不看唯讀的指令：看過、提到過別人的檔案不等於改過
 */
function ownToolInputs(file) {
  try {
    const size = fs.statSync(file).size;
    const len = Math.min(size, 8 * 1024 * 1024);
    const fd = fs.openSync(file, "r");
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, size - len);
    fs.closeSync(fd);
    const parts = [];
    for (const line of buf.toString("utf8").split("\n")) {
      let entry;
      try {
        entry = JSON.parse(line);
      } catch {
        continue; // 從中間截斷的第一行、空行
      }
      const msg = entry && entry.message;
      if (!msg || msg.role !== "assistant" || !Array.isArray(msg.content)) continue;
      for (const c of msg.content) if (c && c.type === "tool_use") parts.push(touchedText(c));
    }
    // Windows 路徑的反斜線統一成 / 方便跟 git 的路徑比對
    return parts.filter(Boolean).join("\n").replaceAll("\\", "/");
  } catch {
    return "";
  }
}

/** git status 裡追蹤中、沒 commit 的檔案（-z：不加引號、不會因為 trim 吃掉第一行開頭的空白） */
function dirtyTracked(top) {
  const out = [];
  const items = gitRaw(top, ["status", "--porcelain=v1", "-z", "--untracked-files=no"]).split("\0");
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.length < 4) continue;
    out.push(it.slice(3));
    if (it[0] === "R" || it[0] === "C") i++; // 改名／複製：下一項是原本的路徑
  }
  return out;
}

/** 這個 session 在正式站資料夾裡留下、沒 commit 的檔案（只看 git 追蹤的；未追蹤的新檔案不會擋部署） */
function touchedDirty(top, transcriptPath) {
  if (/[\\/]\.claude[\\/]worktrees[\\/]/.test(top)) return [];
  let dirty;
  try {
    dirty = dirtyTracked(top);
  } catch {
    return [];
  }
  if (dirty.length === 0) return [];
  const mine = ownToolInputs(transcriptPath || "");
  if (!mine) return [];
  return dirty.filter((rel) => mine.includes(rel));
}

function main(input) {
  if (input.stop_hook_active) return;
  const cwd = input.cwd || process.cwd();
  let top;
  try {
    top = git(cwd, ["rev-parse", "--show-toplevel"]);
  } catch {
    return;
  }
  if (/[\\/](\.live|\.pr-check)$/.test(top)) return;
  const inWorktree = /[\\/]\.claude[\\/]worktrees[\\/]/.test(top);
  const reasons = [];

  let ahead = "";
  try {
    ahead = git(top, ["log", "--oneline", "--no-decorate", "origin/main..HEAD"]);
  } catch {
    // 沒有 origin/main：這項不檢查
  }
  if (ahead) {
    const lines = ahead.split("\n");
    const shown = lines.slice(0, 10).join("\n") + (lines.length > 10 ? `\n…還有 ${lines.length - 10} 個` : "");
    const how = inWorktree ? "git fetch && git rebase origin/main && git push origin HEAD:main" : "git push（被拒絕就先 git pull --rebase）";
    reasons.push(
      `有 ${lines.length} 個 commit 還沒 push 到 origin/main，部署只 build 已 push 的程式碼，所以它們還沒上線：\n${shown}\n` +
        `驗證過就推：${how}，再看 logs/deploy.log 的「build 的是 <commit>」確認部署。`,
    );
  }

  const mineDirty = touchedDirty(top, input.transcript_path);
  if (mineDirty.length) {
    reasons.push(
      `你在正式站資料夾裡留下 ${mineDirty.length} 個沒 commit 的改動：\n${mineDirty.slice(0, 15).join("\n")}\n` +
        "這些檔案會擋住部署把正式站資料夾更新到最新版，排程工作（watchdog、備份）就會一直跑舊版的 scripts\\。" +
        "要留的就 `git commit -m … -- <檔案>` 再 push；不要的就 `git restore -- <檔案>`；還沒做完就把改動搬到 worktree（`git diff -- <檔案>` 存成 patch，到 .claude/worktrees/<名字> 裡 git apply）。" +
        "如果其實是別的 session 改的、只是路徑剛好出現在你的對話裡，說明一下就可以結束。",
    );
  }

  if (reasons.length === 0) return;
  process.stdout.write(
    JSON.stringify({
      decision: "block",
      reason: `${reasons.join("\n\n")}\n\n如果是故意的（開 PR、等使用者確認），跟使用者說明為什麼，就可以結束。`,
    }),
  );
}

let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  let input = {};
  try {
    input = JSON.parse(raw || "{}");
  } catch {
    // 讀不到輸入就當一般情況檢查
  }
  try {
    main(input);
  } catch {
    // hook 出錯不該擋住 session
  }
});
