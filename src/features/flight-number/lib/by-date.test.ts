import { describe, expect, it } from "vitest";
import { airportChoices, checkRange, dateLabel, dayLong, flightsOn, hasRoute, parseDate, scheduleRange } from "./by-date";
import { weekdayOf } from "./times";

describe("選日期看當天班表", () => {
  it("星期換算：0＝週一…6＝週日（2026-12-24 是週四、2027-01-03 是週日）", () => {
    expect(weekdayOf("2026-12-24")).toBe(3);
    expect(weekdayOf("2026-12-21")).toBe(0);
    expect(weekdayOf("2027-01-03")).toBe(6);
    expect(weekdayOf("2028-02-29")).toBe(1); // 閏日
  });
  it("日期顯示：中文 12/24（四）、英文 Thu, Dec 24", () => {
    expect(dateLabel("2026-12-24", false)).toBe("12/24（四）");
    expect(dateLabel("2026-12-24", true)).toBe("Thu, Dec 24");
    expect(dayLong("2027-01-03", false)).toBe("1 月 3 日");
    expect(dayLong("2027-01-03", true)).toBe("Jan 3");
  });
  it("parseDate 只收真的存在的 YYYY-MM-DD", () => {
    expect(parseDate("2026-12-24")).toBe("2026-12-24");
    expect(parseDate("2026-02-30")).toBeNull();
    expect(parseDate("2026-13-01")).toBeNull();
    expect(parseDate("12/24")).toBeNull();
    expect(parseDate("")).toBeNull();
    expect(parseDate(undefined)).toBeNull();
  });
  it("涵蓋範圍：起日 ≤ 迄日，範圍外判 before／after、範圍內 ok", () => {
    const r = scheduleRange();
    expect(r.from <= r.to).toBe(true);
    expect(checkRange(r.from).state).toBe("ok");
    expect(checkRange(r.to).state).toBe("ok");
    expect(checkRange("2000-01-01")).toEqual({ state: "before", limit: r.from });
    expect(checkRange("2999-01-01")).toEqual({ state: "after", limit: r.to });
  });
  it("範圍內的一天：桃園→福岡有班、依起飛時間排序、都在當天的期間內且當天是它飛的星期", () => {
    const r = scheduleRange();
    const date = r.from; // 範圍起日一定有資料
    const rows = flightsOn(date, "TPE", "FUK");
    expect(rows.length).toBeGreaterThan(0);
    const deps = rows.map((x) => x.dep);
    expect(deps).toEqual(deps.toSorted());
    const w = weekdayOf(date);
    for (const x of rows) {
      expect(x.leg.from).toBe("TPE");
      expect(x.leg.to).toBe("FUK");
      expect(date >= x.period.from && date <= x.period.to).toBe(true);
      expect(x.period.days[w]).toBe(true);
      expect([0, 1]).toContain(x.shift);
    }
  });
  it("不指定抵達機場＝桃園出發的全部；比指定福岡的多或一樣", () => {
    const date = scheduleRange().from;
    expect(flightsOn(date, "TPE").length).toBeGreaterThanOrEqual(flightsOn(date, "TPE", "FUK").length);
  });
  it("範圍外一律 []（不猜）", () => {
    expect(flightsOn("2000-01-01", "TPE", "FUK")).toEqual([]);
    expect(flightsOn("2999-01-01", "TPE", "FUK")).toEqual([]);
  });
  it("沒有的航線：hasRoute 為 false", () => {
    expect(hasRoute("TPE", "FUK")).toBe(true);
    expect(hasRoute("TPE", "TSA")).toBe(false);
    expect(hasRoute("TPE", "")).toBe(true);
  });
  it("選單：台灣機場排前面", () => {
    const from = airportChoices("from");
    expect(from).toContain("TPE");
    expect(from.indexOf("TPE")).toBeLessThan(from.indexOf("FUK"));
  });
});
