import { describe, expect, it } from "vitest";
import { matchPage, sumRange, topQueries, verdict, windows, zScore } from "./ctr-review.js";

const row = (page: string, clicks: number, impressions: number, position: number) => ({ keys: [page], clicks, impressions, ctr: clicks / impressions, position });

describe("ctr-review", () => {
  it("路徑比對：完全相同或結尾 * 前綴；完整網址去掉網域", () => {
    expect(matchPage("/tools/tra", "/tools/tra")).toBe(true);
    expect(matchPage("/tools/tra/x", "/tools/tra")).toBe(false);
    expect(matchPage("/tools/japan-month/3", "/tools/japan-month*")).toBe(true);
    expect(matchPage("https://kbs0830.com/airports", "/airports")).toBe(true);
  });

  it("前後各 n 天、改的那天不算、後段被資料最後一天截短", () => {
    expect(windows("2026-12-09", 14, "2026-12-30")).toEqual({
      before: { from: "2026-11-25", to: "2026-12-08" },
      after: { from: "2026-12-10", to: "2026-12-23" },
    });
    expect(windows("2026-12-09", 14, "2026-12-15").after.to).toBe("2026-12-15");
  });

  it("加總＋排名用曝光加權", () => {
    const days = [
      { date: "2026-12-01", page: [row("/a", 1, 100, 10), row("/b", 5, 5, 1)] },
      { date: "2026-12-02", page: [row("/a", 3, 300, 2)] },
      { date: "2026-12-05", page: [row("/a", 99, 99, 1)] },
    ];
    const s = sumRange(days, ["/a"], { from: "2026-12-01", to: "2026-12-02" });
    expect(s).toMatchObject({ clicks: 4, impressions: 400, days: 2 });
    expect(s.ctr).toBeCloseTo(0.01);
    expect(s.position).toBeCloseTo((10 * 100 + 2 * 300) / 400);
  });

  it("結論：小樣本不下結論、差一點點看不出差別、差很多才算", () => {
    const st = (clicks: number, impressions: number) => ({ clicks, impressions, ctr: clicks / impressions, position: 5, days: 14 });
    expect(verdict(st(1, 50), st(5, 500))).toMatch(/樣本太小/);
    expect(verdict(st(10, 1000), st(12, 1000))).toMatch(/看不出差別/);
    expect(verdict(st(10, 2000), st(60, 2000))).toMatch(/上升/);
    expect(zScore(st(60, 2000), st(10, 2000))).toBeLessThan(-1.96);
  });

  it("搜尋字照曝光排", () => {
    const days = [{ date: "2026-12-01", pageQuery: [{ keys: ["/a", "q1"], clicks: 1, impressions: 5, ctr: 0, position: 1 }, { keys: ["/a", "q2"], clicks: 0, impressions: 50, ctr: 0, position: 1 }, { keys: ["/b", "q3"], clicks: 9, impressions: 99, ctr: 0, position: 1 }] }];
    expect(topQueries(days, ["/a"], { from: "2026-12-01", to: "2026-12-01" }, 5).map((q) => q.query)).toEqual(["q2", "q1"]);
  });
});
