// Claude Code 的 Stop hook（.claude/settings.json）：session 要結束時檢查兩件事，有問題就擋一次：
//
// 1. 有 commit 還沒 push 到 origin/main：部署只 build 已 push 的程式碼（乾淨副本 .live，2026-11-28 TODO C13），沒推＝沒上線
// 2. （2026-11-29）在正式站資料夾裡留下沒 commit 的改動，而且是「這個 session 碰過的檔案」：
//    正式站資料夾是大家共用的工作區，部署每次要把它 fast-forward 到 origin/main，排程工作（watchdog、備份）也是跑這裡的 scripts\。
//    沒 commit 的改動會擋住更新（那天兩次：別人解衝突解到一半、沒 commit 的 deploy.ps1），排程就一直跑舊版。
//    「碰過」＝檔案路徑出現在這個 session 的對話紀錄（transcript）裡；別的 session 改的檔案不算，免得每個 session 結束都被同一批檔案擋
//
// - 只比本機的 origin/main（不 fetch，結束時不等網路）；push 會順便更新它，所以推完就不會再擋
// - stop_hook_active＝已經擋過一次，這次放行，不會無限迴圈（故意的，例如開 PR、等使用者確認，說明一下就能結束）
// - 不是 git 資料夾、沒有 origin/main、部署用的 .live／.pr-check：直接放行
"use strict";

const fs = require("node:fs");
const { execFileSync } = require("node:child_process");

function git(cwd, args) {
  return execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

/** 對話紀錄的最後 8MB（夠涵蓋一個 session 碰過的檔案；整份可能好幾十 MB） */
function readTranscript(file) {
  try {
    const size = fs.statSync(file).size;
    const len = Math.min(size, 8 * 1024 * 1024);
    const fd = fs.openSync(file, "r");
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, size - len);
    fs.closeSync(fd);
    // JSON 裡的反斜線是 \\，統一成 / 方便比對
    return buf.toString("utf8").replace(/\\\\/g, "/").replace(/\\/g, "/");
  } catch {
    return "";
  }
}

/** 這個 session 在正式站資料夾裡留下、沒 commit 的檔案（只看 git 追蹤的；未追蹤的新檔案不會擋部署） */
function touchedDirty(top, transcriptPath) {
  if (/[\\/]\.claude[\\/]worktrees[\\/]/.test(top)) return [];
  let dirty;
  try {
    dirty = git(top, ["status", "--porcelain", "--untracked-files=no"]);
  } catch {
    return [];
  }
  if (!dirty) return [];
  const transcript = readTranscript(transcriptPath || "");
  if (!transcript) return [];
  return dirty
    .split("\n")
    .map((l) => l.slice(3).replace(/^"|"$/g, "").split(" -> ").at(-1))
    .filter((rel) => rel && transcript.includes(rel));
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
