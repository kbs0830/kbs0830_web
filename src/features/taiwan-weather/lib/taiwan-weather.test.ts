import { describe, expect, it } from "vitest";
import { MONTHS } from "@/features/japan-weather/lib/fukuoka-climate";
import { TW_CITIES, twBestMonths, twCityFaq, twExtremes, twMonthHref, twMonthInfo, twMonths } from "@/features/taiwan-weather/lib/taiwan-weather";
import { hasJapanese } from "@/shared/i18n/config";
import normals from "@/features/taiwan-weather/data/taiwan-normals.json";

describe("台北・台中・高雄的月平年值（氣象署 1991～2020）", () => {
  it("3 城 12 個月，最低 < 最高、雨量與降水日數 ≥ 0，且夏熱冬涼", () => {
    for (const c of TW_CITIES) {
      const ms = twMonths(c.id);
      expect(ms, c.id).toHaveLength(12);
      for (const m of ms) {
        expect(m.low).toBeLessThan(m.high);
        expect(m.precip).toBeGreaterThanOrEqual(0);
        expect(m.rainyDays).toBeGreaterThanOrEqual(0);
      }
      const ex = twExtremes(c.id);
      expect([12, 1, 2]).toContain(ex.cold);
      expect([6, 7, 8]).toContain(ex.hot);
    }
  });

  it("資料檔記了四張氣象署表格的網址與抓取日期", () => {
    expect(normals.fetchedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Object.values(normals.urls).every((u) => String(u).startsWith("https://"))).toBe(true);
  });

  it("每月資訊：中日文都有標題與說明；日文不寫「臺」、台北／台中的日文說明不提高雄", () => {
    for (const c of TW_CITIES) {
      for (const m of MONTHS) {
        const zh = twMonthInfo(c.id, m, "zh-Hant")!;
        const ja = twMonthInfo(c.id, m, "ja")!;
        expect(zh.title).toContain(`${m} 月`);
        expect(ja.title).toContain(`${m}月`);
        expect(ja.title + ja.description + ja.answer).not.toContain("臺");
        if (c.id !== "kaohsiung") expect(ja.title + ja.description + ja.answer).not.toContain("高雄");
      }
    }
    expect(twMonthInfo("taipei", 13, "ja")).toBeNull();
  });

  it("最舒服的月份不是空的（至少一個月）", () => {
    for (const c of TW_CITIES) expect(twBestMonths(c.id).length, c.id).toBeGreaterThan(0);
  });

  it("FAQ：每題都有日文欄位", () => {
    for (const c of TW_CITIES) {
      const faq = twCityFaq(c.id);
      expect(faq.length).toBeGreaterThanOrEqual(3);
      for (const f of faq) {
        expect(f.qJa && f.aJa, f.q).toBeTruthy();
        expect(f.qJa! + f.aJa!).not.toContain("臺");
      }
    }
  });

  it("網址：城市頁與 12 個月份頁都有日文版（HAS_JAPANESE），沒有英文版", () => {
    for (const c of TW_CITIES) {
      expect(hasJapanese(`/tools/${c.slug}`)).toBe(true);
      for (const m of MONTHS) expect(hasJapanese(twMonthHref(c.id, m))).toBe(true);
      expect(hasJapanese(`/tools/${c.slug}/13`)).toBe(false);
    }
  });
});
