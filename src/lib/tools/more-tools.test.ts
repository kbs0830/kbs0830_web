import { describe, expect, it } from "vitest";
import { addDays, holidaysOfYear, longWeekends, nextHoliday, supportedYear, weekdayOf } from "@/lib/tools/jp-holidays";
import { EMERGENCY_CODES, SQUAWKS, parseSquawk } from "@/lib/tools/squawk";
import { contrastRatio, formatRatio, grade, luminance, parseColor, suggestForeground, toHex } from "@/lib/tools/contrast";

// 2026-11-30 新增的三個小工具：日本祝日・連假、Squawk 解讀、WCAG 對比度

const dates = (y: number) => holidaysOfYear(y).map((h) => h.date.slice(5));
const find = (y: number, name: string) => holidaysOfYear(y).filter((h) => h.name === name).map((h) => h.date);

describe("日本祝日：對照內閣府公布的 2026、2027", () => {
  it("2026：成人の日 1/12、春分 3/20、海の日 7/20、敬老 9/21、秋分 9/23、スポーツ 10/12", () => {
    expect(find(2026, "成人の日")).toEqual(["2026-01-12"]);
    expect(find(2026, "春分の日")).toEqual(["2026-03-20"]);
    expect(find(2026, "海の日")).toEqual(["2026-07-20"]);
    expect(find(2026, "敬老の日")).toEqual(["2026-09-21"]);
    expect(find(2026, "秋分の日")).toEqual(["2026-09-23"]);
    expect(find(2026, "スポーツの日")).toEqual(["2026-10-12"]);
  });
  it("2026：5/3 是星期日 → 5/6 振替；9/22 夾在敬老跟秋分中間 → 国民の休日", () => {
    expect(weekdayOf("2026-05-03")).toBe(0);
    expect(find(2026, "振替休日")).toEqual(["2026-05-06"]);
    expect(find(2026, "国民の休日")).toEqual(["2026-09-22"]);
  });
  it("2026 共 16 個祝日＋1 個振替＋1 個国民の休日", () => {
    const h = holidaysOfYear(2026);
    expect(h.filter((x) => x.kind === "holiday")).toHaveLength(16);
    expect(h).toHaveLength(18);
  });
  it("2027：春分 3/21 是星期日 → 3/22 振替；海の日 7/19、スポーツ 10/11、秋分 9/23", () => {
    expect(find(2027, "春分の日")).toEqual(["2027-03-21"]);
    expect(find(2027, "振替休日")).toContain("2027-03-22");
    expect(find(2027, "海の日")).toEqual(["2027-07-19"]);
    expect(find(2027, "スポーツの日")).toEqual(["2027-10-11"]);
    expect(find(2027, "秋分の日")).toEqual(["2027-09-23"]);
  });
  it("固定日每年都在", () => {
    for (const y of [2022, 2030, 2050, 2099]) {
      for (const d of ["01-01", "02-11", "02-23", "04-29", "05-03", "05-04", "05-05", "08-11", "11-03", "11-23"]) expect(dates(y), `${y}-${d}`).toContain(d);
    }
  });
  it("振替休日往後找第一個不是祝日的日子（連續祝日要跳過）", () => {
    // 2026 年 5/3(日) → 5/4、5/5 是祝日 → 5/6；2025 年 5/4(日) → 5/5、5/6 → 5/6(振替)
    expect(find(2025, "振替休日")).toContain("2025-05-06");
  });
  it("星期日跟振替休日不會被當成国民の休日", () => {
    for (const y of [2022, 2023, 2024, 2025, 2026, 2027, 2028]) {
      for (const h of holidaysOfYear(y).filter((x) => x.kind === "bridge")) expect(weekdayOf(h.date), h.date).not.toBe(0);
    }
  });
  it("不在支援的年份丟錯", () => {
    expect(supportedYear(2021)).toBe(false);
    expect(supportedYear(2100)).toBe(false);
    expect(() => holidaysOfYear(2021)).toThrow(RangeError);
    expect(() => longWeekends(2100)).toThrow(RangeError);
  });
});

describe("連假", () => {
  it("2026 黃金週：5/2（六）到 5/6 共 5 天", () => {
    const gw = longWeekends(2026).find((l) => l.start.startsWith("2026-05"));
    expect(gw).toMatchObject({ start: "2026-05-02", end: "2026-05-06", days: 5 });
    expect(gw?.names).toEqual(["憲法記念日", "みどりの日", "こどもの日", "振替休日"]);
  });
  it("2026 銀色週：9/19（六）到 9/23 共 5 天", () => {
    const sw = longWeekends(2026).find((l) => l.start.startsWith("2026-09"));
    expect(sw).toMatchObject({ start: "2026-09-19", end: "2026-09-23", days: 5 });
  });
  it("年末年始（12/29～1/3）算進連假，跨年的算在起點那年、不重複", () => {
    // 2026-12-29（二）到 2027-01-03（日）共 6 天；12/28 是平日不算
    expect(longWeekends(2026).find((l) => l.yearEnd)).toMatchObject({ start: "2026-12-29", end: "2027-01-03", days: 6 });
    // 2027 年自己的連假不含上面那段（它的起點在 2026）；1/9～1/11 的成人の日三連休是另一段、照常有
    expect(longWeekends(2027).some((l) => l.start < "2027-01-04")).toBe(false);
    expect(longWeekends(2027)[0]).toMatchObject({ start: "2027-01-09", end: "2027-01-11" });
    expect(longWeekends(2027).find((l) => l.yearEnd)).toMatchObject({ start: "2027-12-29", end: "2028-01-03", days: 6 });
  });
  it("年末年始那段連假的名稱裡有「年末年始」、也有元日", () => {
    const l = longWeekends(2026).find((x) => x.yearEnd)!;
    expect(l.names).toContain("元日");
    expect(l.names.some((n) => n.startsWith("年末年始"))).toBe(true);
  });
  it("每段連假至少 3 天、而且都不重疊", () => {
    for (const y of [2023, 2026, 2027, 2030]) {
      const ls = longWeekends(y);
      ls.forEach((l, i) => {
        expect(l.days).toBeGreaterThanOrEqual(3);
        if (i > 0) expect(l.start > ls[i - 1].end).toBe(true);
      });
    }
  });
  it("下一個假日", () => {
    expect(nextHoliday("2026-11-30")).toMatchObject({ holiday: { date: "2027-01-01", name: "元日" }, daysAway: 32 });
    expect(nextHoliday("2026-11-23")).toMatchObject({ holiday: { name: "勤労感謝の日" }, daysAway: 0 });
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("squawk", () => {
  it("三個 ICAO 緊急碼", () => {
    expect(EMERGENCY_CODES.map((s) => s.code)).toEqual(["7500", "7600", "7700"]);
    const r = parseSquawk("7700");
    expect(r).toMatchObject({ ok: true, code: "7700", info: { kind: "emergency" } });
  });
  it("1200 是美國 VFR；沒收錄的代碼回 info: null", () => {
    expect(parseSquawk("1200")).toMatchObject({ ok: true, info: { region: expect.stringContaining("美國") } });
    expect(parseSquawk("4321")).toEqual({ ok: true, code: "4321", info: null });
    expect(parseSquawk(" 0000 ")).toMatchObject({ ok: true, info: null });
  });
  it("8、9 不是合法的轉頻碼（8 進位）", () => {
    expect(parseSquawk("1289")).toMatchObject({ ok: false, error: expect.stringContaining("0～7") });
    expect(parseSquawk("7800")).toMatchObject({ ok: false });
  });
  it("長度與格式", () => {
    expect(parseSquawk("")).toMatchObject({ ok: false });
    expect(parseSquawk("770")).toMatchObject({ ok: false, error: expect.stringContaining("3 位") });
    expect(parseSquawk("77000")).toMatchObject({ ok: false });
    expect(parseSquawk("77a0")).toMatchObject({ ok: false });
  });
  it("收錄的代碼本身都合法、沒重複", () => {
    for (const s of SQUAWKS) expect(parseSquawk(s.code).ok, s.code).toBe(true);
    expect(new Set(SQUAWKS.map((s) => s.code)).size).toBe(SQUAWKS.length);
  });
});

describe("contrast", () => {
  const c = (s: string) => parseColor(s)!;
  it("解析各種寫法", () => {
    expect(parseColor("#fff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseColor("2D5A8E")).toEqual({ r: 45, g: 90, b: 142 });
    expect(parseColor("rgb(1, 2, 3)")).toEqual({ r: 1, g: 2, b: 3 });
    expect(parseColor("rgb(256,0,0)")).toBeNull();
    expect(parseColor("#ggg")).toBeNull();
    expect(parseColor("#12345")).toBeNull();
    expect(toHex({ r: 45, g: 90, b: 142 })).toBe("#2d5a8e");
  });
  it("黑白 21:1；亮度 0 跟 1", () => {
    expect(contrastRatio(c("#000"), c("#fff"))).toBeCloseTo(21, 5);
    expect(luminance(c("#000"))).toBe(0);
    expect(luminance(c("#fff"))).toBeCloseTo(1, 5);
  });
  it("白底灰字：#767676 剛好過 AA（4.54）、#777 差一點（4.478，網路上常寫四捨五入的 4.48，這裡捨去顯示 4.47）", () => {
    expect(formatRatio(contrastRatio(c("#767676"), c("#fff")))).toBe("4.54");
    expect(formatRatio(contrastRatio(c("#777777"), c("#fff")))).toBe("4.47");
    expect(grade(contrastRatio(c("#767676"), c("#fff"))).normalAA).toBe(true);
    expect(grade(contrastRatio(c("#777777"), c("#fff"))).normalAA).toBe(false);
  });
  it("前景背景對調比值一樣", () => {
    expect(contrastRatio(c("#2d5a8e"), c("#fafaf8"))).toBeCloseTo(contrastRatio(c("#fafaf8"), c("#2d5a8e")), 10);
  });
  it("比值用捨去顯示：4.499 不能顯示成 4.50", () => {
    expect(formatRatio(4.499)).toBe("4.49");
    expect(formatRatio(4.5)).toBe("4.50");
    expect(formatRatio(21)).toBe("21.00");
  });
  it("門檻：4.5／7／3", () => {
    expect(grade(4.5)).toEqual({ normalAA: true, normalAAA: false, largeAA: true, largeAAA: true, uiAA: true });
    expect(grade(7)).toMatchObject({ normalAAA: true });
    expect(grade(2.99)).toEqual({ normalAA: false, normalAAA: false, largeAA: false, largeAAA: false, uiAA: false });
  });
  it("本站的主要配色組合都過 AA 4.5（淺色、深色）", () => {
    expect(contrastRatio(c("#2d5a8e"), c("#fafaf8"))).toBeGreaterThanOrEqual(4.5); // 強調色 on 背景
    expect(contrastRatio(c("#6b6b6b"), c("#fafaf8"))).toBeGreaterThanOrEqual(4.5); // 次要文字
    expect(contrastRatio(c("#1a1a1a"), c("#fafaf8"))).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(c("#6295cc"), c("#0f0f0d"))).toBeGreaterThanOrEqual(4.5); // 深色強調色
    expect(contrastRatio(c("#8a8880"), c("#0f0f0d"))).toBeGreaterThanOrEqual(4.5); // 深色次要文字
  });
  it("建議：把 #777 調到 4.5 以上，只動亮度", () => {
    const s = suggestForeground(c("#777777"), c("#ffffff"), 4.5)!;
    expect(contrastRatio(s, c("#fff"))).toBeGreaterThanOrEqual(4.5);
    expect(s.r).toBe(s.g); // 灰色還是灰色
    expect(s.r).toBeLessThan(0x77);
  });
  it("建議：本來就夠就原樣回傳；深色底上的深灰字往亮調", () => {
    const ok = c("#000");
    expect(suggestForeground(ok, c("#fff"), 4.5)).toBe(ok);
    const up = suggestForeground(c("#555555"), c("#111111"), 4.5)!;
    expect(contrastRatio(up, c("#111111"))).toBeGreaterThanOrEqual(4.5);
    expect(up.r).toBeGreaterThan(0x55);
  });
  it("建議：背景是中間灰、目標 7 時另一個方向也試，真的不行回 null", () => {
    const r = suggestForeground(c("#888888"), c("#808080"), 7);
    expect(r === null || contrastRatio(r, c("#808080")) >= 7).toBe(true);
    expect(suggestForeground(c("#888888"), c("#808080"), 22)).toBeNull();
  });
});
