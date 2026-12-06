import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createQueue } from "../../../scripts/lib/build-queue.js";
import { branchTable, collectGit, collectQueue, loadWorkers, matchWorktree, parseWorktrees, type GitRunner, type StatusCache } from "@/lib/admin/workers";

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
    expect(b.running).toEqual([{ port: 3201, who: "alpha", ms: 30_000 }]);
    expect(b.waiting).toEqual([{ port: 3202, who: "beta", ms: 5000 }]);
    expect(e.running).toEqual([]);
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
    expect(snap.deploy).toEqual({ start: "2026-12-02T07:40:00+08:00", seconds: 144, result: "ok", commit: "aaaaaaa", subject: "修好東西" });
    expect(snap.queue.map((k) => k.kind)).toEqual(["build", "e2e"]);
    expect(snap.deploying).toBe(false);
    expect(JSON.stringify(snap)).not.toMatch(/[A-Za-z]:[\\/]/);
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
    const { loadAiUsage } = await import("@/lib/admin/workers");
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
