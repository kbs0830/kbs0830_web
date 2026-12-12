// 台灣請假攻略 × 日本連假人潮（2026-12-10）：「請 N 天假，最多可以連休幾天」，並標出那段時間日本是不是連假。
//
// 台灣側：辦公日曆表（lib/tw-calendar.ts，行政院人事行政總處公告）。一天算「休」＝補班日以外的（週六日、有名稱的放假日）。
// 日本側：features/jp-holidays/lib/jp-holidays.ts（祝日法規則，對照內閣府公布日期）＋お盆（8/13～16）＋黃金週（4/29～5/5）。
//
// 算法：一個方案＝一個日期窗口，裡面的上班日全部請假；連休天數 L ＝ 窗口天數，請假天數 k ＝ 窗口裡的上班日數。
// 窗口可以橫跨好幾塊連假（中間的上班日請假），也可以把請的假接在連假前後（12/25 放假、12/24 請 1 天 → 連休 4 天）。
// 只列「至少含一個平日放假日」的方案：不然「請 5 天、連休 9 天」到處都是（週末夾一週），沒有資訊量。
// 請 N 天＝列剛好請滿 N 天的方案（用不完的假一定能接在前後多放）；不用請假的連休另外列。
import { addDays, longWeekends, supportedYear, weekdayOf, type LongWeekend } from "@/features/jp-holidays/lib/jp-holidays";
import type { TwCalendar } from "@/features/leave-planner/lib/tw-calendar";

/** 最多請幾天（頁面的 N 是 0～5） */
export const MAX_LEAVE = 5;
/** 連休至少幾天才列 */
export const MIN_DAYS = 3;

export const isWeekend = (date: string) => [0, 6].includes(weekdayOf(date));

/** 資料範圍外（2028 年以後，辦公日曆還沒公告）：週末當休、平日當上班 */
export const inCalendar = (cal: TwCalendar, date: string) => date >= cal.from && date <= cal.to;

/** 這一天台灣放不放假：補班日不放；有名稱的放假日放；其餘看週末 */
export function isTwOff(cal: TwCalendar, date: string): boolean {
  if (cal.workdays[date]) return false;
  if (cal.holidays[date]) return true;
  return isWeekend(date);
}

const range = (start: string, end: string) => {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
};
const overlapDays = (a0: string, a1: string, b0: string, b1: string) => {
  const s = a0 > b0 ? a0 : b0;
  const e = a1 < b1 ? a1 : b1;
  return s <= e ? range(s, e).length : 0;
};

// ───────── 日本側：人潮期 ─────────

/** peak＝年末年始、黃金週、お盆、シルバーウィーク（機票住宿最貴最擠）；long＝一般的三連休以上 */
export type JpKind = "yearend" | "gw" | "obon" | "silver" | "long";
export interface JpPeriod {
  start: string;
  end: string;
  kind: JpKind;
  /** 日文祝日名（沒有祝日的 お盆 為空） */
  names: string[];
}
export const isPeakKind = (k: JpKind) => k !== "long";

const gwRange = (y: number) => ({ start: `${y}-04-29`, end: `${y}-05-05` });
const obonRange = (y: number) => ({ start: `${y}-08-13`, end: `${y}-08-16` });

/** 跟 [from, to] 有交集的日本人潮期：年末年始、黃金週、お盆、シルバーウィーク（敬老の日＋秋分の日連起來）、其他 3 天以上連休 */
export function jpPeriods(from: string, to: string): JpPeriod[] {
  const y0 = Number(from.slice(0, 4)) - 1;
  const y1 = Number(to.slice(0, 4)) + 1;
  const out: JpPeriod[] = [];
  for (let y = y0; y <= y1; y++) {
    if (!supportedYear(y)) continue;
    const gw = gwRange(y);
    const ob = obonRange(y);
    for (const l of longWeekends(y) as LongWeekend[]) {
      let kind: JpKind = "long";
      let { start, end } = l;
      if (l.yearEnd) kind = "yearend";
      else if (overlapDays(start, end, gw.start, gw.end) > 0) {
        kind = "gw";
        start = start < gw.start ? start : gw.start;
        end = end > gw.end ? end : gw.end;
      } else if (overlapDays(start, end, ob.start, ob.end) > 0) {
        kind = "obon";
        start = start < ob.start ? start : ob.start;
        end = end > ob.end ? end : ob.end;
      } else if (l.names.includes("敬老の日") && l.names.includes("秋分の日")) kind = "silver";
      out.push({ start, end, kind, names: l.names });
    }
    // 黃金週：4/29～5/5 一律當人潮期（祝日不一定連續，例如 2027 年 4/29 是單獨的星期四）。上面已經併進連休的就不重複
    if (!out.some((p) => p.kind === "gw" && overlapDays(p.start, p.end, gw.start, gw.end) > 0)) out.push({ start: gw.start, end: gw.end, kind: "gw", names: [] });
    // お盆：沒跟連休連在一起的話單獨一段
    if (!out.some((p) => p.kind === "obon" && overlapDays(p.start, p.end, ob.start, ob.end) > 0)) out.push({ start: ob.start, end: ob.end, kind: "obon", names: [] });
  }
  return out
    .filter((p) => p.end >= from && p.start <= to)
    .toSorted((a, b) => a.start.localeCompare(b.start))
    .filter((p, i, arr) => arr.findIndex((q) => q.start === p.start && q.end === p.end) === i);
}

// ───────── 方案 ─────────

export type Rating = "go" | "ok" | "avoid";
export interface JpHit {
  period: JpPeriod;
  /** 跟方案重疊的天數 */
  days: number;
}
export interface Plan {
  /** start 當 id */
  id: string;
  start: string;
  end: string;
  /** 連休天數 */
  days: number;
  /** 要請的假（上班日） */
  leave: number;
  leaveDates: string[];
  /** 方案裡的台灣放假日名稱（去重，不含「補假」） */
  twNames: string[];
  /** 裡面有補假 */
  hasMakeup: boolean;
  /** 範圍外（辦公日曆還沒公告的年份）的日子被算進來了 */
  openEnd: boolean;
  jp: JpHit[];
  peakDays: number;
  longDays: number;
  rating: Rating;
}

/**
 * 日本人潮評等（只看日本側，台灣連假本身機票就貴，另外寫在說明裡）：
 * 避開＝跟黃金週／お盆／年末年始／シルバーウィーク重疊 2 天以上；
 * 普通＝重疊 1 天的人潮期，或跟一般三連休重疊 2 天以上；
 * 推薦＝其餘（含只擦到一般三連休 1 天）。
 */
export function rate(peakDays: number, longDays: number): Rating {
  if (peakDays >= 2) return "avoid";
  if (peakDays === 1 || longDays >= 2) return "ok";
  return "go";
}

/** 日曆最後一天之後多算幾天（跨年的連休、加上請假接在後面都要算得完）。畫面的日期表要比這個再多留一週 */
export const CAL_TAIL = 14;

/**
 * 日曆裡所有方案（請假 0～maxLeave 天、連休至少 MIN_DAYS 天、至少含一個平日放假日），不分年份、沒有挑過。
 *
 * 一個方案是一個日期窗口 [start, end]，裡面的上班日全部請假。窗口的頭尾只有兩種：
 *   - 放假日的邊界（前一天是上班日）：不用請假就能接上的連休起點／終點；
 *   - 上班日（要請的假）：請的假接在連假前後，或接到下一塊連假之間——例如 12/25（五）放假，12/24 請 1 天就是 12/24～12/27 連休 4 天。
 * 頭尾是放假日、而它前／後一天也是放假日的窗口一定被更長的窗口蓋掉（多放一天不用請假），所以不列。
 * 以前只列「連續幾塊連假＋中間的上班日」，漏掉「請的假接在連假前後」這種最常見的請法（2026-12-12 實玩回報）。
 */
export function enumeratePlans(cal: TwCalendar, jp: JpPeriod[], maxLeave = MAX_LEAVE): Plan[] {
  const last = addDays(cal.to, CAL_TAIL);
  const days = range(cal.from, last);
  // 範圍外：只有週末算休
  const off = days.map((d) => (inCalendar(cal, d) ? isTwOff(cal, d) : isWeekend(d)));
  const plans: Plan[] = [];
  for (let s = 0; s < days.length; s++) {
    // 前一天放假的話，從前一天開始的窗口一定更長：不從這裡開始
    if (s > 0 && off[s - 1]) continue;
    let leave = 0;
    for (let e = s; e < days.length; e++) {
      if (!off[e]) leave++;
      if (leave > maxLeave) break;
      // 後一天放假的話，窗口多接一天不用請假：不在這裡結束
      if (e + 1 < days.length && off[e + 1]) continue;
      if (e - s + 1 < MIN_DAYS) continue;
      const start = days[s];
      const end = days[e];
      const all = days.slice(s, e + 1);
      const hasWeekdayHoliday = all.some((d) => inCalendar(cal, d) && !isWeekend(d) && cal.holidays[d]);
      if (!hasWeekdayHoliday) continue;
      const leaveDates = all.filter((_, i) => !off[s + i]);
      const names = all.map((d) => cal.holidays[d]).filter(Boolean);
      const hits: JpHit[] = jp.map((period) => ({ period, days: overlapDays(start, end, period.start, period.end) })).filter((h) => h.days > 0);
      const peakDays = hits.filter((h) => isPeakKind(h.period.kind)).reduce((sum, h) => sum + h.days, 0);
      const longDays = hits.filter((h) => !isPeakKind(h.period.kind)).reduce((sum, h) => sum + h.days, 0);
      plans.push({
        id: start,
        start,
        end,
        days: all.length,
        leave: leaveDates.length,
        leaveDates,
        twNames: [...new Set(names.filter((n) => n !== "補假"))],
        hasMakeup: names.includes("補假"),
        openEnd: end > cal.to,
        jp: hits,
        peakDays,
        longDays,
        rating: rate(peakDays, longDays),
      });
    }
  }
  return plans;
}

export interface PickOptions {
  /** 方案開始日的年份 */
  year: number;
  /** 請假天數（0～MAX_LEAVE） */
  leave: number;
  /** 只留這天（含）以後還沒結束、而且要請的假都在這天（含）以後的方案（YYYY-MM-DD，今天）；空字串＝不篩 */
  from?: string;
  /** 最多列幾個 */
  limit?: number;
}

const byBest = (a: Plan, b: Plan) => b.days - a.days || a.leave - b.leave || a.start.localeCompare(b.start);

/** 彼此不重疊地挑：照 byBest 排好的順序，跟已選的重疊就跳過（同一段春節假期只會出現一次最長的那個），回傳照開始日排序 */
function chooseDisjoint(ranked: Plan[], limit: number): Plan[] {
  const chosen: Plan[] = [];
  for (const p of ranked) {
    if (chosen.length >= limit) break;
    if (chosen.some((c) => p.start <= c.end && p.end >= c.start)) continue;
    chosen.push(p);
  }
  return chosen.toSorted((a, b) => a.start.localeCompare(b.start));
}

const inScope = (p: Plan, year: number, from: string) => Number(p.start.slice(0, 4)) === year && (!from || (p.end >= from && p.leaveDates.every((d) => d >= from)));

/**
 * 「請 N 天假」最值得的方案：**剛好請滿 N 天**，連休天數長的優先、同天數取開始日早的；挑到的方案彼此不重疊。
 * 請滿是因為窗口一定能把剩下的假接在前後多放幾天，少請的方案永遠被「同一段再多請幾天」的方案蓋過；
 * 以前用「≤ N」排，請 1 天時第一名是「不用請假」的連休，真正請 1 天的排第三，跟使用者想要的相反。
 * N ＝ 0 就是不用請假的連休。不用請假的連休在請 N ≥ 1 天時另外用 pickFreePlans 列。
 */
export function pickPlans(all: readonly Plan[], { year, leave, from = "", limit = 8 }: PickOptions): Plan[] {
  return chooseDisjoint(all.filter((p) => p.leave === leave && inScope(p, year, from)).toSorted(byBest), limit);
}

/** 不用請假的連休（請 N ≥ 1 天時，跟「請滿 N 天」的方案分開列、標明不用請假） */
export function pickFreePlans(all: readonly Plan[], { year, from = "", limit = 8 }: Omit<PickOptions, "leave">): Plan[] {
  return pickPlans(all, { year, leave: 0, from, limit });
}

// ───────── 每一天的資訊（月曆圖用） ─────────
export interface DayInfo {
  date: string;
  weekday: number;
  /** 台灣放假（補班日以外的週末＋放假日） */
  off: boolean;
  /** 台灣放假日名稱（沒有名稱的週末是 null） */
  twName: string | null;
  /** 補班日名稱 */
  workName: string | null;
  /** 日本人潮期（沒有＝null）；同一天有多段時取最擠的 */
  jp: JpPeriod | null;
  /** 日本當天是不是休息日（週末、祝日、年末年始） */
  jpOff: boolean;
  /** 辦公日曆還沒公告 */
  unknown: boolean;
}

export function dayInfo(cal: TwCalendar, jp: readonly JpPeriod[], date: string): DayInfo {
  const periods = jp.filter((p) => date >= p.start && date <= p.end);
  const best = periods.find((p) => isPeakKind(p.kind)) ?? periods[0] ?? null;
  return {
    date,
    weekday: weekdayOf(date),
    off: inCalendar(cal, date) ? isTwOff(cal, date) : isWeekend(date),
    twName: cal.holidays[date] ?? null,
    workName: cal.workdays[date] ?? null,
    jp: best,
    jpOff: best !== null || isWeekend(date),
    unknown: !inCalendar(cal, date),
  };
}
