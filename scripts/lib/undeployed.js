// origin/main 上有沒有「該部署卻還沒上線」的 commit（2026-12-02，watchdog 用）。
//
// 為什麼要這個：12-02 00:34 推上去的 a07ebc2，GitHub Actions 部署失敗，但 deploy.log 完全沒紀錄、也沒有告警。
// 原因是 runner 的 Worker 行程在 CPU 被測試站吃滿時 30 秒內沒接到工作，Runner.Listener 自己把它砍了
// （Runner_*.log：「Job request message sending ... been cancelled, kill running worker」），deploy.ps1 根本沒被執行，
// 所以 deploy.ps1 自己的失敗信、deploy.log 都不會出現；GitHub 要等 10 分鐘 job lock 過期才標 failure。
// 從「部署腳本」這一側永遠看不到這種失敗，只能從結果看：上線那一槽的 commit 落後 origin/main，而且落後的內容是會部署的。
//
// 「會部署的」要跟 .github/workflows/deploy.yml 的 paths-ignore 同步（那邊改了這裡也要改）；
// 部署完 deploy.ps1 自己 push 的產生檔 commit 訊息帶 [skip ci]，也不算。
// CommonJS：watchdog.ps1 用 node 呼叫，不能 import。
const { execFileSync } = require("node:child_process");

/** 這個檔改了會不會觸發部署（同 deploy.yml 的 paths-ignore：根目錄 *.md、.claude/**、docs/**） */
function triggersDeploy(file) {
  const f = file.replaceAll("\\", "/");
  if (!f.includes("/") && f.endsWith(".md")) return false;
  if (f.startsWith(".claude/") || f.startsWith("docs/")) return false;
  return true;
}

/**
 * @param {{ sha: string, subject: string, files: string[] }[]} commits  live..origin/main 之間的 commit（任意順序）
 * @returns {{ sha: string, subject: string }[]} 會觸發部署、卻還沒上線的 commit
 */
function pendingDeploys(commits) {
  return commits
    .filter((c) => !/\[(skip ci|ci skip|no ci|skip actions|actions skip)\]/i.test(c.subject))
    .filter((c) => c.files.some(triggersDeploy))
    .map(({ sha, subject }) => ({ sha, subject }));
}

/** 解析 `git log --format=%x01%H%x09%s --name-only` 的輸出 */
function parseLog(out) {
  return out
    .split("\x01")
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => {
      const [head, ...files] = b.split(/\r?\n/);
      const tab = head.indexOf("\t");
      return { sha: head.slice(0, tab), subject: head.slice(tab + 1), files: files.map((s) => s.trim()).filter(Boolean) };
    });
}

function git(root, args) {
  return execFileSync("git", ["-C", root, ...args], { encoding: "utf8", timeout: 30_000, windowsHide: true, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 16 << 20, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
}

/** 查 liveCommit 之後 origin/main 有哪些該部署的 commit；git 出錯丟例外（呼叫端當成「不知道」） */
function checkUndeployed(root, liveCommit, { fetch = true } = {}) {
  if (fetch) git(root, ["fetch", "origin", "main", "--quiet"]);
  const head = git(root, ["rev-parse", "origin/main"]).trim();
  const out = git(root, ["log", `${liveCommit}..origin/main`, "--no-merges", "--format=%x01%H%x09%s", "--name-only"]);
  return { head, pending: pendingDeploys(parseLog(out)) };
}

module.exports = { triggersDeploy, pendingDeploys, parseLog, checkUndeployed };

if (require.main === module) {
  const [root, live] = process.argv.slice(2);
  if (!root || !live) {
    console.error("用法：node scripts/lib/undeployed.js <repo 資料夾> <上線那一槽的 commit>");
    process.exit(2);
  }
  try {
    console.log(JSON.stringify(checkUndeployed(root, live)));
  } catch (e) {
    console.error(String((e && e.message) || e));
    process.exit(3);
  }
}
