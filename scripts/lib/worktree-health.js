// @ts-check
// .claude/worktrees 健檢的判斷邏輯（2026-12-09）。命令列在 scripts/worktree-health.js。
//
// 為什麼要有：總機派工會一直開 worktree，工人封存後資料夾還在（12/09 盤點：40 個、12 GB）。
// 要清之前得確認三件事，以前每次都手動查：
//   1. 有沒有真的改動沒 commit——只換行字元不同（LF↔CRLF）不算（12/09 charming-curie 40 個檔全是這種）
//   2. commit 有沒有進 main——總機是 cherry-pick 合併，hash 會變，`origin/main..HEAD` 一定不是 0，
//      要用 patch-id（git cherry）或「main 上有同一個標題」判斷
//   3. 未追蹤的檔案是不是暫存（截圖、tsc 輸出、Copilot 筆記）
// ⚠️ 刪除的坑：測試站 build（.next-test-*/node_modules/*）裡有 junction 指向**正式站的 node_modules**。
//    PowerShell 5.1 的 Remove-Item -Recurse 可能跟著 junction 走進去刪。removeTree() 先把所有 junction／symlink 拆掉（只拆連結）再刪。

const fs = require("node:fs");
const path = require("node:path");

/** 暫存檔：未追蹤但刪了不可惜的東西 */
const SCRATCH = [
  /^tmp-/, /^\.tmp/, /^tmp\//, /(^|\/)\.playwright-mcp\//, /(^|\/)\.copilot-notes\//, /^\.claude\/shots\//,
  /^ts\.out$/, /\.log$/, /^\.brief\.tmp\.md$/, /^test-results\//, /^playwright-report\//, /^\.next[^/]*\//,
  /^tsconfig\.tsbuildinfo$/, /^next-env\.d\.ts$/, /^shots?\//, /^\.gemini[^/]*\//,
  /^\.husky\/_\//, // husky 每次 prepare 自己產生
];

/** 不要清的 worktree：正式站部署、PR 試跑、資料更新、總機合併用 */
const PROTECTED = new Set([".live", ".pr-check", ".data-updater", "dispatch-merge"]);

/** 一天內動過＝可能還有工人在用 */
const ACTIVE_MS = 24 * 3600_000;

/**
 * `git worktree list --porcelain` → 陣列
 * @param {string} text
 * @returns {{path: string, head?: string, branch?: string, detached?: boolean, locked?: boolean, prunable?: boolean}[]}
 */
function parseWorktreeList(text) {
  /** @type {any[]} */
  const out = [];
  /** @type {any} */
  let cur = null;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("worktree ")) out.push((cur = { path: line.slice(9).replaceAll("\\", "/") }));
    else if (!cur) continue;
    else if (line.startsWith("HEAD ")) cur.head = line.slice(5);
    else if (line.startsWith("branch ")) cur.branch = line.slice(7).replace(/^refs\/heads\//, "");
    else if (line === "detached") cur.detached = true;
    else if (line.startsWith("locked")) cur.locked = true;
    else if (line.startsWith("prunable")) cur.prunable = true;
  }
  return out;
}

/** @param {string} p */
const isScratch = (p) => SCRATCH.some((re) => re.test(p.replaceAll("\\", "/")));

/**
 * `git diff HEAD --ignore-cr-at-eol` 的輸出 → 真的有改的檔案（只換行不同的檔案 git 不會印 header）
 * @param {string} patch
 */
function changedFilesFromPatch(patch) {
  const files = new Set();
  for (const m of patch.matchAll(/^diff --git a\/(.+?) b\/(.+)$/gm)) files.add(m[2]);
  return [...files];
}

/**
 * 判斷一個 worktree 能不能清
 * @param {{name: string, realChanges: string[], untracked: string[], unmerged: string[], lastActivityMs: number, now?: number}} w
 * @returns {{verdict: "keep" | "rescue" | "busy" | "clean", reason: string, scratch: string[], otherUntracked: string[]}}
 */
function judge(w) {
  const now = w.now ?? Date.now();
  const scratch = w.untracked.filter(isScratch);
  const otherUntracked = w.untracked.filter((p) => !isScratch(p));
  const base = { scratch, otherUntracked };
  if (PROTECTED.has(w.name)) return { ...base, verdict: "keep", reason: "固定用途（部署／PR 試跑／資料更新／總機合併），不清" };
  const problems = [];
  if (w.unmerged.length) problems.push(`${w.unmerged.length} 個 commit 不在 main`);
  if (w.realChanges.length) problems.push(`${w.realChanges.length} 個檔案有沒 commit 的改動`);
  if (otherUntracked.length) problems.push(`${otherUntracked.length} 個未追蹤檔案不是暫存`);
  if (problems.length) return { ...base, verdict: "rescue", reason: `要先救：${problems.join("、")}` };
  if (now - w.lastActivityMs < ACTIVE_MS) return { ...base, verdict: "busy", reason: "24 小時內動過，可能還有工人在用" };
  return { ...base, verdict: "clean", reason: scratch.length ? `可以清（只剩 ${scratch.length} 個暫存檔）` : "可以清" };
}

/**
 * 刪資料夾，但**不跟著 junction／symlink 走**：先把樹裡的連結全部拆掉（只刪連結本身），再刪剩下的實體檔案。
 * 回傳拆掉的連結數。
 * @param {string} dir
 */
function removeTree(dir) {
  let links = 0;
  /** @param {string} d */
  const unlinkLinks = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const st = fs.lstatSync(p);
      if (st.isSymbolicLink()) {
        // Windows 的 junction 也是 isSymbolicLink()。目錄連結用 rmdirSync 只拆連結，檔案連結用 unlinkSync
        try {
          fs.rmdirSync(p);
        } catch {
          fs.unlinkSync(p);
        }
        links++;
      } else if (st.isDirectory()) unlinkLinks(p);
    }
  };
  if (!fs.existsSync(dir)) return 0;
  unlinkLinks(dir);
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  return links;
}

module.exports = { parseWorktreeList, isScratch, changedFilesFromPatch, judge, removeTree, PROTECTED, ACTIVE_MS };
