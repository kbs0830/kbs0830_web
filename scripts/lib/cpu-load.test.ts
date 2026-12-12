import { describe, expect, it } from "vitest";
import { commitPctOf, pickWorkers, sampleCpuPct, settleWorkers } from "./cpu-load.js";

describe("cpu-load", () => {
  it("不忙維持原本的 worker 數", () => {
    expect(pickWorkers(40, 3)).toBe(3);
    expect(pickWorkers(70, 3)).toBe(3);
  });
  it("忙（>70%）降成 2、很忙（>85%）降成 1", () => {
    expect(pickWorkers(71, 3)).toBe(2);
    expect(pickWorkers(85, 3)).toBe(2);
    expect(pickWorkers(86, 3)).toBe(1);
    expect(pickWorkers(100, 3)).toBe(1);
  });
  it("只會降不會升", () => {
    expect(pickWorkers(75, 1)).toBe(1);
    expect(pickWorkers(75, 2)).toBe(2);
  });
  it("sampleCpuPct 回 0～100", async () => {
    const p = await sampleCpuPct(100);
    expect(p).toBeGreaterThanOrEqual(0);
    expect(p).toBeLessThanOrEqual(100);
  });
});

describe("settleWorkers：不被暫時的 CPU 尖峰拖低整輪（12/08 實例：73% → 8 降成 2）", () => {
  const seq = (...xs: number[]) => {
    let i = 0;
    return async () => xs[Math.min(i++, xs.length - 1)];
  };
  const noWait = async () => {};
  const none = { builds: [] as string[], e2es: [] as string[] };

  it("不忙：直接用 base、不等", async () => {
    const r = await settleWorkers({ base: 8, others: () => none, sample: seq(30), wait: noWait });
    expect(r).toMatchObject({ workers: 8, waitedMs: 0, reason: null });
  });

  it("開跑瞬間 73%、等一輪就掉到 5%：維持 8（改前會降成 2）", async () => {
    const r = await settleWorkers({ base: 8, others: () => ({ builds: [":3201"], e2es: [] }), sample: seq(73, 5), wait: noWait });
    expect(r.workers).toBe(8);
    expect(r.reason).toBeNull();
    expect(r.waitedMs).toBeGreaterThan(0);
  });

  it("旁邊 build 一直在跑、CPU 73～80%：等滿 60 秒後仍維持 base，原因寫是 build 造成", async () => {
    const r = await settleWorkers({ base: 8, others: () => ({ builds: [":3201"], e2es: [] }), sample: seq(73, 78, 80), wait: noWait, waitMs: 12_000 });
    expect(r.workers).toBe(8);
    expect(r.reason).toContain("build");
    expect(r.reason).toContain(":3201");
  });

  it("有 build、但 CPU 到 90%（>85）：還是降成 2；到 97% 降成 1", async () => {
    const o = () => ({ builds: [":3201"], e2es: [] });
    expect((await settleWorkers({ base: 8, others: o, sample: seq(90), wait: noWait, waitMs: 0 })).workers).toBe(2);
    expect((await settleWorkers({ base: 8, others: o, sample: seq(97), wait: noWait, waitMs: 0 })).workers).toBe(1);
  });

  it("已有 2 台其他 E2E 在跑：不等、立刻降，原因列出是誰", async () => {
    let waits = 0;
    const r = await settleWorkers({
      base: 8,
      others: () => ({ builds: [], e2es: [":3202", ":3203"] }),
      sample: seq(75),
      wait: async () => {
        waits++;
      },
    });
    expect(r.workers).toBe(2);
    expect(waits).toBe(0);
    expect(r.reason).toContain(":3202");
    expect(r.reason).toContain(":3203");
  });

  it("test-server 以外的東西吃滿 CPU（沒有 build、沒有其他 E2E）：等完照舊降", async () => {
    const r = await settleWorkers({ base: 8, others: () => none, sample: seq(75, 76, 77), wait: noWait, waitMs: 12_000 });
    expect(r.workers).toBe(2);
    expect(r.reason).toContain("不是 test-server");
    const hot = await settleWorkers({ base: 8, others: () => none, sample: seq(95), wait: noWait, waitMs: 0 });
    expect(hot.workers).toBe(1);
  });

  it("只有 1 台其他 E2E 在跑：還是先等一等（等掉下來就維持 base）", async () => {
    const r = await settleWorkers({ base: 5, others: () => ({ builds: [], e2es: [":3202"] }), sample: seq(72, 40), wait: noWait });
    expect(r.workers).toBe(5);
  });

  it("waitMs=0：不等，直接依門檻（TEST_CPU_SETTLE_MS=0 回到舊行為，但 build 造成的仍放寬）", async () => {
    const r = await settleWorkers({ base: 8, others: () => none, sample: seq(73), wait: noWait, waitMs: 0 });
    expect(r.workers).toBe(2);
  });
  it("commitPctOf：已用比例，不合理的值回 null", () => {
    expect(commitPctOf(100, 25)).toBe(75);
    expect(commitPctOf(50_000_000, 7_500_000)).toBe(85);
    expect(commitPctOf(0, 0)).toBeNull();
    expect(commitPctOf(100, 200)).toBeNull();
    expect(commitPctOf(NaN, 1)).toBeNull();
  });
});
