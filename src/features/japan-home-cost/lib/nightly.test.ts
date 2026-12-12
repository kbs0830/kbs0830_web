import { describe, expect, it } from "vitest";
import { NIGHTS_MAX, breakEvenNights, nightlyVerdict, perNight } from "./nightly";

describe("每晚等效成本", () => {
  it("年成本 ÷ 晚數；0 晚、負數、NaN 回 null 不出 Infinity", () => {
    expect(perNight(330_000, 30)).toBe(11_000);
    expect(perNight(330_000, 1)).toBe(330_000);
    expect(perNight(330_000, 0)).toBeNull();
    expect(perNight(330_000, -3)).toBeNull();
    expect(perNight(330_000, Number.NaN)).toBeNull();
    expect(perNight(330_000, 0.9)).toBeNull();
    expect(perNight(Number.NaN, 10)).toBe(0);
  });
  it("極大值仍是有限數", () => {
    expect(Number.isFinite(perNight(Number.MAX_VALUE, 1)!)).toBe(true);
    expect(Number.isFinite(perNight(1e15, 365)!)).toBe(true);
  });
});

describe("交叉點（住超過 N 晚比飯店划算）", () => {
  it("330,000 ÷ 10,000 ＝ 33；剛好整除時 N 晚兩邊相等，所以是超過 N", () => {
    expect(breakEvenNights(330_000, 10_000)).toBe(33);
    expect(breakEvenNights(330_636, 10_000)).toBe(33);
    expect(perNight(330_000, 33)).toBe(10_000);
    expect(perNight(330_000, 34)!).toBeLessThan(10_000);
  });
  it("飯店價 0／負數／NaN 沒有交叉點（null），不是 Infinity", () => {
    expect(breakEvenNights(330_000, 0)).toBeNull();
    expect(breakEvenNights(330_000, -1)).toBeNull();
    expect(breakEvenNights(330_000, Number.NaN)).toBeNull();
  });
  it("年成本 0 → 0 晚；極大值不出 NaN／Infinity", () => {
    expect(breakEvenNights(0, 10_000)).toBe(0);
    expect(Number.isFinite(breakEvenNights(Number.MAX_VALUE, 1)!)).toBe(true);
    expect(Number.isNaN(breakEvenNights(Number.MAX_VALUE, Number.MIN_VALUE) ?? 0)).toBe(false);
  });
});

describe("結論分類", () => {
  it("沒填飯店價／0 晚", () => {
    expect(nightlyVerdict(330_000, 30, 0).kind).toBe("noHotel");
    expect(nightlyVerdict(330_000, 0, 10_000).kind).toBe("noNights");
  });
  it("30 晚 11,000 > 飯店 10,000 → 貴 1,000；60 晚 5,500 → 省 4,500", () => {
    expect(nightlyVerdict(330_000, 30, 10_000)).toEqual({ kind: "pricier", per: 11_000, diff: 1_000, breakEven: 33 });
    expect(nightlyVerdict(330_000, 60, 10_000)).toEqual({ kind: "cheaper", per: 5_500, diff: 4_500, breakEven: 33 });
  });
  it("剛好 33 晚算「還不划算」（兩邊相等不是省）", () => {
    expect(nightlyVerdict(330_000, 33, 10_000).kind).toBe("pricier");
  });
  it(`飯店太便宜：住滿 ${NIGHTS_MAX} 晚也不划算`, () => {
    expect(nightlyVerdict(330_000, 365, 500).kind).toBe("never");
    expect(nightlyVerdict(Number.MAX_VALUE, 365, 1).kind).toBe("never");
  });
});
