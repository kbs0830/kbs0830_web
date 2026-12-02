import "server-only";
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { dataFile } from "@/lib/data-file";
import { readDeploys, type DeployResult } from "@/lib/ops/status";
import { createQueue } from "../../../scripts/lib/build-queue.js";
import { readWorkers, STATE_LABEL } from "../../../scripts/lib/dispatch.js";

// 站長後台 · 工人看板（2026-12-02）：總機派出去的工人做到哪。
// 資料四塊，/api/admin/workers 一次給齊（頁面每 15 秒抓一次）：
//   1. 工人登記：data/dispatch.json（scripts/dispatch-status.js 寫、scripts/lib/dispatch.js 讀）
//   2. 每個工人的 git 進度：即時讀 git（git worktree list --porcelain、rev-list、log、status），只用 execFile＋逾時，不經過 shell
//   3. 測試排隊：直接讀 test-server 的號碼牌資料夾（$TMP/kbs0830-test/queue，scripts/lib/build-queue.js 的 status），不 spawn 指令解析文字
//   4. 部署：logs/deploy.log（跟 /admin/ops 同一個 readDeploys）、data/deploying.lock、data/last-deployed-commit.txt
// 路徑一律顯示相對的（只有 worktree 資料夾名）；不讀也不回 .env.local、token。

export type WorkerState = "working" | "queued" | "review" | "blocked" | "merged";
export type RegisteredWorker = {
  name: string;
  task: string;
  state: WorkerState;
  model: string;
  note: string;
  session: string;
  branch: string;
  updatedAt: number;
};
export type GitProgress = {
  /** worktree 資料夾名；沒有 worktree（只對得到 branch）時是 null */
  worktree: string | null;
  branch: string | null;
  /** 比 origin/main 多幾個 commit；讀不到 null */
  ahead: number | null;
  lastCommitAt: number | null;
  lastSubject: string;
  /** worktree 裡未 commit 的檔案數；沒有 worktree null */
  dirty: number | null;
};
export type WorkerCard = RegisteredWorker & { stateLabel: string; git: GitProgress | null };
export type OtherWorktree = GitProgress & { worktree: string };
export type QueueEntry = { port: number | null; who: string; ms: number };
export type QueueKind = { kind: "build" | "e2e"; slots: number; typicalMs: number; running: QueueEntry[]; waiting: QueueEntry[] };
export type DeployInfo = {
  start: string;
  seconds: number | null;
  result: DeployResult;
  commit: string | null;
  subject: string;
} | null;
export type WorkersSnapshot = {
  generatedAt: number;
  workers: WorkerCard[];
  others: OtherWorktree[];
  queue: QueueKind[];
  /** 正式站正在部署（data/deploying.lock，30 分鐘內）→ 新的 build／E2E 先等 */
  deploying: boolean;
  deploy: DeployInfo;
};

export type Worktree = { name: string; branch: string | null };
/** 跑 git：回 stdout、失敗 null。測試時換成假的 */
export type GitRunner = (cwd: string, args: string[]) => Promise<string | null>;

const GIT_TIMEOUT_MS = 5000;

export const runGit: GitRunner = (cwd, args) =>
  new Promise((resolve) => {
    execFile("git", args, { cwd, timeout: GIT_TIMEOUT_MS, windowsHide: true, maxBuffer: 1 << 20 }, (err, stdout) => {
      resolve(err ? null : stdout);
    });
  });

/** 正式站資料夾（git 指令的基準）。DATA_DIR 是 <正式站>/data（server.js 設的）；沒設就用 cwd。WORKERS_REPO 可以換（測試用） */
export function repoRoot(): string {
  if (process.env.WORKERS_REPO) return process.env.WORKERS_REPO;
  return process.env.DATA_DIR ? path.dirname(process.env.DATA_DIR) : /* turbopackIgnore: true */ process.cwd();
}

/** git worktree list --porcelain → 只留 .claude/worktrees/ 底下的（路徑不外傳，只留資料夾名＋完整路徑給後面跑 git 用） */
export function parseWorktrees(porcelain: string): { dir: string; name: string; branch: string | null }[] {
  const out: { dir: string; name: string; branch: string | null }[] = [];
  for (const block of porcelain.split(/\r?\n\r?\n/)) {
    const dir = /^worktree (.+)$/m.exec(block)?.[1]?.trim();
    if (!dir) continue;
    const norm = dir.replaceAll("\\", "/");
    if (!/\/\.claude\/worktrees\/[^/]+$/.test(norm)) continue;
    const ref = /^branch (.+)$/m.exec(block)?.[1]?.trim();
    out.push({ dir, name: norm.split("/").at(-1) ?? "", branch: ref ? ref.replace(/^refs\/heads\//, "") : null });
  }
  return out;
}

const SAFE_REF = /^[\w][\w./-]*$/; // 不准 - 開頭（不然會被當成 git 的選項）

async function progress(git: GitRunner, cwd: string, ref: string, wt: { name: string | null; branch: string | null }, hasWorktree: boolean): Promise<GitProgress> {
  const [count, last, status] = await Promise.all([
    git(cwd, ["rev-list", "--count", `origin/main..${ref}`]),
    git(cwd, ["log", "-1", "--format=%ct%x09%s", ref]),
    hasWorktree ? git(cwd, ["status", "--porcelain"]) : Promise.resolve(null),
  ]);
  const n = count === null ? NaN : Number.parseInt(count.trim(), 10);
  const [ct, ...subject] = (last ?? "").trim().split("\t");
  const t = Number.parseInt(ct, 10);
  return {
    worktree: wt.name,
    branch: wt.branch,
    ahead: Number.isFinite(n) ? n : null,
    lastCommitAt: Number.isFinite(t) ? t * 1000 : null,
    lastSubject: subject.join("\t").slice(0, 200),
    dirty: status === null ? null : status.split(/\r?\n/).filter(Boolean).length,
  };
}

/** 工人跟 worktree 對起來：branch 一樣，或名字就是 worktree 資料夾名 */
export function matchWorktree<T extends { name: string; branch: string | null }>(w: { name: string; branch: string }, wts: T[]): T | undefined {
  return (w.branch ? wts.find((t) => t.branch === w.branch) : undefined) ?? wts.find((t) => t.name === w.name);
}

export async function collectGit(
  workers: RegisteredWorker[],
  git: GitRunner,
  root: string,
): Promise<{ byWorker: Map<string, GitProgress | null>; others: OtherWorktree[] }> {
  const list = await git(root, ["worktree", "list", "--porcelain"]);
  const wts = list ? parseWorktrees(list) : [];
  const infos = new Map(
    await Promise.all(wts.map(async (t) => [t.name, await progress(git, t.dir, "HEAD", t, true)] as const)),
  );
  const used = new Set<string>();
  const byWorker = new Map<string, GitProgress | null>();
  await Promise.all(
    workers.map(async (w) => {
      const wt = matchWorktree(w, wts);
      if (wt) {
        used.add(wt.name);
        byWorker.set(w.name, infos.get(wt.name) ?? null);
      } else if (w.branch && SAFE_REF.test(w.branch)) {
        // worktree 已經收掉但 branch 還在（等合併）：只算 commit，沒有未 commit 的檔案數
        byWorker.set(w.name, await progress(git, root, w.branch, { name: null, branch: w.branch }, false));
      } else {
        byWorker.set(w.name, null);
      }
    }),
  );
  const others = wts
    .filter((t) => !used.has(t.name))
    .map((t) => ({ ...(infos.get(t.name) as GitProgress), worktree: t.name }))
    .toSorted((a, b) => (b.lastCommitAt ?? 0) - (a.lastCommitAt ?? 0));
  return { byWorker, others };
}

type QueueLike = {
  status(kind: string): {
    slots: number;
    typicalMs: number;
    running: { port?: number; root?: string; startedAt?: number }[];
    waiting: { port?: number; root?: string; enqueuedAt?: number }[];
  };
};

export function collectQueue(queue: QueueLike, now: number): QueueKind[] {
  const who = (root?: string) => (root ? (root.replaceAll("\\", "/").split("/").filter(Boolean).at(-1) ?? "?") : "?");
  return (["build", "e2e"] as const).map((kind) => {
    const s = queue.status(kind);
    return {
      kind,
      slots: s.slots,
      typicalMs: s.typicalMs,
      running: s.running.map((t) => ({ port: t.port ?? null, who: who(t.root), ms: Math.max(0, now - (t.startedAt ?? now)) })),
      waiting: s.waiting.map((t) => ({ port: t.port ?? null, who: who(t.root), ms: Math.max(0, now - (t.enqueuedAt ?? now)) })),
    };
  });
}

function isDeploying(now: number): boolean {
  try {
    return now - fs.statSync(dataFile(null, "deploying.lock")).mtimeMs < 30 * 60_000;
  } catch {
    return false;
  }
}

async function readDeployInfo(git: GitRunner, root: string): Promise<DeployInfo> {
  const last = readDeploys().at(0);
  if (!last) return null;
  let commit: string | null = null;
  try {
    const raw = fs.readFileSync(dataFile(null, "last-deployed-commit.txt"), "utf8").trim();
    if (/^[0-9a-f]{40}$/.test(raw)) commit = raw;
  } catch {}
  const subject = commit ? ((await git(root, ["log", "-1", "--format=%s", commit]))?.trim().slice(0, 200) ?? "") : "";
  return { start: last.start, seconds: last.seconds ?? null, result: last.result, commit: commit?.slice(0, 7) ?? null, subject };
}

export async function loadWorkers(opts: { git?: GitRunner; now?: number } = {}): Promise<WorkersSnapshot> {
  const git = opts.git ?? runGit;
  const now = opts.now ?? Date.now();
  const root = repoRoot();
  const registered = readWorkers() as RegisteredWorker[];
  const queue = createQueue({
    dir: process.env.TEST_QUEUE_DIR || path.join(os.tmpdir(), "kbs0830-test", "queue"),
    slots: { build: Number(process.env.TEST_BUILD_SLOTS) > 0 ? Number(process.env.TEST_BUILD_SLOTS) : 1, e2e: Number(process.env.TEST_E2E_SLOTS) > 0 ? Number(process.env.TEST_E2E_SLOTS) : 1 },
  }) as QueueLike;
  const [{ byWorker, others }, deploy] = await Promise.all([collectGit(registered, git, root), readDeployInfo(git, root)]);
  const workers = registered
    .map((w) => ({ ...w, stateLabel: (STATE_LABEL as Record<string, string>)[w.state] ?? w.state, git: byWorker.get(w.name) ?? null }))
    // 要你處理的排最前面，其次工作中，已合併沉到最後；同狀態新更新的在前
    .toSorted((a, b) => RANK[a.state] - RANK[b.state] || b.updatedAt - a.updatedAt);
  return { generatedAt: now, workers, others, queue: collectQueue(queue, now), deploying: isDeploying(now), deploy };
}

const RANK: Record<WorkerState, number> = { blocked: 0, review: 1, working: 2, queued: 3, merged: 4 };
