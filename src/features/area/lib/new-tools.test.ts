import { describe, expect, it } from "vitest";
import { ERAS, erasOfYear, minguoOfYear, toWestern, westernFromEra, zodiacOfYear } from "@/features/area/lib/era";
import { formatIn, parseTimestamp, relative } from "@/features/timestamp/lib/timestamp";
import { arrival, dayShift, duration, fmtMinutes, localToInstant, offsetMinutes } from "@/features/airport-distance/lib/flight-time";
import { TATAMI, TSUBO, convertArea, rentPerArea } from "@/features/area/lib/area";

// 2026-11-29 新增的四個工具：元號換算、時間戳記、航班時差、坪畳換算

describe("era", () => {
  it("2026 = 令和8 = 民國115 = 丙午（馬）", () => {
    expect(erasOfYear(2026)).toEqual([{ name: "令和", nameEn: "Reiwa", year: 8 }]);
    expect(minguoOfYear(2026)).toBe(115);
    expect(zodiacOfYear(2026)).toEqual({ ganzhi: "丙午", animal: "馬", ganzhiEn: "Bing-Wu", animalEn: "Horse" });
  });
  it("換年的那一年有兩種寫法", () => {
    expect(erasOfYear(2019).map((e) => `${e.name}${e.year}`)).toEqual(["令和1", "平成31"]);
    expect(erasOfYear(1989).map((e) => `${e.name}${e.year}`)).toEqual(["平成1", "昭和64"]);
  });
  it("昭和 64 = 1989、昭和 65 不存在", () => {
    expect(westernFromEra("showa", 64)).toBe(1989);
    expect(westernFromEra("showa", 65)).toBeNull();
    expect(westernFromEra("reiwa", 1)).toBe(2019);
  });
  it("toWestern 各種輸入", () => {
    expect(toWestern("minguo", 115)).toBe(2026);
    expect(toWestern("heisei", 1)).toBe(1989);
    expect(toWestern("western", 1700)).toBeNull();
    expect(toWestern("western", 2000.5)).toBeNull();
  });
  it("每個元號的年份連得起來", () => {
    for (let i = 0; i < ERAS.length - 1; i++) expect(ERAS[i].start).toBe(ERAS[i + 1].end);
  });
});

describe("timestamp", () => {
  it("秒、毫秒、日期字串", () => {
    expect(parseTimestamp("1700000000")?.toISOString()).toBe("2023-11-14T22:13:20.000Z");
    expect(parseTimestamp("1700000000000")?.toISOString()).toBe("2023-11-14T22:13:20.000Z");
    // 沒寫時區當台北時間
    expect(parseTimestamp("2026-11-29 08:00")?.toISOString()).toBe("2026-11-29T00:00:00.000Z");
    expect(parseTimestamp("2026-11-29T00:00:00Z")?.toISOString()).toBe("2026-11-29T00:00:00.000Z");
    expect(parseTimestamp("亂打")).toBeNull();
    expect(parseTimestamp("")).toBeNull();
  });
  it("三個時區顯示", () => {
    const d = new Date("2026-11-29T00:00:00Z");
    expect(formatIn(d, "UTC")).toBe("2026-11-29 00:00:00");
    expect(formatIn(d, "Asia/Taipei")).toBe("2026-11-29 08:00:00");
    expect(formatIn(d, "Asia/Tokyo")).toBe("2026-11-29 09:00:00");
  });
  it("相對時間", () => {
    expect(relative(new Date(0), 3 * 3600 * 1000)).toBe("3 小時前");
    expect(relative(new Date(2 * 86400 * 1000), 0)).toBe("2 天後");
    expect(relative(new Date(1000), 0)).toBe("現在");
  });
});

describe("flight-time", () => {
  it("時差：台北 +8、東京 +9、洛杉磯冬 -8／夏 -7", () => {
    const winter = Date.UTC(2026, 0, 15);
    const summer = Date.UTC(2026, 6, 15);
    expect(offsetMinutes(winter, "Asia/Taipei")).toBe(480);
    expect(offsetMinutes(winter, "Asia/Tokyo")).toBe(540);
    expect(offsetMinutes(winter, "America/Los_Angeles")).toBe(-480);
    expect(offsetMinutes(summer, "America/Los_Angeles")).toBe(-420);
  });
  it("高雄 → 福岡：10:00 起飛、飛 2 小時 50 分 → 當地 13:50 抵達（日本快 1 小時）", () => {
    const r = arrival("2026-12-01T10:00", "Asia/Taipei", "Asia/Tokyo", 170)!;
    expect(r.arrLocal).toBe("2026-12-01T13:50");
    expect(r.days).toBe(0);
    expect(r.diffHours).toBe(1);
  });
  it("台北 → 洛杉磯：23:30 起飛、飛 11 小時 → 當地同一天 18:30（跨日期變更線）", () => {
    const r = arrival("2026-12-01T23:30", "Asia/Taipei", "America/Los_Angeles", 660)!;
    expect(r.arrLocal).toBe("2026-12-01T18:30");
    expect(r.days).toBe(0);
    expect(dayShift("2026-12-01T23:30", "2026-12-02T01:00")).toBe(1);
  });
  it("反推飛行時間", () => {
    expect(duration("2026-12-01T10:00", "Asia/Taipei", "2026-12-01T13:50", "Asia/Tokyo")).toBe(170);
    expect(fmtMinutes(170)).toBe("2 小時 50 分");
  });
  it("壞格式回 null", () => {
    expect(localToInstant("2026-12-01 10:00", "Asia/Taipei")).toBeNull();
    expect(arrival("2026-12-01T10:00", "Asia/Taipei", "Asia/Tokyo", 0)).toBeNull();
  });
});

describe("area", () => {
  it("1 坪 ≈ 3.3058㎡、10 ㎡ ≈ 3.025 坪", () => {
    expect(TSUBO).toBeCloseTo(3.3058, 4);
    expect(convertArea(10, "sqm", "ad")!.tsubo).toBeCloseTo(3.025, 3);
  });
  it("6 畳（廣告標準 1.62）= 9.72㎡", () => {
    expect(convertArea(6, "tatami", "ad")!.sqm).toBeCloseTo(9.72, 5);
  });
  it("畳的大小排序：京間 > 中京間 > 廣告標準 > 江戸間 > 団地間", () => {
    const v = ["kyoma", "chukyo", "ad", "edoma", "danchi"].map((id) => TATAMI.find((t) => t.id === id)!.sqm);
    expect(v.toSorted((a, b) => b - a)).toEqual(v);
  });
  it("房租換每坪", () => {
    expect(rentPerArea(100000, 25)!.perSqm).toBe(4000);
    expect(rentPerArea(0, 25)).toBeNull();
    expect(convertArea(0, "sqm", "ad")).toBeNull();
  });
});
