import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createQueue, decide, describeWait } from "./build-queue.js";
import { createCpuMeter, createLoadGate, e2eSlotsFor } from "./cpu-load.js";

// E2E 名額依 CPU（2026-12-07，使用者：「一次只能跑一台 E2E 改成照 CPU 性能」）：
// 名額 floor(執行緒/6)（1～4）、輪到時看負載、沒人在跑一律放行、總機完整 E2E 獨佔、TEST_E2E_SLOTS 硬上限

const fast = { pollMs: 10, reportMs: 1e9, onWait: () => {} };
let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "e2e-slots-test-"));
});
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

/** 放一張別人的牌子（pid 用自己＝活著） */
function plant(seq: number, t: object) {
  fs.mkdirSync(path.join(dir, "e2e"), { recursive: true });
  const file = path.join(dir, "e2e", `${String(seq).padStart(8, "0")}.json`);
  fs.writeFileSync(file, JSON.stringify({ kind: "e2e", pid: process.pid, enqueuedAt: Date.now(), ...t }));
  return file;
}

describe("e2eSlotsFor：名額＝floor(執行緒/6)，2～4（下限兩台）；TEST_E2E_SLOTS 是硬上限", () => {
  it.each([
    [20, 3],
    [12, 2],
    [8, 2],
    [4, 2],
    [48, 4],
  ])("%i 執行緒 → %i 台", (threads, n) => {
    expect(e2eSlotsFor(threads)).toEqual({ slots: n, basis: `依 CPU：${threads} 執行緒` });
  });
  it("TEST_E2E_SLOTS 有設就用它（調低、調高都照它）；0 或亂寫照 CPU 算", () => {
    expect(e2eSlotsFor(20, "1")).toEqual({ slots: 1, basis: "TEST_E2E_SLOTS=1" });
    expect(e2eSlotsFor(20, "6")).toEqual({ slots: 6, basis: "TEST_E2E_SLOTS=6" });
    expect(e2eSlotsFor(20, "0").slots).toBe(3);
    expect(e2eSlotsFor(20, "abc").slots).toBe(3);
  });
});

describe("createLoadGate：CPU、可用記憶體兩個都過才開始（量法注入假的）", () => {
  const GB = 1024 ** 3;
  it("CPU 82% 擋下，原因寫「等降到 70% 以下」", async () => {
    const g = createLoadGate({ sampleCpu: async () => 82, freeMem: () => 12 * GB, cpuMax: 70, memMinGb: 4 });
    expect(await g.check()).toEqual({ ok: false, cpuPct: 82, freeGb: 12, reason: "CPU 82%，等降到 70% 以下" });
  });
  it("記憶體不夠擋下", async () => {
    const g = createLoadGate({ sampleCpu: async () => 30, freeMem: () => 3.2 * GB, cpuMax: 70, memMinGb: 4 });
    expect(await g.check()).toEqual({ ok: false, cpuPct: 30, freeGb: 3.2, reason: "可用記憶體 3.2 GB，等到 4 GB 以上" });
  });
  it("都過放行；取樣時間照傳", async () => {
    const sampleCpu = vi.fn(async () => 45);
    const g = createLoadGate({ sampleCpu, freeMem: () => 12.34 * GB, cpuMax: 70, memMinGb: 4, sampleMs: 3000 });
    expect(await g.check()).toEqual({ ok: true, cpuPct: 45, freeGb: 12.3 });
    expect(sampleCpu).toHaveBeenCalledWith(3000);
  });
  it("門檻預設 70%／4 GB，環境變數可改", () => {
    vi.stubEnv("TEST_E2E_CPU_MAX", "");
    vi.stubEnv("TEST_E2E_MEM_MIN_GB", "");
    expect(createLoadGate()).toMatchObject({ cpuMax: 70, memMinGb: 4 });
    vi.stubEnv("TEST_E2E_CPU_MAX", "85");
    vi.stubEnv("TEST_E2E_MEM_MIN_GB", "2");
    expect(createLoadGate()).toMatchObject({ cpuMax: 85, memMinGb: 2 });
    vi.unstubAllEnvs();
  });
});

describe("createCpuMeter：不阻塞，回距離上一次的平均", () => {
  it("區間太短回 null、不重設起點；夠長算出使用率", () => {
    let s = { idle: 0, total: 0 };
    const m = createCpuMeter(() => s, 1000);
    s = { idle: 100, total: 500 };
    expect(m.pct()).toBeNull();
    s = { idle: 300, total: 1000 };
    expect(m.pct()).toBe(70); // (1000-300)/1000
    s = { idle: 1300, total: 3000 };
    expect(m.pct()).toBe(50);
  });
});

describe("decide：輪不輪得到（不含負載）", () => {
  const t = (seq: number, o: object = {}) => ({ seq, ...o });
  it("名額內、別人沒滿：可以", () => {
    expect(decide([t(1, { startedAt: 1 }), t(2)], 2, { slots: 3 })).toEqual({ ok: true, why: null, othersRunning: 1, contended: true });
  });
  it("排第一、沒人在跑：免量；同一刻排進來的第二台（前面那台還沒開始）要量", () => {
    expect(decide([t(1), t(2)], 1, { slots: 3 })).toEqual({ ok: true, why: null, othersRunning: 0, contended: false });
    expect(decide([t(1), t(2)], 2, { slots: 3 })).toEqual({ ok: true, why: null, othersRunning: 0, contended: true });
  });
  it("名額滿了（硬上限 1）：等", () => {
    expect(decide([t(1, { startedAt: 1 }), t(2)], 2, { slots: 1 })).toMatchObject({ ok: false, why: "slots" });
  });
  it("部署優先", () => {
    expect(decide([t(1)], 1, { slots: 3, deploying: true })).toMatchObject({ ok: false, why: "deploying" });
  });
  it("總機的在跑：旁邊最多再開 1 台（下限兩台），照工人的排隊順序", () => {
    expect(decide([t(1, { startedAt: 1, exclusive: true }), t(2)], 2, { slots: 3 })).toEqual({ ok: true, why: null, othersRunning: 1, contended: true });
    expect(decide([t(1, { startedAt: 1, exclusive: true }), t(2, { startedAt: 1 }), t(3)], 3, { slots: 3 })).toMatchObject({ ok: false, why: "exclusive-running" });
    expect(decide([t(1, { startedAt: 1, exclusive: true }), t(2), t(3)], 3, { slots: 3 })).toMatchObject({ ok: false, why: "exclusive-running" });
  });
  it("總機的在排：排在它後面的先不開始（讓在跑的降下來）；排在它前面的照常跑", () => {
    const list = [t(1, { startedAt: 1 }), t(2), t(3, { exclusive: true }), t(4)];
    expect(decide(list, 2, { slots: 3 })).toMatchObject({ ok: true });
    expect(decide(list, 4, { slots: 3 })).toMatchObject({ ok: false, why: "exclusive-ahead" });
  });
  it("總機的自己：在跑的剩 1 台以下就開始（不用等全部跑完）；2 台以上在跑就等", () => {
    expect(decide([t(1, { startedAt: 1 }), t(2, { exclusive: true })], 2, { slots: 3 })).toEqual({ ok: true, why: null, othersRunning: 1, contended: true });
    expect(decide([t(1), t(2, { exclusive: true })], 2, { slots: 3 })).toEqual({ ok: true, why: null, othersRunning: 0, contended: false });
    expect(decide([t(1, { startedAt: 1 }), t(2, { startedAt: 1 }), t(3, { exclusive: true })], 3, { slots: 3 })).toMatchObject({ ok: false, why: "exclusive-wait" });
    expect(decide([t(2, { exclusive: true }), t(3)], 2, { slots: 3 })).toEqual({ ok: true, why: null, othersRunning: 0, contended: false });
  });
});

describe("acquire：負載檢查與獨佔（真的號碼牌資料夾）", () => {
  it("高負載擋下：等的原因寫在牌子上；負載降下來就開始", async () => {
    let busy = true;
    const gate = vi.fn(async () => (busy ? { ok: false, cpuPct: 82, freeGb: 12, reason: "CPU 82%，等降到 70% 以下" } : { ok: true, cpuPct: 40, freeGb: 12 }));
    const q = createQueue({ dir, slots: { e2e: 3 }, gate });
    plant(1, { port: 3201, startedAt: Date.now() }); // 別人在跑
    let started = false;
    const p = q.acquire("e2e", { port: 3202 }, fast).then((s) => ((started = true), s));
    await sleep(80);
    expect(started).toBe(false);
    expect(q.status("e2e").waiting).toMatchObject([{ port: 3202, wait: "CPU 82%，等降到 70% 以下" }]);
    busy = false;
    const s = await p;
    expect(started).toBe(true);
    // 開始後牌子上不留等待原因
    expect(q.status("e2e").running.find((x) => x.port === 3202)).not.toHaveProperty("wait");
    s.release();
  });

  it("同一刻兩台排隊：第一台免量先開始，第二台要等負載檢查過", async () => {
    let busy = true;
    const gate = vi.fn(async () => (busy ? { ok: false, cpuPct: 95, freeGb: 12, reason: "CPU 95%，等降到 70% 以下" } : { ok: true, cpuPct: 40, freeGb: 12 }));
    const q = createQueue({ dir, slots: { e2e: 3 }, gate });
    const [a, b] = [q.acquire("e2e", { port: 3201 }, fast), q.acquire("e2e", { port: 3202 }, fast)];
    const sa = await a;
    await sleep(60);
    expect(q.status("e2e").waiting).toMatchObject([{ port: 3202, wait: "CPU 95%，等降到 70% 以下" }]);
    busy = false;
    (await b).release();
    sa.release();
  });

  it("沒有人在跑：負載再高也放行，而且根本不量（不會餓死）", async () => {
    const gate = vi.fn(async () => ({ ok: false, cpuPct: 99, freeGb: 1, reason: "x" }));
    const q = createQueue({ dir, slots: { e2e: 3 }, gate });
    const s = await q.acquire("e2e", {}, { ...fast, timeoutMs: 300 });
    expect(gate).not.toHaveBeenCalled();
    s.release();
  });

  it("硬上限：名額 2、兩台在跑，第三台不量負載直接等", async () => {
    const gate = vi.fn(async () => ({ ok: true, cpuPct: 1, freeGb: 30 }));
    const q = createQueue({ dir, slots: { e2e: 2 }, gate });
    plant(1, { startedAt: Date.now() });
    plant(2, { startedAt: Date.now() });
    await expect(q.acquire("e2e", {}, { ...fast, timeoutMs: 150 })).rejects.toThrow(/超過 0 分鐘，放棄/);
    expect(gate).not.toHaveBeenCalled();
  });

  it("合併模式優先＋下限兩台：2 台在跑時等、剩 1 台就開始；它在跑時旁邊再開 1 台，第 2 台工人等", async () => {
    const q = createQueue({ dir, slots: { e2e: 3 }, gate: async () => ({ ok: true, cpuPct: 1, freeGb: 30 }) });
    const w1 = plant(1, { port: 3201, startedAt: Date.now() });
    const w2 = plant(2, { port: 3202, startedAt: Date.now() });
    let exStarted = false;
    const ex = q.acquire("e2e", { port: 3299, exclusive: true }, fast).then((s) => ((exStarted = true), s));
    await sleep(60);
    expect(exStarted).toBe(false);
    expect(q.status("e2e").waiting).toMatchObject([{ port: 3299, exclusive: true, wait: "總機的完整 E2E 優先：等在跑的剩 1 台就開始" }]);
    // 總機的在排：後來的工人不插隊
    let w3Started = false;
    const w3 = q.acquire("e2e", { port: 3203 }, fast).then((s) => ((w3Started = true), s));
    await sleep(60);
    expect(w3Started).toBe(false);
    fs.rmSync(w2); // 剩 1 台在跑 → 總機的開始（不用等全部跑完）
    const exSlot = await ex;
    await sleep(60);
    expect(w3Started).toBe(false); // 總機的＋w1＝2 台，w3 等
    expect(q.status("e2e").waiting).toMatchObject([{ port: 3203, wait: "總機的完整 E2E 在跑，旁邊只再開 1 台：等那台空出來" }]);
    fs.rmSync(w1); // w1 跑完 → w3 陪總機的跑
    const w3Slot = await w3;
    expect(w3Started).toBe(true);
    w3Slot.release();
    exSlot.release();
  });
});

describe("describeWait：終端機的那句", () => {
  it("依 CPU 的名額、現在的負載、等的原因", () => {
    const line = describeWait({
      kind: "e2e",
      slots: 3,
      basis: "依 CPU：20 執行緒",
      current: { cpuPct: 82, freeGb: 12.3 },
      waitedMs: 90_000,
      deploying: false,
      running: [{ port: 3201 }, { port: 3202 }],
      ahead: 0,
      etaMs: 30_000,
      why: "load",
      reason: "CPU 82%，等降到 70% 以下",
    });
    expect(line).toBe(
      "排隊等 E2E（同時最多 3 台（依 CPU：20 執行緒），現在 CPU 82%、可用記憶體 12.3 GB，已等 2 分鐘）：CPU 82%，等降到 70% 以下；前面還有 0 個，在跑的 :3201、:3202，大約再等 不到 1 分鐘",
    );
  });
  it("CPU 還量不到（剛開始排）：只印記憶體", () => {
    const line = describeWait({ kind: "e2e", slots: 3, basis: "依 CPU：20 執行緒", current: { cpuPct: null, freeGb: 15.3 }, waitedMs: 0, running: [], ahead: 2, etaMs: 0, why: "slots", reason: "名額滿了" });
    expect(line).toMatch(/^排隊等 E2E（同時最多 3 台（依 CPU：20 執行緒），現在可用記憶體 15.3 GB，已等 不到 1 分鐘）：前面還有 2 個/);
  });
  it("build（固定名額）照舊", () => {
    expect(describeWait({ kind: "build", slots: 1, basis: null, waitedMs: 0, running: [{ port: 3201 }], ahead: 1, etaMs: 120_000, why: "slots", reason: "名額滿了" })).toBe(
      "排隊等 build（同時 1 台，已等 不到 1 分鐘）：前面還有 1 個，在跑的 :3201，大約再等 2 分鐘",
    );
  });
});
