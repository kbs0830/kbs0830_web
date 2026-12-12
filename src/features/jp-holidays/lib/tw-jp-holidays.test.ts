import { describe, expect, it } from "vitest";
import { TW_LONG, crowdByMonth, hasTwData, overlaps } from "@/features/jp-holidays/lib/tw-jp-holidays";
import { weekdayOf } from "@/features/jp-holidays/lib/jp-holidays";

const diff = (a: string, b: string) => (Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8))) / 86400000 + 1;

describe("台灣連假資料", () => {
  it("2027：9 段，天數跟起訖日一致（人事行政總處說 3 天以上連假共 9 個）", () => {
    expect(TW_LONG[2027]).toHaveLength(9);
    for (const x of TW_LONG[2027]) expect(diff(x.start, x.end), x.start).toBe(x.days);
  });
  it("2027：連假都從星期五、六或四（春節）開始，不會從週間切入", () => {
    for (const x of TW_LONG[2027]) expect([4, 5, 6]).toContain(weekdayOf(x.start));
  });
});

describe("對照", () => {
  it("2027 年日本黃金週跟台灣勞動節連假（4/30～5/2）重疊", () => {
    const o = overlaps(2027).filter((x) => x.tw.start === "2027-04-30");
    expect(o.length).toBeGreaterThan(0);
    expect(o[0].days).toBe(2);
  });
  it("沒有台灣資料的年份：只算日本、不丟例外", () => {
    expect(hasTwData(2030)).toBe(false);
    expect(overlaps(2030)).toEqual([]);
    expect(crowdByMonth(2030).twKnown).toBe(false);
    expect(crowdByMonth(2030).months).toHaveLength(12);
  });
  it("2027 每月：聯集不小於各自、不大於兩者相加", () => {
    for (const m of crowdByMonth(2027).months) {
      expect(m.busyDays).toBeGreaterThanOrEqual(Math.max(m.jpDays, m.twDays));
      expect(m.busyDays).toBe(m.jpDays + m.twDays - m.bothDays);
    }
  });
});

describe("跨年", () => {
  it("2027/1/1～1/3 同時是日本年末年始（從 2026 年起算）跟台灣開國紀念日連假：算進 1 月的重疊", () => {
    const m = crowdByMonth(2027).months[0];
    expect(m.bothDays).toBe(3);
    expect(overlaps(2027).some((o) => o.from === "2027-01-01" && o.to === "2027-01-03")).toBe(true);
  });
});

describe("每月擁擠度的原因", () => {
  it("2027 年 2 月：日本 0 天、標人多，原因是台灣春節", () => {
    const m = crowdByMonth(2027).months[1];
    expect(m.jpDays).toBe(0);
    expect(m.level).toBe("high");
    expect(m.twSources.map((n) => n[0])).toContain("農曆春節");
  });
  it("8 月原因含お盆", () => {
    expect(crowdByMonth(2027).months[7].jpSources).toContain("お盆");
  });
});
