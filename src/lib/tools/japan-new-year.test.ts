import { describe, expect, it } from "vitest";
import { NY_DAYS, NY_GROUPS, NY_SRC } from "@/lib/tools/japan-new-year";

const KANJI = /[぀-鿿]/;

describe("日本年末年始頁資料", () => {
  it("六天：12/29～1/3，星期對得上 2026-12-29 是週二", () => {
    expect(NY_DAYS.map((d) => d.md)).toEqual(["12/29", "12/30", "12/31", "1/1", "1/2", "1/3"]);
    expect(new Date(Date.UTC(2026, 11, 29)).getUTCDay()).toBe(2);
    expect(new Date(Date.UTC(2027, 0, 1)).getUTCDay()).toBe(5);
  });
  it("來源網址都是 https；英文欄位（含來源英文名）沒有漢字假名", () => {
    for (const s of Object.values(NY_SRC)) {
      expect(s.url).toMatch(/^https:\/\//);
      expect(s.labelEn, s.url).not.toMatch(KANJI);
    }
    for (const d of NY_DAYS) {
      expect(`${d.enWeek}${d.enTag ?? ""}`).not.toMatch(KANJI);
      for (const f of d.facts) expect(f.en, f.zh).not.toMatch(KANJI);
    }
    for (const g of NY_GROUPS) expect(`${g.en}${g.enBody}`).not.toMatch(KANJI);
  });
  it("標「官方／法令」的事實一定附來源；去年公告的也要附來源", () => {
    for (const d of NY_DAYS) for (const f of d.facts) if (f.kind !== "check") expect(f.src.length, f.zh).toBeGreaterThan(0);
  });
});
