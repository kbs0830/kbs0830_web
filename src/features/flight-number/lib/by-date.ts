import { allLegs, type Leg, type Period } from "@/features/flight-number/lib/schedule";
import { AIRPORTS, utcOffset } from "@/features/flight-number/lib/airports";
import { arrivalDayShift, flightMinutes, weekdayOf } from "@/features/flight-number/lib/times";

// 「選日期看當天班表」（2026-12-17，麻糬第二份報告 F-06 的靜態版）。
// 用同一份台日直飛表定（public/air-schedule/tw-jp.json）：某一天＝「那天的星期幾」落在哪一段班表期間內、那段期間週幾飛。
// 這是表定、不是即時狀態：臨時取消、加班、時間調整都看不到；日期在班表涵蓋期間之外就不給（不猜）。
// 日期一律當「起飛機場的當地日期」（表定的起訖日是這樣寫的）。星期換算用 UTC 日期運算，不用 Temporal／時區，瀏覽器伺服器結果一致。

export type DayFlight = { leg: Leg; period: Period; dep: string; arr: string; /** 抵達當地日期比起飛晚幾天（0 或 1） */ shift: number };

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 合法的 YYYY-MM-DD（真的存在的日期）才回傳，否則 null */
export function parseDate(s: string | null | undefined): string | null {
  const m = s?.match(DATE_RE);
  if (!m) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : s;
}

/** 班表涵蓋的日期範圍（所有班次所有期間的最早起日～最晚迄日） */
export function scheduleRange(): { from: string; to: string } {
  const all = allLegs().flatMap((l) => l.periods);
  return { from: all.map((p) => p.from).toSorted()[0], to: all.map((p) => p.to).toSorted().at(-1)! };
}

export type DateCheck = { state: "ok" } | { state: "before" | "after"; limit: string };
export function checkRange(date: string, range = scheduleRange()): DateCheck {
  if (date < range.from) return { state: "before", limit: range.from };
  if (date > range.to) return { state: "after", limit: range.to };
  return { state: "ok" };
}

/** 那天（起飛機場當地日期）、從 from 出發、到 to（空字串＝不限）的表定班次，依起飛時間。日期不在涵蓋範圍內回 [] */
export function flightsOn(date: string, from: string, to = ""): DayFlight[] {
  const weekday = weekdayOf(date);
  const out: DayFlight[] = [];
  for (const leg of allLegs()) {
    if (leg.from !== from || (to && leg.to !== to)) continue;
    for (const period of leg.periods) {
      if (date < period.from || date > period.to || !period.days[weekday]) continue;
      const fo = utcOffset(leg.from);
      const tOff = utcOffset(leg.to);
      const minutes = flightMinutes(period.dep, period.arr, fo, tOff);
      out.push({ leg, period, dep: period.dep, arr: period.arr, shift: arrivalDayShift(period.dep, minutes, fo, tOff) });
    }
  }
  return out.toSorted((a, b) => a.dep.localeCompare(b.dep) || a.leg.code.localeCompare(b.leg.code));
}

/** 這條單向航線在班表裡有沒有（有的話才值得說「那天沒班」；沒有就說「表定沒有直飛」） */
export const hasRoute = (from: string, to: string): boolean => !to || allLegs().some((l) => l.from === from && l.to === to);

const ZH_DAY = ["一", "二", "三", "四", "五", "六", "日"];
const EN_DAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const EN_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 「12/24（四）」／"Thu, Dec 24" */
export function dateLabel(date: string, en: boolean): string {
  const [, m, d] = date.split("-").map(Number);
  const w = weekdayOf(date);
  return en ? `${EN_DAY[w]}, ${EN_MON[m - 1]} ${d}` : `${m}/${d}（${ZH_DAY[w]}）`;
}
/** 「1 月 3 日」／"Jan 3"（講班表只到哪天用） */
export function dayLong(date: string, en: boolean): string {
  const [, m, d] = date.split("-").map(Number);
  return en ? `${EN_MON[m - 1]} ${d}` : `${m} 月 ${d} 日`;
}

/** 選單用的機場：台灣在前，各自依代碼；只列班表裡真的出現過的機場 */
export function airportChoices(side: "from" | "to"): string[] {
  const set = new Set(allLegs().map((l) => l[side]));
  return [...set].toSorted((a, b) => Number(AIRPORTS[a]?.tz !== "Asia/Taipei") - Number(AIRPORTS[b]?.tz !== "Asia/Taipei") || a.localeCompare(b));
}
