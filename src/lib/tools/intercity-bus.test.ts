import { describe, expect, it } from "vitest";
import { BUS_PAIRS, CITIES, HUB_FAQ, PAIR_SLUGS, dirStat, durText, hhmm, pairBySlug, pairFaq, pickSummaries } from "./intercity-bus";

describe("西部國道客運資料", () => {
  it("台北⇄台中有班次、時間合理、首末班有值", () => {
    const d = dirStat("TPE", "TXG")!;
    expect(d.wd).toBeGreaterThan(50);
    expect(d.med).toBeGreaterThan(100);
    expect(d.med).toBeLessThan(200);
    expect(d.min).toBeLessThanOrEqual(d.med);
    expect(d.max).toBeGreaterThanOrEqual(d.med);
    expect(d.ops.length).toBeGreaterThanOrEqual(2);
    expect(d.hourWd.reduce((a, b) => a + b, 0)).toBe(d.wd);
  });
  it("台北到高雄比台北到台中久", () => {
    expect(dirStat("TPE", "KHH")!.med).toBeGreaterThan(dirStat("TPE", "TXG")!.med);
  });
  it("城市對頁面：slug 唯一、由北到南、沒有重複", () => {
    expect(new Set(PAIR_SLUGS).size).toBe(PAIR_SLUGS.length);
    expect(pairBySlug("taipei-taichung")).toBeDefined();
    expect(pairBySlug("taichung-taipei")).toBeUndefined();
    for (const p of BUS_PAIRS) expect(CITIES.indexOf(p.a)).toBeLessThan(CITIES.indexOf(p.b));
  });
  it("選擇器資料：每筆都有平日班次與業者", () => {
    for (const [k, r] of Object.entries(pickSummaries())) {
      expect(k).toMatch(/^[A-Z]{3}>[A-Z]{3}$/);
      expect(r.wd).toBeGreaterThan(0);
      expect(r.ops.length).toBeGreaterThan(0);
    }
  });
  it("常見問答：中英文都有、數字取自資料", () => {
    for (const f of [...HUB_FAQ, ...pairFaq(pairBySlug("taipei-taichung")!)]) {
      expect(f.q && f.a && f.qEn && f.aEn).toBeTruthy();
    }
    expect(HUB_FAQ[0].a).toContain(String(dirStat("TPE", "TXG")!.wd));
  });
  it("時間格式", () => {
    expect(hhmm(65)).toBe("01:05");
    expect(durText(139, false)).toBe("2 小時 19 分");
    expect(durText(139, true)).toBe("2 h 19 min");
    expect(durText(60, false)).toBe("1 小時");
  });
});
