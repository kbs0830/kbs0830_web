import { describe, expect, it } from "vitest";
import { addDays, weekdayOf } from "@/features/jp-holidays/lib/jp-holidays";
import { TW_LONG } from "@/features/jp-holidays/lib/tw-jp-holidays";
import { TW_CAL, TW_NAME_EN, type TwCalendar } from "@/features/leave-planner/lib/tw-calendar";
import { dayInfo, enumeratePlans, isTwOff, jpPeriods, pickPlans, rate, type Plan } from "@/features/leave-planner/lib/planner";

// 對照：行政院人事行政總處 116 年（2027）、115 年（2026）政府行政機關辦公日曆表（2026-12-10 查證，來源見 tw-calendar.ts）。
// 例子的日期都是照那份日曆手算過：2027 年春節 2/4（小年夜）～2/8，2/9、2/10 補假；228 在星期日→3/1 補假；兒童節 4/4 日、清明 4/5 一、4/6 補假；
// 勞動節 5/1 六→4/30 補假；端午 6/9 三；中秋 9/15 三；國慶 10/10 日→10/11 補假；元旦 1/1 五。

const JP = jpPeriods(TW_CAL.from, TW_CAL.to);
const ALL = enumeratePlans(TW_CAL, JP);
const pick = (year: number, leave: number, from = "") => pickPlans(ALL, { year, leave, from });
const find = (plans: Plan[], start: string) => plans.find((p) => p.start === start);

describe("辦公日曆資料（人事行政總處）", () => {
  it("2027 年放假日共 121 天、2026 年 120 天（跟官方 CSV 的「是否放假＝2」天數一致）", () => {
    const count = (y: number) => {
      let n = 0;
      for (let d = `${y}-01-01`; d <= `${y}-12-31`; d = addDays(d, 1)) if (isTwOff(TW_CAL, d)) n++;
      return n;
    };
    expect(count(2027)).toBe(121);
    expect(count(2026)).toBe(120);
  });

  it("2026、2027 年沒有補班日", () => {
    expect(Object.keys(TW_CAL.workdays)).toHaveLength(0);
  });

  it("有名稱的放假日都有英文（英文頁不能有漢字）", () => {
    for (const name of new Set(Object.values(TW_CAL.holidays))) expect(TW_NAME_EN[name], name).toBeTruthy();
    for (const en of Object.values(TW_NAME_EN)) expect(en).not.toMatch(/[㐀-鿿]/);
  });

  it("2027 年連續 3 天以上的休假，跟 jp-holidays 的 TW_LONG 完全一致（TW_LONG 原本取自媒體轉述，這裡用官方日曆對過）", () => {
    type Run = { start: string; end: string; days: number };
    const runs: Run[] = [];
    let start: string | null = null;
    let days = 0;
    for (let d = "2027-01-01"; d <= "2028-01-03"; d = addDays(d, 1)) {
      // 2028 年還沒公告：跨年的那段只算到週末
      const off = d <= TW_CAL.to ? isTwOff(TW_CAL, d) : [0, 6].includes(weekdayOf(d));
      if (off) {
        start ??= d;
        days++;
      } else if (start) {
        if (days >= 3) runs.push({ start, end: addDays(d, -1), days });
        start = null;
        days = 0;
      }
    }
    expect(runs.map((r) => [r.start, r.end, r.days])).toEqual(TW_LONG[2027].map((t) => [t.start, t.end, t.days]));
  });
});

describe("最佳請假組合（2027）", () => {
  it("春節：不請假 2/4～2/10 連休 7 天；請 2 天接到 2/14 共 11 天；請 3 天往前接週末 1/30～2/10 共 12 天；請 5 天 1/30～2/14 共 16 天", () => {
    expect(find(pick(2027, 0), "2027-02-04")).toMatchObject({ end: "2027-02-10", days: 7, leave: 0 });
    expect(find(pick(2027, 2), "2027-02-04")).toMatchObject({ end: "2027-02-14", days: 11, leave: 2, leaveDates: ["2027-02-11", "2027-02-12"] });
    // 請 3 天：往前接 2/1～2/3 到 1/30 的週末（12 天）；往後接 2/11、2/12 只要 2 天但是只到 2/14（11 天），12 天比較長
    expect(find(pick(2027, 3), "2027-01-30")).toMatchObject({ end: "2027-02-10", days: 12, leave: 3 });
    expect(find(pick(2027, 5), "2027-01-30")).toMatchObject({ end: "2027-02-14", days: 16, leave: 5 });
  });

  it("228：不請假 2/27（六）～3/1（一）3 天；請 4 天 2/27～3/7 共 9 天", () => {
    expect(find(pick(2027, 0), "2027-02-27")).toMatchObject({ end: "2027-03-01", days: 3, leave: 0 });
    expect(find(pick(2027, 4), "2027-02-27")).toMatchObject({ end: "2027-03-07", days: 9, leave: 4 });
  });

  it("清明：不請假 4/3～4/6 連休 4 天（兒童節 4/4、清明 4/5、4/6 補假）；請 3 天 4/3～4/11 共 9 天", () => {
    expect(find(pick(2027, 0), "2027-04-03")).toMatchObject({ end: "2027-04-06", days: 4, leave: 0 });
    expect(find(pick(2027, 3), "2027-04-03")).toMatchObject({ end: "2027-04-11", days: 9, leave: 3, leaveDates: ["2027-04-07", "2027-04-08", "2027-04-09"] });
  });

  it("端午（6/9 星期三）：請 2 天 6/5～6/9 共 5 天", () => {
    const p = find(pick(2027, 2), "2027-06-05");
    expect(p).toMatchObject({ end: "2027-06-09", days: 5, leave: 2, leaveDates: ["2027-06-07", "2027-06-08"] });
    expect(p?.twNames).toEqual(["端午節"]);
    expect(find(pick(2027, 1), "2027-06-05")).toBeUndefined();
  });

  it("中秋（9/15 星期三）：請 2 天 9/11～9/15 共 5 天", () => {
    expect(find(pick(2027, 2), "2027-09-11")).toMatchObject({ end: "2027-09-15", days: 5, leave: 2 });
  });

  it("國慶（10/10 星期日、10/11 補假）：不請假 10/9～10/11 共 3 天，剛好是日本スポーツの日連休（重疊 3 天＝普通）", () => {
    const p = find(pick(2027, 0), "2027-10-09");
    expect(p).toMatchObject({ end: "2027-10-11", days: 3, leave: 0, rating: "ok", longDays: 3, peakDays: 0 });
  });

  it("元旦（1/1 星期五）：不請假 1/1～1/3 共 3 天，撞日本年末年始（避開）", () => {
    const p = find(pick(2027, 0), "2027-01-01");
    expect(p).toMatchObject({ end: "2027-01-03", days: 3, leave: 0, rating: "avoid", peakDays: 3 });
    expect(p?.jp.map((h) => h.period.kind)).toContain("yearend");
  });

  it("2027-12-24～2028-01-02：請 4 天連休 10 天，但 2028 年辦公日曆還沒公告 → openEnd", () => {
    const p = find(pick(2027, 4), "2027-12-24");
    expect(p).toMatchObject({ end: "2028-01-02", days: 10, leave: 4, openEnd: true, rating: "avoid" });
    expect(find(pick(2027, 5), "2027-02-04")?.openEnd).toBeFalsy();
  });

  it("勞動節（5/1 六、4/30 補假）：連休 4/30～5/2 剛好撞日本黃金週 → 避開", () => {
    expect(find(pick(2027, 0), "2027-04-30")).toMatchObject({ end: "2027-05-02", days: 3, rating: "avoid" });
  });
});

describe("挑方案的規則", () => {
  it("請的假不超過上限；方案彼此不重疊；連休至少 3 天；每個方案至少含一個平日放假日", () => {
    for (let n = 0; n <= 5; n++) {
      const plans = pick(2027, n);
      for (const p of plans) {
        expect(p.leave).toBeLessThanOrEqual(n);
        expect(p.days).toBeGreaterThanOrEqual(3);
        const weekdayHoliday = [...Array(p.days).keys()].map((i) => addDays(p.start, i)).some((d) => ![0, 6].includes(weekdayOf(d)) && TW_CAL.holidays[d]);
        expect(weekdayHoliday, p.start).toBe(true);
      }
      for (let i = 1; i < plans.length; i++) expect(plans[i].start > plans[i - 1].end).toBe(true);
    }
  });

  it("連休天數 ＝ 休假日 ＋ 請假日；請假日全部是上班日", () => {
    for (const p of ALL) {
      let off = 0;
      for (let d = p.start; d <= p.end; d = addDays(d, 1)) {
        // 2028 年還沒公告：只看週末
        const isOff = d <= TW_CAL.to ? isTwOff(TW_CAL, d) : [0, 6].includes(weekdayOf(d));
        if (p.leaveDates.includes(d)) expect(isOff, d).toBe(false);
        else {
          expect(isOff, d).toBe(true);
          off++;
        }
      }
      expect(off + p.leave).toBe(p.days);
    }
  });

  it("多請假的上限比較高時，最長連休不會變短", () => {
    const longest = (n: number) => Math.max(...pick(2027, n).map((p) => p.days));
    for (let n = 1; n <= 5; n++) expect(longest(n)).toBeGreaterThanOrEqual(longest(n - 1));
  });

  it("2026 剩餘：from＝今天，已經結束的方案不列；還沒結束的留著", () => {
    const rest = pick(2026, 4, "2026-12-10");
    expect(rest.map((p) => p.start)).toEqual(["2026-12-25"]);
    expect(rest[0]).toMatchObject({ end: "2027-01-03", days: 10, leave: 4, rating: "avoid" });
    expect(pick(2026, 0, "2026-12-10").map((p) => [p.start, p.end])).toEqual([["2026-12-25", "2026-12-27"]]);
    // 方案進行到一半（end ≥ today）還算
    expect(pick(2026, 0, "2026-12-26")).toHaveLength(1);
    expect(pick(2026, 0, "2026-12-28")).toHaveLength(0);
  });
});

describe("補班日不算放假", () => {
  // 2027-03-04（四）放假、3/5（五）上班、3/6（六）、3/7（日）週末
  const base: TwCalendar = { from: "2027-03-01", to: "2027-03-31", holidays: { "2027-03-04": "測試節日" }, workdays: {} };

  it("沒補班：四放假、五請 1 天、六日 → 3/4～3/7 連休 4 天只請 1 天", () => {
    const plans = enumeratePlans(base, []);
    expect(plans.find((p) => p.start === "2027-03-04")).toMatchObject({ end: "2027-03-07", days: 4, leave: 1, leaveDates: ["2027-03-05"] });
  });

  it("3/6（六）補班：週六變上班日 → isTwOff 為 false，3/4～3/7 要請 2 天（五、六），連休天數不變", () => {
    const cal: TwCalendar = { ...base, workdays: { "2027-03-06": "補班" } };
    expect(isTwOff(cal, "2027-03-06")).toBe(false);
    expect(isTwOff(cal, "2027-03-07")).toBe(true);
    const plans = enumeratePlans(cal, []);
    const p = plans.find((x) => x.start === "2027-03-04");
    // 四是單獨一塊（五、六上班），日是另一塊：窗口 3/4～3/7 請 2 天
    expect(p).toMatchObject({ end: "2027-03-07", days: 4, leave: 2, leaveDates: ["2027-03-05", "2027-03-06"] });
    expect(plans.some((x) => x.leave === 0)).toBe(false);
    expect(dayInfo(cal, [], "2027-03-06")).toMatchObject({ off: false, workName: "補班" });
  });

  it("補班日落在連假中間時，方案不會把它當成放假：週六補班、前後都放假", () => {
    // 3/4（四）～3/5（五）放假，3/6（六）補班，3/7（日）3/8（一）放假：3/4～3/5 一塊、3/7～3/8 一塊，中間 3/6 要請假
    const cal: TwCalendar = { from: "2027-03-01", to: "2027-03-31", holidays: { "2027-03-04": "A", "2027-03-05": "B", "2027-03-08": "C" }, workdays: { "2027-03-06": "補班" } };
    const p = enumeratePlans(cal, []).find((x) => x.start === "2027-03-04");
    expect(p).toMatchObject({ end: "2027-03-08", days: 5, leave: 1, leaveDates: ["2027-03-06"] });
  });
});

describe("日本人潮期與評等", () => {
  it("2027 年的人潮期：年末年始、黃金週 4/29～5/5、お盆 8/13～16；9/18～20 是一般三連休", () => {
    const kinds = (y: number) => JP.filter((p) => p.start.startsWith(String(y)) || p.end.startsWith(String(y))).map((p) => [p.kind, p.start, p.end]);
    expect(kinds(2027)).toEqual(
      expect.arrayContaining([
        ["gw", "2027-04-29", "2027-05-05"],
        ["obon", "2027-08-13", "2027-08-16"],
        ["long", "2027-09-18", "2027-09-20"],
        ["yearend", "2026-12-29", "2027-01-03"],
        ["yearend", "2027-12-29", "2028-01-03"],
      ]),
    );
  });

  it("2026 年 9/19～9/23 是シルバーウィーク（5 連休）", () => {
    expect(JP.find((p) => p.kind === "silver")).toMatchObject({ start: "2026-09-19", end: "2026-09-23" });
  });

  it("評等：人潮期重疊 2 天以上＝避開；重疊 1 天或一般三連休 2 天以上＝普通；其餘推薦", () => {
    expect(rate(0, 0)).toBe("go");
    expect(rate(0, 1)).toBe("go");
    expect(rate(0, 2)).toBe("ok");
    expect(rate(1, 0)).toBe("ok");
    expect(rate(2, 0)).toBe("avoid");
    expect(rate(6, 3)).toBe("avoid");
  });

  it("春節 2/4～2/10（2027）日本沒有連休 → 推薦；清明、端午、中秋也都是推薦", () => {
    expect(find(pick(2027, 0), "2027-02-04")?.rating).toBe("go");
    expect(find(pick(2027, 0), "2027-04-03")?.rating).toBe("go");
    expect(find(pick(2027, 2), "2027-06-05")?.rating).toBe("go");
    expect(find(pick(2027, 2), "2027-09-11")?.rating).toBe("go");
  });

  it("dayInfo：2027-05-03 台灣上班（星期一）、日本黃金週", () => {
    expect(dayInfo(TW_CAL, JP, "2027-05-03")).toMatchObject({ off: false, twName: null, jpOff: true, unknown: false });
    expect(dayInfo(TW_CAL, JP, "2027-05-03").jp?.kind).toBe("gw");
    expect(dayInfo(TW_CAL, JP, "2028-01-05")).toMatchObject({ unknown: true, off: false });
  });
});
