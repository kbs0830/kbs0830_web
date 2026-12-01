import { describe, expect, it } from "vitest";
import { pickWorkers, sampleCpuPct } from "./cpu-load.js";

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
