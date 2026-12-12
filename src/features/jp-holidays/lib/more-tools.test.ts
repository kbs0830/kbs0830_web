import { describe, expect, it } from "vitest";
import { addDays, holidaysOfYear, longWeekends, nextHoliday, parseYearInput, supportedYear, weekdayOf } from "@/features/jp-holidays/lib/jp-holidays";
import { EMERGENCY_CODES, SQUAWKS, parseSquawk } from "@/features/metar/lib/squawk";

// 2026-11-30 新增的兩個小工具：日本祝日・連假、Squawk 解讀（WCAG 對比度檢查 2026-12-02 移除）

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

describe("年份欄輸入解析（2026-12-12：打 2028 會跳回 2027 的 bug）", () => {
  it("輸入中途（2、20、202）是 partial，不是錯誤", () => {
    for (const raw of ["", "2", "20", "202"]) expect(parseYearInput(raw).kind, raw).toBe("partial");
  });
  it("4 碼在範圍內 → ok（2022、2028、2099）", () => {
    expect(parseYearInput("2028")).toEqual({ kind: "ok", year: 2028 });
    expect(parseYearInput("2022")).toEqual({ kind: "ok", year: 2022 });
    expect(parseYearInput("2099")).toEqual({ kind: "ok", year: 2099 });
  });
  it("4 碼超出範圍 → out（2021、2100、0028）；非數字被濾掉、超過 4 碼截斷", () => {
    for (const raw of ["2021", "2100", "0028", "9999"]) expect(parseYearInput(raw).kind, raw).toBe("out");
    expect(parseYearInput("20a28")).toEqual({ kind: "ok", year: 2028 });
    expect(parseYearInput("20281")).toEqual({ kind: "ok", year: 2028 });
  });
});
