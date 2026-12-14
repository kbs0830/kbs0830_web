import { describe, expect, it } from "vitest";
import { encodeDay, BINS } from "./downsample";
import { dayView, keysOf, peakSpread, rankSlots, sameDayYears, slotRange, speedLevel, trimToKey } from "./view";
import { landmarkRows, dateText, sectionName } from "./routes-ui";
import type { HolidayFile } from "./routes";

const row = (f: (i: number) => number | null) => encodeDay(Array.from({ length: BINS }, (_, i) => f(i)));
// 兩段：A 10 公里、B 5 公里。2026 年 15:00（第 30 格）A 塞到 20、B 30；2025 年 17:00（第 34 格）A 塞到 25
const file: HolidayFile = {
  kind: "cny",
  code: "1",
  dir: "S",
  source: "test",
  sections: [
    ["A", "台北", "三重", 10],
    ["B", "三重", "台中", 5],
  ],
  days: [
    { year: 2026, date: "2026-02-18", key: 2, off: true, v: [row((i) => (i === 30 ? 20 : i < 2 ? null : 100)), row((i) => (i === 30 ? 30 : 90))] },
    { year: 2025, date: "2025-01-31", key: 2, off: true, v: [row((i) => (i === 34 ? 25 : 100)), row(() => 100)] },
    { year: 2026, date: "2026-02-19", key: 3, off: true, v: [row(() => 100), row(() => 100)] },
  ],
};

describe("dayView", () => {
  const v = dayView(file, file.days[0]);
  it("最塞的格＝壅塞公里最多；最慢的一段", () => {
    expect(v.peak?.i).toBe(30);
    expect(v.peak?.jamKm).toBe(15);
    expect(v.peak?.worst).toEqual({ idx: 0, speed: 20 });
    expect(v.slowest).toEqual({ slot: 30, idx: 0, speed: 20 });
  });
  it("平均時速＝總長÷總時間；沒資料的段不算", () => {
    // 第 0 格 A 沒資料，只剩 B 90
    expect(v.slots[0].avg).toBe(90);
    // 第 30 格：15 ÷ (10/20 + 5/30)＝22.5
    expect(v.slots[30].avg).toBeCloseTo(22.5, 5);
  });
  it("一整天都順就沒有 peak", () => {
    expect(dayView(file, file.days[2]).peak).toBeNull();
  });
});

describe("rankSlots", () => {
  const v = dayView(file, file.days[0]);
  it("塞車公里多→少、少→多；均速慢→快", () => {
    expect(rankSlots(v.slots, "jam", "desc")[0].i).toBe(30);
    expect(rankSlots(v.slots, "jam", "asc")[0].jamKm).toBe(0);
    expect(rankSlots(v.slots, "avg", "asc")[0].i).toBe(30);
  });
});

describe("歷年同一天", () => {
  it("同一個 key 的年份新到舊、最塞時段範圍", () => {
    const ys = sameDayYears(file, 2);
    expect(ys.map((y) => y.day.year)).toEqual([2026, 2025]);
    expect(peakSpread(ys)).toEqual({ from: 30, to: 34, years: 2, of: 2 });
    expect(keysOf(file)).toEqual([
      { key: 2, years: [2026, 2025] },
      { key: 3, years: [2026] },
    ]);
    expect(trimToKey(file, 3).days).toHaveLength(1);
  });
});

describe("小工具", () => {
  it("時段、等級、地名列、日期", () => {
    expect(slotRange(0)).toBe("00:00–00:30");
    expect(slotRange(47)).toBe("23:30–24:00");
    expect([85, 60, 45, 30, 10].map(speedLevel)).toEqual([1, 2, 3, 4, 5]);
    expect(landmarkRows("1", file.sections)).toEqual([
      { name: "台北", idx: 0 },
      { name: "台中", idx: 1 },
    ]);
    expect(dateText("2026-02-18")).toBe("2/18（三）");
  });
  it("路段名稱：起訖開頭一樣只寫一次", () => {
    expect(sectionName("湖口", "湖口服務區")).toBe("湖口（交流道→服務區）");
    expect(sectionName("仁德系統", "仁德服務區")).toBe("仁德（系統→服務區）");
    expect(sectionName("汐止", "汐止系統")).toBe("汐止（交流道→系統）");
    expect(sectionName("台中", "南屯")).toBe("台中→南屯");
    expect(sectionName("中壢服務區", "內壢")).toBe("中壢服務區→內壢");
  });
});
