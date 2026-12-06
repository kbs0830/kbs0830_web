import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createQueue, describeWait } from "./build-queue.js";

const fast = { pollMs: 10, reportMs: 1e9, onWait: () => {} };
let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "build-queue-test-"));
});
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

/** 一個已經結束的行程的 pid */
function deadPid() {
  return spawnSync(process.execPath, ["-e", ""]).pid as number;
}

function plant(kind: string, seq: number, ticket: object, mtimeAgoMs = 0) {
  fs.mkdirSync(path.join(dir, kind), { recursive: true });
  const file = path.join(dir, kind, `${String(seq).padStart(8, "0")}.json`);
  fs.writeFileSync(file, JSON.stringify(ticket));
  if (mtimeAgoMs) {
    const t = new Date(Date.now() - mtimeAgoMs);
    fs.utimesSync(file, t, t);
  }
  return file;
}

describe("build-queue", () => {
  it("持有名額（已 startedAt）的行程 pid 不在了：心跳還新鮮也立刻當過期，下一位馬上上", async () => {
    const q = createQueue({ dir, slots: { e2e: 1 } });
    plant("e2e", 1, { kind: "e2e", pid: deadPid(), startedAt: Date.now() - 44 * 60_000, enqueuedAt: Date.now() - 44 * 60_000, port: 3207 });
    expect(q.status("e2e").running).toEqual([]);
    const t0 = Date.now();
    const s = await q.acquire("e2e", { port: 3208 }, fast);
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(q.status("e2e").running.map((t) => t.port)).toEqual([3208]);
    s.release();
  });

  it("名額 2：前兩個馬上跑，第三個等到有人放掉", async () => {
    const q = createQueue({ dir, slots: { build: 2 } });
    const a = await q.acquire("build", { port: 3201 }, fast);
    const b = await q.acquire("build", { port: 3202 }, fast);
    let cStarted = false;
    const c = q.acquire("build", { port: 3203 }, fast).then((s) => ((cStarted = true), s));
    await sleep(100);
    expect(cStarted).toBe(false);
    expect(q.status("build").running.map((t) => t.port)).toEqual([3201, 3202]);
    expect(q.status("build").waiting.map((t) => t.port)).toEqual([3203]);
    a.release();
    const cs = await c;
    expect(q.status("build").running.map((t) => t.port)).toEqual([3202, 3203]);
    b.release();
    cs.release();
    expect(q.tickets("build")).toEqual([]);
  });

  it("先來先跑：名額 1，照排隊順序接上", async () => {
    const q = createQueue({ dir, slots: { build: 1 } });
    const order: number[] = [];
    const first = await q.acquire("build", { port: 1 }, fast);
    const waiters = [2, 3, 4].map((port) =>
      q.acquire("build", { port }, fast).then(async (s) => {
        order.push(port);
        await sleep(30);
        s.release();
      }),
    );
    await sleep(50);
    order.push(1);
    first.release();
    await Promise.all(waiters);
    expect(order).toEqual([1, 2, 3, 4]);
  });

  it("build 跟 e2e 名額分開算", async () => {
    const q = createQueue({ dir, slots: { build: 1, e2e: 1 } });
    const b = await q.acquire("build", {}, fast);
    const e = await q.acquire("e2e", {}, { ...fast, timeoutMs: 200 });
    b.release();
    e.release();
  });

  it("持有者的行程死了：牌子自動清掉、名額釋放", async () => {
    const q = createQueue({ dir, slots: { build: 1 } });
    plant("build", 1, { pid: deadPid(), port: 3299, startedAt: Date.now() });
    const s = await q.acquire("build", {}, { ...fast, timeoutMs: 500 });
    expect(q.tickets("build").map((t) => t.pid)).toEqual([process.pid]);
    s.release();
  });

  it("pid 還在但心跳超過 2 分鐘沒更新（pid 被重用）也算死掉", async () => {
    const q = createQueue({ dir, slots: { build: 1 } });
    plant("build", 1, { pid: process.pid, port: 3298, startedAt: Date.now() - 600_000 }, 3 * 60_000);
    const s = await q.acquire("build", {}, { ...fast, timeoutMs: 500 });
    s.release();
  });

  it("寫到一半的空牌子：10 秒內當活的，太舊就清掉", () => {
    const q = createQueue({ dir, slots: { build: 1 } });
    fs.mkdirSync(path.join(dir, "build"), { recursive: true });
    const young = path.join(dir, "build", "00000001.json");
    fs.writeFileSync(young, "");
    expect(q.tickets("build")).toHaveLength(1);
    const old = new Date(Date.now() - 20_000);
    fs.utimesSync(young, old, old);
    expect(q.tickets("build")).toHaveLength(0);
  });

  it("部署優先：部署中不開始新的，部署完才開始", async () => {
    let dep = true;
    const q = createQueue({ dir, slots: { build: 2 }, deploying: () => dep });
    let started = false;
    const p = q.acquire("build", {}, fast).then((s) => ((started = true), s));
    await sleep(100);
    expect(started).toBe(false);
    dep = false;
    (await p).release();
    expect(started).toBe(true);
  });

  it("逾時就放棄、說明誰擋著，而且自己的牌子會刪掉", async () => {
    const q = createQueue({ dir, slots: { build: 1 } });
    const holder = await q.acquire("build", { port: 3211, root: "C:/x/worktrees/foo" }, fast);
    await expect(q.acquire("build", { port: 3212 }, { ...fast, timeoutMs: 150 })).rejects.toThrow(/超過 0 分鐘，放棄：在跑的 :3211（pid \d+，foo/);
    expect(q.tickets("build")).toHaveLength(1);
    holder.release();
  });

  it("部署一直沒結束而逾時：原因寫部署", async () => {
    const q = createQueue({ dir, slots: { build: 1 }, deploying: () => true });
    await expect(q.acquire("build", {}, { ...fast, timeoutMs: 100 })).rejects.toThrow(/正式站一直在部署/);
  });

  it("用歷史中位數估等待時間：名額 1、在跑 1 個、前面再 1 個 → 約 2 次的時間", async () => {
    const q = createQueue({ dir, slots: { build: 1 } });
    for (const ms of [60_000, 120_000, 600_000]) q.record("build", ms); // 中位數 120 秒
    expect(q.typicalMs("build")).toBe(120_000);
    plant("build", 1, { pid: process.pid, port: 1, startedAt: Date.now() - 30_000 }); // 已跑 30 秒 → 剩 90 秒
    plant("build", 2, { pid: process.pid, port: 2 });
    plant("build", 3, { pid: process.pid, port: 3 });
    const s = q.status("build", 3);
    expect(s.ahead).toBe(1);
    expect(s.etaMs).toBeGreaterThan(205_000); // 90 + 120 = 210 秒
    expect(s.etaMs).toBeLessThan(215_000);
    expect(describeWait({ ...s, deploying: false, waitedMs: 0 })).toMatch(/前面還有 1 個，在跑的 :1，大約再等 4 分鐘/);
  });

  it("歷史只留最近 10 次；沒歷史用預設（build 3 分、E2E 5 分）", () => {
    const q = createQueue({ dir });
    expect(q.typicalMs("build")).toBe(180_000);
    expect(q.typicalMs("e2e")).toBe(300_000);
    for (let i = 1; i <= 15; i++) q.record("e2e", i * 1000);
    const h = JSON.parse(fs.readFileSync(path.join(dir, "history.json"), "utf8"));
    expect(h.e2e).toEqual([6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((x) => x * 1000));
  });

  it("另一個行程排隊時被硬砍：牌子留著但 pid 不在，後面的照樣接上", async () => {
    const q = createQueue({ dir, slots: { build: 1 } });
    const holder = await q.acquire("build", {}, fast);
    plant("build", 2, { pid: deadPid(), port: 3250 }); // 排第一個的死掉了
    let started = false;
    const p = q.acquire("build", { port: 3251 }, fast).then((s) => ((started = true), s));
    await sleep(50);
    expect(started).toBe(false);
    holder.release();
    (await p).release();
  });
});

describe("build-queue：號碼牌上的進度與歷史項數（2026-12-07，工人看板的進度條）", () => {
  it("update() 把 progress 寫進自己的牌子，status() 讀得到；牌子其他欄位不變", async () => {
    const q = createQueue({ dir, slots: { e2e: 1 } });
    const s = await q.acquire("e2e", { port: 3208, root: "/x/worktrees/a" }, fast);
    expect(s.update({ progress: { done: 130, total: 604, at: 123 } })).toBe(true);
    const [t] = q.status("e2e").running;
    expect(t).toMatchObject({ port: 3208, root: "/x/worktrees/a", pid: process.pid, progress: { done: 130, total: 604, at: 123 } });
    expect(t.startedAt).toBeGreaterThan(0);
    // 沒有留下暫存檔
    expect(fs.readdirSync(path.join(dir, "e2e"))).toEqual(["00000001.json"]);
    s.release();
  });

  it("release 之後 update 不會把牌子建回來", async () => {
    const q = createQueue({ dir, slots: { e2e: 1 } });
    const s = await q.acquire("e2e", {}, fast);
    s.release();
    expect(s.update({ progress: { done: 1, total: 2, at: 1 } })).toBe(false);
    expect(fs.readdirSync(path.join(dir, "e2e"))).toEqual([]);
  });

  it("寫到一半被砍留下的暫存檔：超過 2 分鐘才清，不會被當成號碼牌", () => {
    const q = createQueue({ dir, slots: { e2e: 1 } });
    fs.mkdirSync(path.join(dir, "e2e"), { recursive: true });
    const old = path.join(dir, "e2e", "00000001.json.999.tmp");
    const fresh = path.join(dir, "e2e", "00000002.json.998.tmp");
    fs.writeFileSync(old, "{");
    fs.writeFileSync(fresh, "{");
    const t = new Date(Date.now() - 3 * 60_000);
    fs.utimesSync(old, t, t);
    expect(q.tickets("e2e")).toEqual([]);
    expect(fs.existsSync(old)).toBe(false);
    expect(fs.existsSync(fresh)).toBe(true);
  });

  it("record 帶項數：history() 給 ms 跟 runs（舊的歷史沒有 runs 也讀得到）；typicalMs 照舊是中位數", () => {
    fs.writeFileSync(path.join(dir, "history.json"), JSON.stringify({ e2e: [20_000, 30_000] }));
    const q = createQueue({ dir });
    q.record("e2e", 600_000, { items: 604 });
    q.record("e2e", 10_000, { items: 3 });
    q.record("e2e", 15_000);
    expect(q.history("e2e")).toEqual({
      ms: [20_000, 30_000, 600_000, 10_000, 15_000],
      runs: [{ ms: 600_000, items: 604 }, { ms: 10_000, items: 3 }, { ms: 15_000, items: null }],
    });
    expect(q.typicalMs("e2e")).toBe(20_000);
    expect(q.history("build")).toEqual({ ms: [], runs: [] });
  });
});
