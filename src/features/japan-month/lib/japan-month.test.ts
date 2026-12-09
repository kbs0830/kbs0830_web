import { describe, expect, it } from "vitest";
import { MONTHS, monthPath, monthSummary, parseMonth } from "@/features/japan-month/lib/japan-month";
import { JP_WEATHER_CITIES } from "@/shared/registry/weather-cities";

// 「日本 X 月去哪裡」月份總覽（2026-12-07）：12 個月都要有結論句、連結都存在、數字跟月資料一致
describe("japan-month", () => {
  it("12 個月都有結論句、標題、9 城、2 題問答", () => {
    for (const m of MONTHS) {
      const s = monthSummary(m)!;
      expect(s.headline, String(m)).toMatch(new RegExp(`^${m} 月去日本：.+。$`));
      expect(s.headline.length, String(m)).toBeLessThan(110);
      expect(s.title).toContain(`${m} 月 日本 去哪裡、穿什麼`);
      expect(s.cities).toHaveLength(9);
      expect(s.faq).toHaveLength(2);
      expect(s.description.startsWith(s.headline)).toBe(true);
      for (const c of s.cities) {
        expect(c.low).toBeLessThan(c.high);
        expect(c.tier).toBeTruthy();
      }
    }
  });

  it("每個城市的月頁連結都是存在的路由；直飛資料來自表定", () => {
    const slugs = new Set(JP_WEATHER_CITIES.map((c) => c.slug));
    for (const m of MONTHS) {
      for (const c of monthSummary(m)!.cities) {
        expect(c.href).toBe(`/tools/${c.slug}/${m}`);
        expect(slugs.has(c.slug)).toBe(true);
        if (c.direct.from) {
          expect(c.direct.weekly).toBeGreaterThan(0);
          expect(c.direct.slug).toMatch(/^(khh|tpe|tsa|rmq|tnn)-[a-z]{3}$/);
        }
      }
    }
  });

  it("特定月份：1 月有年始店休與雪、2 月有雪祭、3 月有櫻花、7 月有祇園祭、12 月有年末年始", () => {
    expect(monthSummary(1)!.headline).toMatch(/札幌.*雪祭 2\/4 起.*1\/1～1\/3 很多店休/);
    expect(monthSummary(2)!.features.some((f) => f.kind === "snow-festival")).toBe(true);
    expect(monthSummary(3)!.features.some((f) => f.kind === "sakura")).toBe(true);
    expect(monthSummary(7)!.features.some((f) => f.text.includes("祇園祭"))).toBe(true);
    expect(monthSummary(12)!.closure).toBeTruthy();
    expect(monthSummary(5)!.longWeekends.length).toBeGreaterThan(0); // 黃金週
  });

  it("網址月份只收 1～12", () => {
    expect(parseMonth("1")).toBe(1);
    expect(parseMonth("12")).toBe(12);
    for (const s of ["0", "13", "01", "a", "", "1.5"]) expect(parseMonth(s)).toBeNull();
    expect(monthSummary(13)).toBeNull();
    expect(monthPath(3)).toBe("/tools/japan-month/3");
  });
});
