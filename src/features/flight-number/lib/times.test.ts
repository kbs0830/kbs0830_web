import { describe, expect, it } from "vitest";
import { addDays, arrivalDayShift, durationLabel, flightMinutes, fmtMin, toTaiwanTime, weekdayOf, zoneToday } from "./times";

describe("飛行時間", () => {
  it("台灣→日本：抵達的當地時間比台灣快 1 小時，要扣掉（CI110 TPE 06:50 → FUK 10:00＝2 小時 10 分）", () => {
    expect(flightMinutes("06:50", "10:00", 8, 9)).toBe(130);
  });
  it("日本→台灣要加回來（FUK 11:00 → TPE 12:10＝2 小時 10 分）", () => {
    expect(flightMinutes("11:00", "12:10", 9, 8)).toBe(130);
  });
  it("跨午夜", () => {
    expect(flightMinutes("22:30", "01:40", 8, 9)).toBe(130);
    expect(arrivalDayShift("22:30", 130, 8, 9)).toBe(1);
    expect(arrivalDayShift("06:50", 130, 8, 9)).toBe(0);
  });
  it("同時區（台灣國內）不用調", () => {
    expect(flightMinutes("08:00", "08:50", 8, 8)).toBe(50);
  });
});

describe("時間換算與文字", () => {
  it("日本時間換台灣時間（−1 小時，跨午夜補回 24 小時）", () => {
    expect(toTaiwanTime("10:00", 9)).toBe("09:00");
    expect(toTaiwanTime("00:20", 9)).toBe("23:20");
    expect(toTaiwanTime("10:00", 8)).toBe("10:00");
  });
  it("fmtMin 補零、取 24 小時餘數", () => {
    expect(fmtMin(65)).toBe("01:05");
    expect(fmtMin(-10)).toBe("23:50");
  });
  it("durationLabel 中英文", () => {
    expect(durationLabel(130, false)).toBe("2 小時 10 分");
    expect(durationLabel(120, false)).toBe("2 小時");
    expect(durationLabel(45, false)).toBe("45 分");
    expect(durationLabel(130, true)).toBe("2h 10m");
    expect(durationLabel(120, true)).toBe("2h");
  });
});

describe("日期", () => {
  it("星期：2026-12-10 是週四（0＝週一）", () => {
    expect(weekdayOf("2026-12-10")).toBe(3);
    expect(weekdayOf("2026-12-13")).toBe(6);
  });
  it("addDays 跨月、跨年", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-12-01", -1)).toBe("2026-11-30");
  });
  it("zoneToday：同一個瞬間，台灣晚上 23:30 在日本已經是隔天", () => {
    const t = Date.parse("2026-12-10T15:30:00Z"); // 台灣 23:30、日本 00:30
    expect(zoneToday(t, "Asia/Taipei")).toEqual({ date: "2026-12-10", weekday: 3 });
    expect(zoneToday(t, "Asia/Tokyo")).toEqual({ date: "2026-12-11", weekday: 4 });
  });
});
