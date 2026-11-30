import { describe, expect, it } from "vitest";
import { data, indexSeries, intlPax, monthsOfYear, peak, sumMonths, ymLabel } from "./aviation-stats";

// 資料檔（aviation-stats.json）由 scripts/build-aviation-stats.py 產生；這裡擋「抓回來的官方檔格式變了、整理出怪數字」。

const monthsBetween = (from: string, to: string) => {
  const out: string[] = [];
  let y = Number(from.slice(0, 4));
  let m = Number(from.slice(5));
  while (`${y}-${String(m).padStart(2, "0")}` <= to) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
};

describe("sumMonths／monthsOfYear／peak", () => {
  const s = { "2025-01": 10, "2025-02": 20, "2025-03": 30 };
  it("缺任何一個月就不給合計（不拿不完整的數字比）", () => {
    expect(sumMonths(s, 2025, 3)).toBe(60);
    expect(sumMonths(s, 2025, 4)).toBeNull();
    expect(sumMonths(s, 2024, 1)).toBeNull();
  });
  it("monthsOfYear 固定 12 格，沒到的月份是 null", () => {
    const m = monthsOfYear(s, 2025);
    expect(m).toHaveLength(12);
    expect(m.slice(0, 4)).toEqual([10, 20, 30, null]);
  });
  it("peak 找最大值", () => {
    expect(peak(s)).toEqual({ ym: "2025-03", value: 30 });
  });
  it("ymLabel", () => {
    expect(ymLabel("2026-07")).toBe("2026 年 7 月");
  });
});

describe("indexSeries", () => {
  const idx = indexSeries(2016);
  it("2019 年（基期）兩條都是 100", () => {
    const p = idx.find((x) => x.year === 2019)!;
    expect(p.japan).toBeCloseTo(100, 6);
    expect(p.taiwan).toBeCloseTo(100, 6);
  });
  it("疫情最低點在 2020～2022 年", () => {
    const low = idx.toSorted((a, b) => (a.japan ?? 0) - (b.japan ?? 0))[0];
    expect([2020, 2021, 2022]).toContain(low.year);
    expect(low.japan!).toBeLessThan(5);
  });
});

describe("aviation-stats.json 資料完整性", () => {
  it("JNTO 台灣月資料 2003-01 到最新一個月沒有缺月", () => {
    const expected = monthsBetween("2003-01", data.jnto.through);
    expect(Object.keys(data.japan.taiwan)).toEqual(expected);
    expect(Object.keys(data.japan.total)).toEqual(expected);
  });
  it("台灣旅客一定比總數少，而且是正數", () => {
    for (const [ym, v] of Object.entries(data.japan.taiwan)) {
      expect(v, ym).toBeGreaterThan(0);
      expect(v, ym).toBeLessThan(data.japan.total[ym]);
    }
  });
  it("民航局月資料連續，而且總計 = 國際＋兩岸＋國內＋過境", () => {
    const keys = Object.keys(data.taiwanMonthly);
    expect(keys).toEqual(monthsBetween(keys[0], keys.at(-1)!));
    for (const [ym, r] of Object.entries(data.taiwanMonthly)) expect(r.total, ym).toBe(r.intl + r.cross + r.domestic + r.transit);
  });
  it("民航局年資料連續、都是整年（不含今年累計）", () => {
    const years = Object.keys(data.taiwanAnnual).map(Number);
    expect(years[0]).toBe(2016);
    expect(years).toEqual(Array.from({ length: years.length }, (_, i) => 2016 + i));
    expect(years.at(-1)!).toBeLessThan(Number(data.caa.period.slice(0, 4)));
    for (const [y, r] of Object.entries(data.taiwanAnnual)) expect(r.total, y).toBe(r.intl + r.cross + r.domestic + r.transit);
  });
  it("各機場加起來 = 當月全台總計（驗證 ODS 解析沒漏機場）", () => {
    for (const [ym, rows] of Object.entries(data.airports)) {
      const sum = rows.reduce((s, a) => s + a.total, 0);
      expect(sum, ym).toBe(data.taiwanMonthly[ym].total);
      expect(rows.reduce((s, a) => s + intlPax(a), 0), ym).toBe(intlPax(data.taiwanMonthly[ym]));
    }
  });
});
