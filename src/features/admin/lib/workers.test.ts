import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createQueue } from "@scripts/lib/build-queue.js";
import { branchTable, collectGit, collectQueue, deployProgress, loadWorkers, sampleOf, matchWorktree, parseWorktrees, type GitRunner, type StatusCache } from "@/features/admin/lib/workers";

const PORCELAIN = [
  "worktree C:/Users/user/Desktop/kbs0830_web-master\nHEAD aaa\nbranch refs/heads/main",
  "worktree C:/Users/user/Desktop/kbs0830_web-master/.claude/worktrees/alpha\nHEAD bbb\nbranch refs/heads/claude/alpha-1",
  "worktree C:/Users/user/Desktop/kbs0830_web-master/.claude/worktrees/beta\nHEAD ccc\ndetached",
  "worktree C:/Users/user/Desktop/kbs0830_web-master/.claude/worktrees/gamma\nHEAD ddd\nbranch refs/heads/claude/gamma",
].join("\n\n");

/** 假的 git：依 cwd＋指令回固定答案 */
const fakeGit: GitRunner = async (cwd, args) => {
  const key = args[0];
  const who = cwd.replaceAll("\\", "/").split("/").at(-1);
  if (key === "worktree") return PORCELAIN;
  if (key === "rev-list") return who === "alpha" ? "3\n" : who === "beta" ? "0\n" : args[2] === "origin/main..claude/gone" ? "7\n" : "1\n";
  if (key === "log") return who === "alpha" ? "1700000000\t修好 A\t帶 tab\n" : "1690000000\t其他\n";
  if (key === "status") return who === "alpha" ? " M a.ts\n?? b.ts\n" : "";
  return null;
};

describe("parseWorktrees", () => {
  it("只留 .claude/worktrees 底下的，分出 branch／detached；Windows 反斜線也行", () => {
    const out = parseWorktrees(PORCELAIN.replace(/^worktree .+$/gm, (l) => l.replaceAll("/", "\\")));
    expect(out.map((w) => [w.name, w.branch])).toEqual([["alpha", "claude/alpha-1"], ["beta", null], ["gamma", "claude/gamma"]]);
  });
});

describe("matchWorktree", () => {
  const wts = [{ name: "alpha", branch: "claude/alpha-1" }, { name: "beta", branch: null }];
  it("先比 branch、再比資料夾名；都不中 undefined", () => {
    expect(matchWorktree({ name: "x", branch: "claude/alpha-1" }, wts)?.name).toBe("alpha");
    expect(matchWorktree({ name: "beta", branch: "" }, wts)?.name).toBe("beta");
    expect(matchWorktree({ name: "zzz", branch: "nope" }, wts)).toBeUndefined();
  });
});

describe("collectGit", () => {
  const w = (name: string, branch: string) => ({ name, branch, task: "", state: "working" as const, model: "", note: "", session: "", updatedAt: 0 });
  it("領先數、最新 commit、未 commit 檔案數；沒登記的 worktree 放進 others", async () => {
    const { byWorker, others } = await collectGit([w("a", "claude/alpha-1")], fakeGit, "/repo", { statusCache: new Map() });
    expect(byWorker.get("a")).toEqual({ worktree: "alpha", branch: "claude/alpha-1", ahead: 3, lastCommitAt: 1_700_000_000_000, lastSubject: "修好 A\t帶 tab", dirty: 2 });
    expect(others.map((o) => o.worktree)).toEqual(["beta", "gamma"]);
    expect(others[0]).toMatchObject({ ahead: 0, dirty: 0 });
  });
  it("worktree 已收掉、branch 還在：只算 commit，dirty 是 null；branch 長得怪（-- 開頭）不跑 git", async () => {
    const { byWorker } = await collectGit([w("gone", "claude/gone"), w("evil", "--output=x")], fakeGit, "/repo", { statusCache: new Map() });
    expect(byWorker.get("gone")).toMatchObject({ worktree: null, ahead: 7, dirty: null });
    expect(byWorker.get("evil")).toBeNull();
  });
  it("git 掛了：不丟例外，全部 null", async () => {
    const { byWorker, others } = await collectGit([w("a", "claude/alpha-1")], async () => null, "/repo", { statusCache: new Map() });
    expect(byWorker.get("a")).toEqual({ worktree: null, branch: "claude/alpha-1", ahead: null, lastCommitAt: null, lastSubject: "", dirty: null });
    expect(others).toEqual([]);
  });
});

describe("collectGit：一次問完（for-each-ref）＋ status 快取（2026-12-03 加速）", () => {
  const w = (name: string, branch: string) => ({ name, branch, task: "", state: "working" as const, model: "", note: "", session: "", updatedAt: 0 });
  const FOR_EACH = [
    "refs/heads/claude/alpha-1\t1700000000\t3 10\t修好 A\t帶 tab",
    "refs/heads/claude/gamma\t1690000000\t1 0\t其他",
    "refs/heads/claude/gone\t1680000000\t7 2\t收掉的",
  ].join("\n");
  /** 會數每種指令跑了幾次的假 git：for-each-ref 回表，rev-list／log 一旦被叫就代表沒走批次 */
  const counting = () => {
    const calls: string[] = [];
    const git: GitRunner = async (cwd, args) => {
      calls.push(args[0]);
      if (args[0] === "for-each-ref") return FOR_EACH;
      return fakeGit(cwd, args);
    };
    return { git, calls };
  };

  it("領先數＋最新 commit 只問一次、結果跟逐個問一樣；beta（detached）才逐個問", async () => {
    const { git, calls } = counting();
    const { byWorker, others } = await collectGit([w("a", "claude/alpha-1"), w("gone", "claude/gone")], git, "/repo", { statusCache: new Map() });
    expect(byWorker.get("a")).toEqual({ worktree: "alpha", branch: "claude/alpha-1", ahead: 3, lastCommitAt: 1_700_000_000_000, lastSubject: "修好 A	帶 tab", dirty: 2 });
    expect(byWorker.get("gone")).toMatchObject({ worktree: null, ahead: 7, lastSubject: "收掉的", dirty: null });
    expect(others.find((o) => o.worktree === "gamma")).toMatchObject({ ahead: 1, lastCommitAt: 1_690_000_000_000 });
    expect(calls.filter((c) => c === "for-each-ref")).toHaveLength(1);
    // 只有 detached 的 beta 退回逐個問（rev-list＋log 各一次）
    expect(calls.filter((c) => c === "rev-list")).toHaveLength(1);
    expect(calls.filter((c) => c === "log")).toHaveLength(1);
  });

  it("git 太舊、for-each-ref 失敗：退回逐個問，結果不變", async () => {
    const { byWorker } = await collectGit([w("a", "claude/alpha-1")], fakeGit, "/repo", { statusCache: new Map() });
    expect(byWorker.get("a")).toMatchObject({ ahead: 3, dirty: 2 });
  });

  it("git status 45 秒內不重跑（有結果才記）；過了才再問", async () => {
    const { git, calls } = counting();
    const cache: StatusCache = new Map();
    const run = (now: number) => collectGit([w("a", "claude/alpha-1")], git, "/repo", { now, statusCache: cache });
    await run(1_000);
    const first = calls.filter((c) => c === "status").length;
    expect(first).toBe(3); // alpha、beta、gamma 各一次
    await run(1_000 + 30_000);
    expect(calls.filter((c) => c === "status").length).toBe(first);
    const { byWorker } = await run(1_000 + 46_000);
    expect(calls.filter((c) => c === "status").length).toBe(first * 2);
    expect(byWorker.get("a")?.dirty).toBe(2);
  });

  it("過期的 status 每一輪最多重問 10 個，其餘先顯示舊值（從沒問過的不受限）", async () => {
    const MANY = Array.from({ length: 14 }, (_, i) => `worktree C:/r/.claude/worktrees/w${i}\nHEAD x\nbranch refs/heads/b${i}`).join("\n\n");
    let statusCalls = 0;
    let dirtyFiles = " M a\n";
    const git: GitRunner = async (_cwd, args) => {
      if (args[0] === "worktree") return MANY;
      if (args[0] === "for-each-ref") return "";
      if (args[0] === "status") {
        statusCalls++;
        return dirtyFiles;
      }
      return "0\n";
    };
    const cache: StatusCache = new Map();
    await collectGit([], git, "/r", { now: 0, statusCache: cache });
    expect(statusCalls).toBe(14); // 第一次：全部都沒問過，全問
    dirtyFiles = " M a\n M b\n";
    await collectGit([], git, "/r", { now: 50_000, statusCache: cache }); // 全部過期
    expect(statusCalls).toBe(14 + 10);
    const { others } = await collectGit([], git, "/r", { now: 50_001, statusCache: cache }); // 剩下 4 個還是舊的 → 這輪補上
    expect(statusCalls).toBe(14 + 10 + 4);
    expect(others.map((o) => o.dirty).every((d) => d === 2)).toBe(true);
  });

  it("status 失敗不記快取，下一輪馬上再試", async () => {
    let fail = true;
    const git: GitRunner = async (cwd, args) => (args[0] === "status" && fail ? null : fakeGit(cwd, args));
    const cache: StatusCache = new Map();
    const first = await collectGit([w("a", "claude/alpha-1")], git, "/repo", { now: 1, statusCache: cache });
    expect(first.byWorker.get("a")?.dirty).toBeNull();
    fail = false;
    const second = await collectGit([w("a", "claude/alpha-1")], git, "/repo", { now: 2, statusCache: cache });
    expect(second.byWorker.get("a")?.dirty).toBe(2);
  });

  it("branchTable：不合法的 branch 名不送給 git；空清單不跑 git", async () => {
    const seen: string[][] = [];
    const git: GitRunner = async (_cwd, args) => {
      seen.push(args);
      return "";
    };
    expect((await branchTable(git, "/repo", []))?.size).toBe(0);
    await branchTable(git, "/repo", ["--output=x", "ok/branch", "ok/branch"]);
    expect(seen).toHaveLength(1);
    expect(seen[0].filter((a) => a.startsWith("refs/heads/"))).toEqual(["refs/heads/ok/branch"]);
  });
});

describe("collectQueue", () => {
  it("只留資料夾名（不外傳絕對路徑），算出跑多久、等多久", () => {
    const now = 1_000_000;
    const fake = {
      status: (kind: string) => ({
        slots: 1,
        typicalMs: 120_000,
        running: kind === "build" ? [{ port: 3201, root: "C:\\Users\\user\\x\\.claude\\worktrees\\alpha", startedAt: now - 30_000 }] : [],
        waiting: kind === "build" ? [{ port: 3202, root: "/a/b/beta", enqueuedAt: now - 5000 }] : [],
      }),
    };
    const [b, e] = collectQueue(fake, now);
    // 沒有歷史：只給已跑時間，不估
    expect(b.running).toEqual([{ port: 3201, who: "alpha", ms: 30_000, progress: null, ratio: null, remainingMs: null }]);
    expect(b.sample).toEqual({ n: 0, itemRuns: 0, minItems: null, maxItems: null, perItemMs: null });
    expect(b.waiting).toEqual([{ port: 3202, who: "beta", ms: 5000, wait: null }]);
    expect(e.running).toEqual([]);
    // 固定名額（沒有 basis）：不給負載
    expect(b).toMatchObject({ basis: null, load: null });
  });
  it("E2E 依 CPU：帶名額依據、現在負載、獨佔標記、等待原因（截到 120 字）", () => {
    const now = 1_000_000;
    const fake = {
      status: (kind: string) => ({
        slots: kind === "e2e" ? 3 : 1,
        basis: kind === "e2e" ? "依 CPU：20 執行緒" : null,
        typicalMs: 60_000,
        running: kind === "e2e" ? [{ port: 3299, root: "/w/dispatch-merge", startedAt: now - 1000, exclusive: true }] : [],
        waiting: kind === "e2e" ? [{ port: 3201, root: "/w/a", enqueuedAt: now - 2000, wait: "總機的完整 E2E 獨佔中，等它跑完" }, { port: 3202, root: "/w/b", enqueuedAt: now, wait: "x".repeat(300), exclusive: "yes" }] : [],
      }),
    };
    const [b, e] = collectQueue(fake, now, { cpuPct: 42, freeGb: 12.3 });
    expect(b).toMatchObject({ basis: null, load: null });
    expect(e).toMatchObject({ slots: 3, basis: "依 CPU：20 執行緒", load: { cpuPct: 42, freeGb: 12.3 } });
    expect(e.running[0]).toMatchObject({ port: 3299, exclusive: true });
    expect(e.waiting[0]).toEqual({ port: 3201, who: "a", ms: 2000, wait: "總機的完整 E2E 獨佔中，等它跑完" });
    // 不是 true 的 exclusive 不算；太長的原因截掉
    expect(e.waiting[1]).not.toHaveProperty("exclusive");
    expect(e.waiting[1].wait).toHaveLength(120);
  });
  it("真的號碼牌資料夾：createQueue 寫的牌子讀得出來", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "workers-queue-"));
    try {
      const q = createQueue({ dir, slots: { build: 1, e2e: 1 } });
      const slot = await q.acquire("build", { port: 3233, root: "/x/.claude/worktrees/zeta" }, { pollMs: 5, reportMs: 1e9, onWait: () => {} });
      const [b] = collectQueue(q, Date.now());
      expect(b.running).toMatchObject([{ port: 3233, who: "zeta" }]);
      slot.release();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("collectQueue：進度與估算（2026-12-07，工人看板的進度條）", () => {
  const now = 1_000_000;
  const history = {
    // 最近 4 次：小測試 3 項 9 秒、10 項 20 秒、整套 600 項 600 秒；一次沒記到項數
    ms: [9000, 20_000, 600_000, 15_000],
    runs: [
      { ms: 9000, items: 3 },
      { ms: 20_000, items: 10 },
      { ms: 600_000, items: 600 },
      { ms: 15_000, items: null },
    ],
  };
  const fake = (progress?: unknown) => ({
    status: (kind: string) => ({
      slots: 1,
      typicalMs: kind === "build" ? 60_000 : 20_000,
      running: [{ port: 3201, root: "/w/.claude/worktrees/alpha", startedAt: now - 260_000, progress }],
      waiting: [],
    }),
    history: (kind: string) => (kind === "e2e" ? history : { ms: [50_000, 60_000, 70_000], runs: [] }),
  });

  it("E2E 有 [n/N]：130／604，這一輪每項 2 秒 × 剩 474 項", () => {
    const [, e] = collectQueue(fake({ done: 130, total: 604, at: now }), now);
    expect(e.running[0]).toMatchObject({ progress: { done: 130, total: 604 }, ratio: 130 / 604, remainingMs: 948_000 });
  });

  it("E2E 才剛開始（不到 3 項）：用歷史的每項平均（總時間 629 秒 ÷ 613 項，不被小測試的啟動時間拉高）", () => {
    const [, e] = collectQueue(fake({ done: 1, total: 100, at: now }), now);
    expect(e.sample).toEqual({ n: 4, itemRuns: 3, minItems: 3, maxItems: 600, perItemMs: 1026 });
    expect(e.running[0].remainingMs).toBe(99 * 1026);
  });

  it("號碼牌上的 progress 不對（別的行程寫壞、數字不合理）就當沒有", () => {
    for (const bad of [{ done: "x", total: 3, at: 1 }, { done: 1, total: 0, at: 1 }, { done: -1, total: 3, at: 1 }, "130/604", null]) {
      const [, e] = collectQueue(fake(bad), now);
      expect(e.running[0].progress).toBeNull();
      expect(e.running[0].ratio).toBeNull(); // E2E 沒有進度不畫條（「平常」是各種大小混在一起的中位數，拿來估會很不準）
    }
  });

  it("build：已跑時間 ÷ 平常（歷史中位數）；超過平常夾在 1、剩 0", () => {
    const [b] = collectQueue(fake(), now);
    expect(b.running[0]).toMatchObject({ progress: null, ratio: 1, remainingMs: 0 }); // 跑了 260 秒、平常 60 秒
    const mid = { ...fake(), status: () => ({ slots: 1, typicalMs: 60_000, running: [{ port: 1, root: "/a", startedAt: now - 15_000 }], waiting: [] }) };
    expect(collectQueue(mid, now)[0].running[0]).toMatchObject({ ratio: 0.25, remainingMs: 45_000 });
  });
});

describe("deployProgress：部署中才有進度", () => {
  const now = Date.parse("2026-12-07T05:11:00+08:00");
  const run = { start: "2026-12-07T05:10:00+08:00", step: 1, result: "running" as const };
  it("第 2 步 next build、已跑 60 秒、平常 66 秒（最近 5 次）", () => {
    expect(deployProgress(run, { seconds: 66, samples: 5 }, true, now)).toEqual({
      step: 1,
      steps: ["抓程式碼", "next build", "切換槽", "驗證", "完成"],
      elapsedMs: 60_000,
      avgMs: 66_000,
      samples: 5,
    });
  });
  it("沒有成功紀錄：avgMs null（只顯示已跑時間）", () => {
    expect(deployProgress(run, null, true, now)).toMatchObject({ avgMs: null, samples: 0 });
  });
  it("做完了、或中途斷掉（log 停在 running、沒有部署鎖、超過 30 分鐘）不顯示", () => {
    expect(deployProgress({ ...run, result: "ok" }, null, false, now)).toBeNull();
    expect(deployProgress(run, null, false, now + 31 * 60_000)).toBeNull();
    expect(deployProgress(run, null, true, now + 31 * 60_000)).not.toBeNull(); // 鎖還在：真的還在部署
    expect(deployProgress(null, null, true, now)).toBeNull();
  });
});

describe("sampleOf：「平常約 N」的樣本說明", () => {
  it("沒有歷史", () => {
    expect(sampleOf(undefined)).toEqual({ n: 0, itemRuns: 0, minItems: null, maxItems: null, perItemMs: null });
  });
  it("舊的歷史（沒有 runs）：只有次數", () => {
    expect(sampleOf({ ms: [1, 2, 3], runs: [] })).toEqual({ n: 3, itemRuns: 0, minItems: null, maxItems: null, perItemMs: null });
  });
});

describe("loadWorkers（整包組裝）", () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "workers-load-"));
    fs.mkdirSync(path.join(dir, "logs"));
    vi.stubEnv("DISPATCH_FILE", path.join(dir, "dispatch.json"));
    vi.stubEnv("DATA_DIR", path.join(dir, "data"));
    vi.stubEnv("LOGS_DIR", path.join(dir, "logs"));
    vi.stubEnv("TEST_QUEUE_DIR", path.join(dir, "queue"));
    vi.stubEnv("WORKERS_REPO", "/repo");
    const row = (name: string, state: string, updatedAt: number) => ({ name, task: `${name} 的任務`, state, model: "sonnet", note: "", session: "", branch: name === "a" ? "claude/alpha-1" : "", updatedAt });
    fs.writeFileSync(
      path.join(dir, "dispatch.json"),
      JSON.stringify({ workers: [row("m", "merged", 5), row("a", "working", 3), row("b", "blocked", 1), row("r", "review", 2)] }),
    );
    fs.mkdirSync(path.join(dir, "data"));
    fs.writeFileSync(path.join(dir, "data", "last-deployed-commit.txt"), "a".repeat(40));
    fs.writeFileSync(
      path.join(dir, "logs", "deploy.log"),
      "[2026-12-02T07:40:00+08:00] ===== Deploy started =====\n[2026-12-02T07:42:24+08:00] ===== Deploy succeeded — x =====\n",
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("要你處理的排前面、已合併沉底；帶 git 進度、部署、排隊；沒有絕對路徑", async () => {
    const git: GitRunner = async (cwd, args) => (args[0] === "log" && args[3] === "a".repeat(40) ? "修好東西\n" : fakeGit(cwd, args));
    const snap = await loadWorkers({ git, now: Date.parse("2026-12-02T08:00:00+08:00"), statusCache: new Map() });
    expect(snap.workers.map((w) => w.name)).toEqual(["b", "r", "a", "m"]);
    expect(snap.workers.find((w) => w.name === "a")?.git).toMatchObject({ worktree: "alpha", ahead: 3, dirty: 2 });
    expect(snap.workers.find((w) => w.name === "b")?.stateLabel).toBe("卡住要你決定");
    expect(snap.deploy).toEqual({ start: "2026-12-02T07:40:00+08:00", seconds: 144, result: "ok", commit: "aaaaaaa", subject: "修好東西", progress: null });
    expect(snap.queue.map((k) => k.kind)).toEqual(["build", "e2e"]);
    expect(snap.deploying).toBe(false);
    expect(JSON.stringify(snap)).not.toMatch(/[A-Za-z]:[\\/]/);
  });

  it("部署中（log 最後一輪在 next build、有部署鎖）：帶步驟、已跑時間、上一次成功的時間；號碼牌上的 E2E 進度也帶出來", async () => {
    fs.appendFileSync(
      path.join(dir, "logs", "deploy.log"),
      "[2026-12-02T07:59:00+08:00] ===== Deploy started =====\n[2026-12-02T07:59:01+08:00] git fetch origin main\n" +
        "[2026-12-02T07:59:02+08:00]   Updating 1..2\n[2026-12-02T07:59:05+08:00] next build → .live/.next-a（線上是 .live/.next-b，照常服務）\n" +
        "[2026-12-02T07:59:30+08:00]   ✓ Compiled successfully\n",
    );
    fs.writeFileSync(path.join(dir, "data", "deploying.lock"), "");
    // E2E 號碼牌（test-server 寫的格式），pid 用自己（活著）
    fs.mkdirSync(path.join(dir, "queue", "e2e"), { recursive: true });
    const now = Date.parse("2026-12-02T08:00:00+08:00");
    fs.writeFileSync(
      path.join(dir, "queue", "e2e", "00000001.json"),
      JSON.stringify({ kind: "e2e", pid: process.pid, port: 3205, root: "/r/.claude/worktrees/beta", enqueuedAt: now - 300_000, startedAt: now - 260_000, progress: { done: 130, total: 604, at: now } }),
    );
    const snap = await loadWorkers({ git: fakeGit, now, statusCache: new Map() });
    expect(snap.deploying).toBe(true);
    expect(snap.deploy).toMatchObject({ result: "running", progress: { step: 1, elapsedMs: 60_000, avgMs: 144_000, samples: 1 } });
    const e2e = snap.queue.find((k) => k.kind === "e2e")!;
    expect(e2e.running[0]).toMatchObject({ who: "beta", port: 3205, progress: { done: 130, total: 604 }, remainingMs: 948_000 });
  });

  it("什麼都沒有也不會壞", async () => {
    fs.rmSync(path.join(dir, "dispatch.json"));
    fs.rmSync(path.join(dir, "logs", "deploy.log"));
    const snap = await loadWorkers({ git: async () => null });
    expect(snap.workers).toEqual([]);
    expect(snap.deploy).toBeNull();
  });
});

describe("loadAiUsage", () => {
  it("讀不到檔：兩邊 null、不壞；有檔：算出 Gemini 每天可用", async () => {
    const { loadAiUsage } = await import("@/features/admin/lib/workers");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-usage-w-"));
    const file = path.join(dir, "x.json");
    vi.stubEnv("AI_USAGE_FILE", file);
    try {
      expect(loadAiUsage(0)).toMatchObject({ claude: null, gemini: null, geminiDailyBudget: null });
      fs.writeFileSync(file, JSON.stringify({ gemini: { updatedAt: "2026-12-07T00:00:00Z", weekly: { used: 4, resetAt: "2026-12-10T00:00:00Z" } } }));
      expect(loadAiUsage(Date.parse("2026-12-07T00:00:00Z")).geminiDailyBudget).toBe(31);
    } finally {
      vi.unstubAllEnvs();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
