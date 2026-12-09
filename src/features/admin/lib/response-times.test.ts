import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deploySeries, responseSeries } from "@/features/admin/lib/response-times";

const BUCKETS = 12; // 長度只要夠 percentile 讀，值不重要
const cell = (n: number) => ({ n, sum: n * 100, max: 300, h: [n, ...new Array<number>(BUCKETS).fill(0)] });

describe("responseSeries", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("同一天的小時併成一點，不到 20 筆的日子不畫", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rt-"));
    const file = path.join(dir, "response-times.json");
    const today = new Date().toLocaleDateString("sv", { timeZone: "Asia/Taipei" });
    fs.writeFileSync(
      file,
      JSON.stringify({
        hours: {
          [`${today}T01`]: { page: cell(15), api: cell(0) },
          [`${today}T02`]: { page: cell(15), api: cell(0) },
          ["2020-01-01T01"]: { page: cell(50), api: cell(0) }, // 超過 30 天前
        },
      }),
    );
    vi.stubEnv("RESPONSE_TIMES_FILE", file);
    const s = responseSeries(30);
    expect(s.samples).toBe(30);
    expect(s.p50).toHaveLength(1);
    expect(s.p95).toHaveLength(1);
  });
});

describe("deploySeries", () => {
  it("只算成功、有秒數的部署，每天取中位數，日期由舊到新", () => {
    const now = Date.now();
    const iso = (daysAgo: number) => new Date(now - daysAgo * 86400_000).toISOString();
    const out = deploySeries([
      { start: iso(0), seconds: 300, result: "ok" },
      { start: iso(0), seconds: 100, result: "ok" },
      { start: iso(0), seconds: 200, result: "ok" },
      { start: iso(0), seconds: 9999, result: "failed" },
      { start: iso(2), seconds: 60, result: "ok" },
      { start: iso(2), result: "ok" },
    ]);
    expect(out.map(([, s]) => s)).toEqual([60, 200]);
    expect(out[0][0]).toBeLessThan(out[1][0]);
  });
});
