import { describe, expect, it } from "vitest";
import { NY_DAYS, NY_GROUPS, NY_SRC, nySummary } from "@/features/japan-new-year/lib/japan-new-year";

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
  it("時間軸：每一業別剛好 6 格；格子的註記與英文說明沒有漢字", () => {
    for (const g of NY_GROUPS) {
      expect(g.grid, g.id).toHaveLength(NY_DAYS.length);
      expect(`${g.shortEn}${g.gridNoteEn ?? ""}${g.grid.map((c) => c.note ?? "").join("")}`).not.toMatch(KANJI);
      for (const d of NY_DAYS) expect(d.enMd).not.toMatch(KANJI);
    }
  });
  it("時間軸跟法令一致：官廳 6 天都休、銀行 12/29～30 開、12/31 起休，都是法令（official）", () => {
    const row = (id: string) => NY_GROUPS.find((g) => g.id === id)!.grid;
    expect(row("gov").map((c) => c.s)).toEqual(Array(6).fill("closed"));
    expect(row("bank").map((c) => c.s)).toEqual(["open", "open", "closed", "closed", "closed", "closed"]);
    for (const c of [...row("gov"), ...row("bank")]) expect(c.kind).toBe("official");
  });
  it("「開」「大多開」或「休」的格子只能來自法令／官方或去年公告（kind 不能是 check）", () => {
    for (const g of NY_GROUPS) for (const c of g.grid) if (c.s === "open" || c.s === "mostly" || c.s === "closed") expect(c.kind, g.id).not.toBe("check");
  });
  it("超商是「大多開」而且有官方來源；郵局窗口沒讀到官方公告，維持看公告；博多阪急 1/1 休", () => {
    const g = (id: string) => NY_GROUPS.find((x) => x.id === id)!;
    expect(g("cvs").grid.every((c) => c.s === "mostly" && c.kind === "official")).toBe(true);
    expect(g("cvs").src.length).toBeGreaterThan(0);
    expect(g("post").grid.every((c) => c.s === "unknown")).toBe(true);
    expect(g("dept").grid[3].s).toBe("closed");
    expect(g("mail").grid.map((c) => c.s)).toEqual(["unknown", "unknown", "unknown", "open", "closed", "open"]);
  });
  it("福岡市地下鐵、太宰府天滿宮的列名直接寫出適用範圍", () => {
    expect(NY_GROUPS.find((g) => g.id === "rail")!.zh).toContain("福岡市地下鐵");
    expect(NY_GROUPS.find((g) => g.id === "shrine")!.zh).toContain("太宰府天滿宮");
    expect(NY_GROUPS.find((g) => g.id === "rail")!.gridNote).toContain("12/29 平日時刻");
  });
  it("總結句從格子算：中文寫出休息區間與還沒公告的業別；英文沒有漢字", () => {
    expect(nySummary(false)).toContain("12/29～1/3 官廳休息");
    expect(nySummary(false)).toContain("12/31～1/3 銀行窗口休息");
    expect(nySummary(false)).toContain("超商 12/29～1/3 大多照常營業");
    expect(nySummary(false)).toMatch(/郵局窗口、福岡市地下鐵今年的公告還沒出/);
    expect(nySummary(false)).not.toMatch(/一般都有開/);
    const en = nySummary(true);
    expect(en).not.toMatch(KANJI);
    expect(en).toContain("closed 31 Dec–3 Jan");
  });
});
