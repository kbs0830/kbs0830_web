import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildSample, countTestServers, cpuMap, cpuPct, cpuTimes, nextState, parseNvidiaSmi, parseSampler, problems, pruneLogs, rankPrograms, sustained,
} from "./host-health.js";
import { LIMITS } from "./host-limits.js";

// 2026-12-02 01:00 左右在桌機上實際讀到的取樣器輸出（行程只留幾行）
const SAMPLER = [
  "M\t59813367808\t71749853184\t34088280064\t8421642240",
  "D\tG:\t0\t1",
  "D\tD:\t0\t2",
  "D\tC:\t4\t0",
  "P\t0\tIdle\t2626375000000\t8192",
  "P\t4\tSystem\t85581718750\t12288",
  "P\t100\tnode.exe\t50000000\t104857600",
  "P\t101\tnode.exe\t30000000\t52428800",
  "P\t200\tllama-server.exe\t900000000\t1073741824",
  "H\tCT1000MX500SSD1\tSSD\tHealthy\t1",
  "H\tST1000LM048-2E7172\tHDD\tHealthy\t2",
  "S\t3531",
  "",
].join("\r\n");

describe("parseSampler", () => {
  it("記憶體、磁碟忙碌、行程、磁碟健康、取樣器自己的 CPU", () => {
    const s = parseSampler(SAMPLER);
    expect(s.mem).toEqual({ commitTotal: 59813367808, commitLimit: 71749853184, physTotal: 34088280064, physAvail: 8421642240 });
    expect(s.disks).toEqual({ "G:": { busy: 0, num: 1 }, "D:": { busy: 0, num: 2 }, "C:": { busy: 4, num: 0 } });
    expect(s.procs).toHaveLength(5);
    expect(s.procs[2]).toEqual({ pid: 100, name: "node.exe", cpu: 50000000, mem: 104857600 });
    expect(s.diskHealth).toEqual([
      { model: "CT1000MX500SSD1", media: "SSD", status: "Healthy", num: 1 },
      { model: "ST1000LM048-2E7172", media: "HDD", status: "Healthy", num: 2 },
    ]);
    expect(s.selfCpuMs).toBe(3531);
  });
  it("沒有 H 行＝這次沒讀磁碟健康（null，不是空陣列）；亂碼行略過", () => {
    const s = parseSampler("M\t1\t2\t3\t4\ngarbage\nD\tbad\t1\nS\t10\n");
    expect(s.diskHealth).toBeNull();
    expect(s.disks).toEqual({});
  });
});

describe("parseNvidiaSmi", () => {
  it("實際輸出", () => {
    expect(parseNvidiaSmi("7, 6648, 8192, 40.62, 55.05, 53, NVIDIA GeForce RTX 3070\r\n")).toEqual({
      util: 7, vramUsedMB: 6648, vramTotalMB: 8192, tempC: 40.62, powerW: 55.1, fanPct: 53, name: "NVIDIA GeForce RTX 3070",
    });
  });
  it("[N/A] 變 null；空輸出回 null", () => {
    expect(parseNvidiaSmi("7, 6648, 8192, 40, [N/A], [N/A], X")!.powerW).toBeNull();
    expect(parseNvidiaSmi("")).toBeNull();
  });
});

describe("cpuPct", () => {
  it("兩次 os.cpus() 相減", () => {
    const a = cpuTimes([{ times: { user: 100, nice: 0, sys: 0, idle: 900, irq: 0 } }, { times: { user: 0, nice: 0, sys: 0, idle: 1000, irq: 0 } }] as never);
    const b = cpuTimes([{ times: { user: 1100, nice: 0, sys: 0, idle: 900, irq: 0 } }, { times: { user: 500, nice: 0, sys: 0, idle: 1500, irq: 0 } }] as never);
    expect(cpuPct(a, b)).toBe(75);
    expect(cpuPct(null, b)).toBeNull();
    expect(cpuPct(b, b)).toBeNull();
  });
});

describe("rankPrograms", () => {
  const procs = parseSampler(SAMPLER).procs;
  it("同名合併、Idle 不算；第一次沒有上一筆就不排 CPU", () => {
    const r = rankPrograms(procs, null, 60_000, 20);
    expect(r.cpu).toEqual([]);
    expect(r.mem[0]).toEqual({ name: "llama-server.exe", count: 1, cpuPct: null, memMB: 1024 });
    expect(r.mem[1]).toMatchObject({ name: "node.exe", count: 2, memMB: 150 });
    expect(r.mem.find((x: { name: string }) => x.name === "Idle")).toBeUndefined();
  });
  it("CPU% 是整台電腦的百分比；這段時間才開的行程整個算進去", () => {
    const prev = cpuMap(procs);
    // 60 秒、20 核：node 兩個各多用 6 秒 → 12 秒 / (60 × 20) = 1%；新開的 pid 102 累計 3 秒全算 → 0.25%
    const next = procs.map((p: { pid: number; name: string; cpu: number; mem: number }) => (p.pid === 100 || p.pid === 101 ? { ...p, cpu: p.cpu + 60_000_000 } : p));
    next.push({ pid: 102, name: "node.exe", cpu: 30_000_000, mem: 0 });
    const r = rankPrograms(next, prev, 60_000, 20);
    expect(r.cpu).toEqual([{ name: "node.exe", count: 3, cpuPct: 1.3, memMB: 150 }]);
  });
  it("pid 被重複使用（名稱不同）不會算出負數", () => {
    const prev = new Map([["100:chrome.exe", 999_999_999]]);
    const r = rankPrograms([{ pid: 100, name: "node.exe", cpu: 6_000_000, mem: 0 }], prev, 60_000, 1);
    expect(r.cpu[0].cpuPct).toBe(1);
  });
});

describe("countTestServers", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "host-test-"));
  afterEach(() => {});
  it("只算 pid 還活著的", () => {
    for (const [port, pid] of [[3201, 11], [3202, 22], [3203, 33]]) {
      fs.mkdirSync(path.join(dir, String(port)), { recursive: true });
      fs.writeFileSync(path.join(dir, String(port), "state.json"), JSON.stringify({ port, pid }));
    }
    fs.mkdirSync(path.join(dir, "3204"));
    expect(countTestServers([dir, path.join(dir, "nope")], new Set([11, 33]))).toBe(2);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

// ── 告警 ──
const T0 = Date.UTC(2026, 11, 2, 0, 0, 0);
const mkSample = (t: number, o: Partial<{ cpu: number; ram: number; com: number; gt: number; cFree: number }> = {}) =>
  buildSample({
    t,
    cpu: o.cpu ?? 30,
    totalMem: 100 * 1024 ** 3,
    freeMem: (100 - (o.ram ?? 50)) * 1024 ** 3,
    sampler: { mem: { commitTotal: (o.com ?? 50) * 1024 ** 3, commitLimit: 100 * 1024 ** 3, physTotal: 0, physAvail: 0 }, disks: {}, procs: [], diskHealth: null, selfCpuMs: null },
    gpu: { util: 10, vramUsedMB: 1000, vramTotalMB: 8192, tempC: o.gt ?? 50, powerW: 50, fanPct: 40, name: "x" },
    space: { "C:": { sizeGB: 464.6, freeGB: o.cFree ?? 120 } },
    testServers: 0,
    top: { cpu: [], mem: [] },
  });
/** 從 T0 起每分鐘一筆，跑 minutes 分鐘，回最後的狀態 */
function run(minutes: number, o: Parameters<typeof mkSample>[1], start: ReturnType<typeof nextState> | null = null, ctx = {}, t0 = T0) {
  let st = start;
  for (let i = 0; i < minutes; i++) st = nextState(st, mkSample(t0 + i * 60_000, o), {}, ctx);
  return st!;
}
const act = (st: ReturnType<typeof nextState>, key: string) => st.problems.find((p: { key: string }) => p.key === key)!.active;

describe("problems", () => {
  it("RAM 92% 要持續 10 分鐘才寄；降到 88% 以下才恢復（遲滯）", () => {
    expect(act(run(10, { ram: 95 }), "host-ram")).toBe(false); // 10 筆＝只涵蓋 9 分鐘
    const hot = run(12, { ram: 95 });
    expect(act(hot, "host-ram")).toBe(true);
    const t = T0 + 12 * 60_000;
    expect(act(run(1, { ram: 90 }, hot, {}, t), "host-ram")).toBe(true); // 90% 還在遲滯區
    expect(act(run(1, { ram: 87 }, hot, {}, t), "host-ram")).toBe(false);
  });
  it("中間掉一筆 95% 以下就不算持續", () => {
    let st = run(6, { ram: 95 });
    st = run(1, { ram: 80 }, st, {}, T0 + 6 * 60_000);
    st = run(6, { ram: 95 }, st, {}, T0 + 7 * 60_000);
    expect(act(st, "host-ram")).toBe(false);
  });
  it("取樣中斷超過 3 分鐘（前門重啟）不算持續", () => {
    let st = run(5, { ram: 95 });
    st = run(7, { ram: 95 }, st, {}, T0 + 9 * 60_000);
    expect(act(st, "host-ram")).toBe(false);
  });
  it("認可記憶體 90% 持續 10 分鐘", () => {
    expect(act(run(12, { com: 91 }), "host-commit")).toBe(true);
    expect(act(run(12, { com: 89 }), "host-commit")).toBe(false);
  });
  it(`C: 剩不到 ${LIMITS.cFreeGB} GB 馬上寄、回到 ${LIMITS.cFreeRecoverGB} GB 才恢復`, () => {
    const low = run(1, { cFree: 29 });
    expect(act(low, "host-disk-c")).toBe(true);
    expect(act(run(1, { cFree: 33 }, low, {}, T0 + 60_000), "host-disk-c")).toBe(true);
    expect(act(run(1, { cFree: 36 }, low, {}, T0 + 60_000), "host-disk-c")).toBe(false);
  });
  it("GPU > 83°C 持續 5 分鐘；剛好 83 不算", () => {
    expect(act(run(7, { gt: 84 }), "host-gpu-hot")).toBe(true);
    expect(act(run(7, { gt: 83 }), "host-gpu-hot")).toBe(false);
    expect(act(run(3, { gt: 90 }), "host-gpu-hot")).toBe(false);
  });
  it("CPU 滿載 30 分鐘＋正在部署才寄；沒在部署不寄", () => {
    expect(act(run(32, { cpu: 100 }, null, { deploying: true }), "host-cpu-deploy")).toBe(true);
    expect(act(run(32, { cpu: 100 }, null, { deploying: false }), "host-cpu-deploy")).toBe(false);
    expect(act(run(20, { cpu: 100 }, null, { deploying: true }), "host-cpu-deploy")).toBe(false);
  });
  it("讀不到數字（null）維持上一輪，不當成恢復", () => {
    const hot = run(12, { ram: 95 });
    const state = { ...hot, checkedAt: hot.checkedAt + 60_000, current: { ...hot.current, ram: null } };
    const out = problems(state, { "host-ram": true });
    expect(out.find((p: { key: string }) => p.key === "host-ram")!.active).toBe(true);
  });
  it("磁碟健康不是 Healthy 就寄；這輪沒讀就沿用上一次的結果", () => {
    const sick = nextState(null, mkSample(T0), { diskHealth: [{ model: "ST1000LM048", media: "HDD", status: "Warning", num: 2 }] });
    expect(act(sick, "host-disk-health")).toBe(true);
    const later = nextState(sick, mkSample(T0 + 60_000), {});
    expect(later.diskHealth![0].status).toBe("Warning");
    expect(act(later, "host-disk-health")).toBe(true);
  });
});

describe("nextState", () => {
  it("歷史只留 24 小時；24 小時最大值、C: 最少剩多少", () => {
    let st = nextState(null, mkSample(T0, { cpu: 99, cFree: 50 }), {});
    st = nextState(st, mkSample(T0 + 3600_000, { cpu: 40, cFree: 60 }), {});
    expect(st.max24h.cpu).toBe(99);
    expect(st.max24h.cFreeMinGB).toBe(50);
    st = nextState(st, mkSample(T0 + 24.5 * 3600_000, { cpu: 10 }), {});
    expect(st.history.map((p: { t: number }) => p.t)).toEqual([T0 + 3600_000, T0 + 24.5 * 3600_000]);
    expect(st.max24h.cpu).toBe(40);
  });
});

describe("sustained", () => {
  it("沒有資料不算", () => expect(sustained([], T0, 10, () => true)).toBe(false));
});

describe("pruneLogs", () => {
  it("保留 90 天（檔名是台灣日期）", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "host-logs-"));
    for (const f of ["2026-09-02.jsonl", "2026-09-03.jsonl", "2026-12-01.jsonl", "notes.txt"]) fs.writeFileSync(path.join(dir, f), "");
    // 台灣 2026-12-02 → 最舊留 2026-09-03
    const removed = pruneLogs(dir, Date.UTC(2026, 11, 2, 4, 0, 0));
    expect(removed).toEqual(["2026-09-02.jsonl"]);
    expect(fs.readdirSync(dir).toSorted()).toEqual(["2026-09-03.jsonl", "2026-12-01.jsonl", "notes.txt"]);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
