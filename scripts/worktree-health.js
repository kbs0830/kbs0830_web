// .claude/worktrees 健檢＋安全清理（2026-12-09）。CommonJS。判斷邏輯與「為什麼」在 scripts/lib/worktree-health.js。
//
//   node scripts/worktree-health.js              每個 worktree：多久沒動、真的沒 commit 的改動、不在 main 的 commit、暫存檔 → 能不能清
//   node scripts/worktree-health.js --size       順便算每個佔多少（要掃 node_modules，慢一點）
//   node scripts/worktree-health.js --clean      刪掉判定「可以清」的 worktree 跟殘骸資料夾（先拆 junction 再刪、git worktree prune）
//   node scripts/worktree-health.js --clean --only a,b   只清這幾個
//   node scripts/worktree-health.js --json
//
// 分類：keep＝固定用途｜rescue＝要先救（有改動／commit 不在 main／非暫存的未追蹤檔）｜busy＝24 小時內動過｜clean＝可以清｜leftover＝不是 worktree 的殘骸（只剩 build 產物）
// 不刪分支（commit 都已經在 main，分支留著不佔空間）；--clean 只動 .claude/worktrees 底下。
// 總機每週（或封存一批工人後）跑一次；結果要清前先給使用者看清單。

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { parseWorktreeList, changedFilesFromPatch, judge, removeTree } = require("./lib/worktree-health.js");

const args = process.argv.slice(2);
const has = (f) => args.includes(`--${f}`);
const val = (f) => {
  const i = args.indexOf(`--${f}`);
  return i >= 0 ? args[i + 1] : undefined;
};

/** @param {string[]} a @param {string} [cwd] */
const git = (a, cwd) => execFileSync("git", a, { cwd, encoding: "utf8", maxBuffer: 512 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });

const repo = path.dirname(path.resolve(git(["rev-parse", "--git-common-dir"]).trim()));
const wtRoot = path.join(repo, ".claude", "worktrees");

if (!has("no-fetch")) {
  try {
    git(["fetch", "-q", "origin", "main"], repo);
  } catch {
    console.error("（git fetch 失敗，用本機的 origin/main 比）");
  }
}
const mainSubjects = new Set(git(["log", "origin/main", "--since=180.days", "--format=%s"], repo).split("\n"));

/** 不跟連結走的資料夾大小（MB） @param {string} dir */
function sizeMb(dir) {
  let total = 0;
  const walk = (d) => {
    let entries;
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const p = path.join(d, e.name);
      const st = fs.lstatSync(p, { throwIfNoEntry: false });
      if (!st || st.isSymbolicLink()) continue;
      if (st.isDirectory()) walk(p);
      else total += st.size;
    }
  };
  walk(dir);
  return Math.round(total / 1048576);
}

const norm = (p) => path.resolve(p).toLowerCase();
const worktrees = parseWorktreeList(git(["worktree", "list", "--porcelain"], repo)).filter(
  (w) => norm(w.path) !== norm(repo),
);
const registered = new Set(worktrees.map((w) => norm(w.path)));
const now = Date.now();

const rows = [];
for (const w of worktrees) {
  const name = path.basename(w.path);
  if (w.prunable || !fs.existsSync(w.path)) {
    rows.push({ name, path: w.path, verdict: "clean", reason: "資料夾已不存在（git worktree prune 會清掉紀錄）", missing: true });
    continue;
  }
  const g = (a) => git(a, w.path);
  // + 開頭＝patch-id 在 main 找不到；再用標題比一次（cherry-pick 時解過衝突 patch-id 會不同）
  const unmerged = g(["cherry", "origin/main", "HEAD"])
    .split("\n")
    .filter((l) => l.startsWith("+ "))
    .map((l) => l.slice(2).trim())
    .filter((h) => !mainSubjects.has(g(["log", "-1", "--format=%s", h]).trim()));
  const realChanges = changedFilesFromPatch(g(["diff", "HEAD", "--ignore-cr-at-eol"]));
  const untracked = g(["ls-files", "--others", "--exclude-standard", "--directory"]).split("\n").filter(Boolean);
  const commitMs = Number(g(["log", "-1", "--format=%ct"]).trim()) * 1000;
  const gitDir = path.resolve(w.path, g(["rev-parse", "--git-dir"]).trim());
  const indexMs = fs.statSync(path.join(gitDir, "index"), { throwIfNoEntry: false })?.mtimeMs ?? 0;
  const lastActivityMs = Math.max(commitMs, indexMs);
  const j = judge({ name, realChanges, untracked, unmerged, lastActivityMs, now });
  rows.push({
    name,
    path: w.path,
    branch: w.branch ?? "(detached)",
    days: +((now - lastActivityMs) / 86400_000).toFixed(1),
    unmerged,
    realChanges,
    ...j,
  });
}

// 殘骸：在 .claude/worktrees 底下但不是 git worktree（工人被封存、worktree 被移除後留下的 build 產物）
const BUILD_ONLY = /^(\.next[^/]*|node_modules|\.preview|\.turbo)$/;
if (fs.existsSync(wtRoot)) {
  for (const e of fs.readdirSync(wtRoot, { withFileTypes: true })) {
    const p = path.join(wtRoot, e.name);
    if (!e.isDirectory() || registered.has(norm(p))) continue;
    const inside = fs.readdirSync(p);
    const buildOnly = inside.every((x) => BUILD_ONLY.test(x));
    rows.push({
      name: e.name,
      path: p,
      verdict: buildOnly ? "leftover" : "rescue",
      reason: buildOnly ? `殘骸：只剩 ${inside.join("、") || "（空的）"}` : `不是 worktree 但有其他東西：${inside.slice(0, 5).join("、")}`,
      days: +((now - fs.statSync(p).mtimeMs) / 86400_000).toFixed(1),
    });
  }
}

if (has("size")) for (const r of rows) if (!r.missing) r.mb = sizeMb(r.path);

const ORDER = { rescue: 0, busy: 1, clean: 2, leftover: 3, keep: 4 };
const LABEL = { rescue: "要先救", busy: "還在用?", clean: "可以清", leftover: "殘骸", keep: "保留" };
rows.sort((a, b) => ORDER[a.verdict] - ORDER[b.verdict] || (b.days ?? 0) - (a.days ?? 0));

if (has("json")) {
  console.log(JSON.stringify(rows, null, 2));
} else {
  for (const r of rows) {
    const size = r.mb !== undefined ? ` ${String(r.mb).padStart(5)} MB` : "";
    console.log(`${LABEL[r.verdict].padEnd(5, "　")} ${String(r.days ?? "").padStart(5)} 天${size}  ${r.name}  — ${r.reason}`);
    if (r.verdict === "rescue") {
      for (const h of r.unmerged ?? []) console.log(`        commit 不在 main：${git(["log", "-1", "--format=%h %s", h], r.path).trim().slice(0, 100)}`);
      for (const f of (r.realChanges ?? []).slice(0, 8)) console.log(`        改動：${f}`);
      for (const f of (r.otherUntracked ?? []).slice(0, 8)) console.log(`        未追蹤：${f}`);
    }
  }
  const count = (v) => rows.filter((r) => r.verdict === v).length;
  const mb = (v) => rows.filter((r) => r.verdict === v).reduce((s, r) => s + (r.mb ?? 0), 0);
  console.log(
    `\n共 ${rows.length} 個：要先救 ${count("rescue")}、還在用? ${count("busy")}、可以清 ${count("clean")}、殘骸 ${count("leftover")}、保留 ${count("keep")}` +
      (has("size") ? `；可以清＋殘骸合計 ${mb("clean") + mb("leftover")} MB` : ""),
  );
}

if (has("clean")) {
  const only = val("only")?.split(",").map((s) => s.trim());
  const targets = rows.filter((r) => (r.verdict === "clean" || r.verdict === "leftover") && (!only || only.includes(r.name)));
  for (const r of targets) {
    if (!norm(r.path).startsWith(norm(wtRoot) + path.sep)) {
      console.log(`略過（不在 .claude/worktrees 底下）：${r.path}`);
      continue;
    }
    const links = r.missing ? 0 : removeTree(r.path);
    console.log(`已刪：${r.name}（先拆掉 ${links} 個連結）`);
  }
  git(["worktree", "prune"], repo);
  console.log(`清完 ${targets.length} 個；git worktree prune 完成`);
}
