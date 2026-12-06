import "server-only";
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { dataFile } from "@/lib/data-file";
import { readDeploys, type DeployResult } from "@/lib/ops/status";
import { createQueue } from "../../../scripts/lib/build-queue.js";
import { readWorkers, STATE_LABEL } from "../../../scripts/lib/dispatch.js";
import { readAiUsage, dailyBudget, CLAUDE_CAP, GEMINI_CAP } from "../../../scripts/lib/ai-usage.js";

// 站長後台 · 工人看板（2026-12-02）：總機派出去的工人做到哪。
// 資料四塊，/api/admin/workers 一次給齊（頁面每 15 秒抓一次）：
//   1. 工人登記：data/dispatch.json（scripts/dispatch-status.js 寫、scripts/lib/dispatch.js 讀）
//   2. 每個工人的 git 進度：即時讀 git（git worktree list --porcelain、rev-list、log、status），只用 execFile＋逾時，不經過 shell
//   3. 測試排隊：直接讀 test-server 的號碼牌資料夾（$TMP/kbs0830-test/queue，scripts/lib/build-queue.js 的 status），不 spawn 指令解析文字
//   4. 部署：logs/deploy.log（跟 /admin/ops 同一個 readDeploys）、data/deploying.lock、data/last-deployed-commit.txt
// 路徑一律顯示相對的（只有 worktree 資料夾名）；不讀也不回 .env.local、token。
//
// 速度（2026-12-03，/admin 加速）：35 個 worktree 時原本每次輪詢要 spawn 約 106 個 git（每個 worktree 三個），
// 實測同時跑要 1.7 秒、正式站上 /api/admin/workers 平均 1.1 秒、最慢 3.4 秒，而且每 15 秒一次吃掉網站那顆 CPU。現在：
//   ① 所有 worktree 的「領先數、最新 commit」用一次 `git for-each-ref`（%(ahead-behind:origin/main)）一起問，不再逐個 worktree 跑 rev-list＋log
//      （git 太舊不認得、或對不到 branch 的 worktree 才退回逐個問）
//   ② 「未 commit 檔案數」（git status，最貴的一個）每個 worktree 記 STATUS_TTL_MS、每一輪最多重問 STATUS_REFRESH_PER_CALL 個（其餘先用舊值，過期時間自然錯開）、
//      最多同時跑 STATUS_PARALLEL 個，不要一次全衝出去
//   ③ 部署的 commit 標題用 sha 當 key 永久記住（commit 不會變）
//   ④ 路由用 loadWorkersShared：同時進來的請求共用同一次計算（開兩個分頁、手機加桌機不會各算一次）、5 秒內直接回上一份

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
/** 一格額度：已用 %、重置時間（ISO）；dailyBudget 只有 Gemini 每週有 */
export type UsageWindow = { used: number; resetAt: string | null } | null;
export type UsageSide = { updatedAt: string | null; fiveHour: UsageWindow; weekly: UsageWindow; fable?: UsageWindow } | null;
export type AiUsage = {
  claude: UsageSide;
  gemini: UsageSide;
  /** 上限：Claude 每週用到 97% 收尾、Gemini 最多 97% */
  caps: { claude: number; gemini: number };
  /** Gemini 每週：到重置前平均每天可用約幾 %；算不出 null */
  geminiDailyBudget: number | null;
};
export type WorkersSnapshot = {
  aiUsage: AiUsage;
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

type BranchInfo = { ahead: number | null; lastCommitAt: number | null; lastSubject: string };
/** 一次問完多個 branch 的領先數＋最新 commit（refs/heads/<branch> → 資訊）。失敗（git 太舊、不是 repo）回 null，呼叫端退回逐個問 */
export async function branchTable(git: GitRunner, root: string, branches: string[]): Promise<Map<string, BranchInfo> | null> {
  const refs = [...new Set(branches.filter((b) => SAFE_REF.test(b)))].map((b) => `refs/heads/${b}`);
  if (refs.length === 0) return new Map();
  const out = await git(root, ["for-each-ref", "--format=%(refname)%09%(committerdate:unix)%09%(ahead-behind:origin/main)%09%(subject)", ...refs]);
  if (out === null) return null;
  const table = new Map<string, BranchInfo>();
  for (const line of out.split(/\r?\n/)) {
    const [ref, ct, ab, ...subject] = line.split("\t");
    if (!ref?.startsWith("refs/heads/")) continue;
    const ahead = Number.parseInt(ab?.split(" ")[0] ?? "", 10);
    const t = Number.parseInt(ct, 10);
    table.set(ref.slice("refs/heads/".length), {
      ahead: Number.isFinite(ahead) ? ahead : null,
      lastCommitAt: Number.isFinite(t) ? t * 1000 : null,
      lastSubject: subject.join("\t").slice(0, 200),
    });
  }
  return table;
}

/** git status 的結果記一陣子（每個 worktree 一筆）：最貴的一個指令，工人做事的速度遠比 15 秒慢 */
const STATUS_TTL_MS = 45_000;
const STATUS_PARALLEL = 4;
export type StatusCache = Map<string, { at: number; dirty: number | null }>;
const sharedStatusCache: StatusCache = new Map();

/** 過期的 status 每一輪最多重問幾個（其他先顯示舊值）：35 個 worktree 不要同一輪全部過期、一起重跑；從沒問過的不受限 */
const STATUS_REFRESH_PER_CALL = 10;

async function dirtyCount(git: GitRunner, dir: string, cache: StatusCache, now: number, budget: { left: number }): Promise<number | null> {
  const hit = cache.get(dir);
  if (hit && now - hit.at < STATUS_TTL_MS) return hit.dirty;
  if (hit) {
    if (budget.left <= 0) return hit.dirty;
    budget.left--;
  }
  const out = await git(dir, ["status", "--porcelain"]);
  const dirty = out === null ? null : out.split(/\r?\n/).filter(Boolean).length;
  // 失敗（null）不記：下一輪馬上再試
  if (dirty !== null) cache.set(dir, { at: now, dirty });
  return dirty;
}

/** 最多同時跑 limit 個：35 個 worktree 一起 spawn git 會把 CPU 吃滿，排成幾個一批 */
async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

/** 單一 ref 逐個問（退路：一次問失敗、detached HEAD、table 裡沒有的 branch） */
async function progressOne(git: GitRunner, cwd: string, ref: string): Promise<BranchInfo> {
  const [count, last] = await Promise.all([git(cwd, ["rev-list", "--count", `origin/main..${ref}`]), git(cwd, ["log", "-1", "--format=%ct%x09%s", ref])]);
  const n = count === null ? NaN : Number.parseInt(count.trim(), 10);
  const [ct, ...subject] = (last ?? "").trim().split("\t");
  const t = Number.parseInt(ct, 10);
  return { ahead: Number.isFinite(n) ? n : null, lastCommitAt: Number.isFinite(t) ? t * 1000 : null, lastSubject: subject.join("\t").slice(0, 200) };
}

/** 工人跟 worktree 對起來：branch 一樣，或名字就是 worktree 資料夾名 */
export function matchWorktree<T extends { name: string; branch: string | null }>(w: { name: string; branch: string }, wts: T[]): T | undefined {
  return (w.branch ? wts.find((t) => t.branch === w.branch) : undefined) ?? wts.find((t) => t.name === w.name);
}

export async function collectGit(
  workers: RegisteredWorker[],
  git: GitRunner,
  root: string,
  opts: { now?: number; statusCache?: StatusCache } = {},
): Promise<{ byWorker: Map<string, GitProgress | null>; others: OtherWorktree[] }> {
  const now = opts.now ?? Date.now();
  const statusCache = opts.statusCache ?? sharedStatusCache;
  const budget = { left: STATUS_REFRESH_PER_CALL };
  const list = await git(root, ["worktree", "list", "--porcelain"]);
  const wts = list ? parseWorktrees(list) : [];
  // 一次問完所有要用到的 branch（worktree 的＋已收掉 worktree 但 branch 還在的）
  const table = await branchTable(git, root, [...wts.flatMap((t) => (t.branch ? [t.branch] : [])), ...workers.map((w) => w.branch)]);
  const infoOf = async (cwd: string, branch: string | null): Promise<BranchInfo> => (branch ? table?.get(branch) : undefined) ?? progressOne(git, cwd, branch && table ? `refs/heads/${branch}` : "HEAD");
  const infos = new Map(
    await mapLimit(wts, STATUS_PARALLEL, async (t) => {
      const [info, dirty] = await Promise.all([infoOf(t.dir, t.branch), dirtyCount(git, t.dir, statusCache, now, budget)]);
      return [t.name, { worktree: t.name, branch: t.branch, ...info, dirty } satisfies GitProgress] as const;
    }),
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
        const info = table?.get(w.branch) ?? (await progressOne(git, root, w.branch));
        byWorker.set(w.name, { worktree: null, branch: w.branch, ...info, dirty: null });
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

const subjectCache = new Map<string, string>(); // commit sha → 標題（commit 不會變，永久記）

async function readDeployInfo(git: GitRunner, root: string): Promise<DeployInfo> {
  const last = readDeploys().at(0);
  if (!last) return null;
  let commit: string | null = null;
  try {
    const raw = fs.readFileSync(dataFile(null, "last-deployed-commit.txt"), "utf8").trim();
    if (/^[0-9a-f]{40}$/.test(raw)) commit = raw;
  } catch {}
  let subject = commit ? (subjectCache.get(commit) ?? "") : "";
  if (commit && !subject) {
    subject = (await git(root, ["log", "-1", "--format=%s", commit]))?.trim().slice(0, 200) ?? "";
    if (subject) subjectCache.set(commit, subject);
  }
  return { start: last.start, seconds: last.seconds ?? null, result: last.result, commit: commit?.slice(0, 7) ?? null, subject };
}

/** 讀 data/ai-usage.json（scripts/ai-usage.js、ask-gemini.js 寫）；網站只讀檔，不去問 agy。檔案不存在就兩邊都是 null */
export function loadAiUsage(now = Date.now()): AiUsage {
  const u = readAiUsage() as { claude: UsageSide; gemini: UsageSide };
  const w = u.gemini?.weekly;
  return { ...u, caps: { claude: CLAUDE_CAP, gemini: GEMINI_CAP }, geminiDailyBudget: w ? dailyBudget(w.used, w.resetAt, GEMINI_CAP, now) : null };
}

export async function loadWorkers(opts: { git?: GitRunner; now?: number; statusCache?: StatusCache } = {}): Promise<WorkersSnapshot> {
  const git = opts.git ?? runGit;
  const now = opts.now ?? Date.now();
  const root = repoRoot();
  const registered = readWorkers() as RegisteredWorker[];
  const queue = createQueue({
    dir: process.env.TEST_QUEUE_DIR || path.join(os.tmpdir(), "kbs0830-test", "queue"),
    slots: { build: Number(process.env.TEST_BUILD_SLOTS) > 0 ? Number(process.env.TEST_BUILD_SLOTS) : 1, e2e: Number(process.env.TEST_E2E_SLOTS) > 0 ? Number(process.env.TEST_E2E_SLOTS) : 1 },
  }) as QueueLike;
  const [{ byWorker, others }, deploy] = await Promise.all([collectGit(registered, git, root, { now, statusCache: opts.statusCache }), readDeployInfo(git, root)]);
  const workers = registered
    .map((w) => ({ ...w, stateLabel: (STATE_LABEL as Record<string, string>)[w.state] ?? w.state, git: byWorker.get(w.name) ?? null }))
    // 要你處理的排最前面，其次工作中，已合併沉到最後；同狀態新更新的在前
    .toSorted((a, b) => RANK[a.state] - RANK[b.state] || b.updatedAt - a.updatedAt);
  return { generatedAt: now, aiUsage: loadAiUsage(now), workers, others, queue: collectQueue(queue, now), deploying: isDeploying(now), deploy };
}

const RANK: Record<WorkerState, number> = { blocked: 0, review: 1, working: 2, queued: 3, merged: 4 };

// 路由用：同時進來的請求共用同一次計算，5 秒內直接回上一份（15 秒輪詢的話每次都是新算的；多開分頁／裝置才吃得到）
const SHARE_MS = 5_000;
let shared: { at: number; snap: WorkersSnapshot } | null = null;
let inflight: Promise<WorkersSnapshot> | null = null;

export async function loadWorkersShared(now = Date.now()): Promise<WorkersSnapshot> {
  if (shared && now - shared.at < SHARE_MS) return shared.snap;
  inflight ??= loadWorkers()
    .then((snap) => {
      shared = { at: Date.now(), snap };
      return snap;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}
