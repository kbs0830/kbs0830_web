import raw from "../../../../public/air-schedule/tw-jp.json";
import { AIR_SCHEDULE_UPDATED, AIR_SCHEDULE_WINDOW_TO } from "@/features/airport-distance/lib/air-schedule";
import { flightKey, type ParsedFlight } from "@/features/flight-number/lib/normalize";
import { utcOffset, zoneOf } from "@/features/flight-number/lib/airports";
import { flightMinutes, zoneToday } from "@/features/flight-number/lib/times";

// 班號 → 表定班次（2026-12-10，新功能「班號查詢」）。
// 資料＝public/air-schedule/tw-jp.json（scripts/build-air-schedule.mjs 每週從交通部 TDX「航空 國際航線班表」整理的；網站只讀檔、不打 API）。
// 跟 features/airport-distance/lib/air-schedule.ts（航線頁用，依「航線」查）讀同一份，這裡改成依「班號」查，
// 而且**保留每一段班表期間**（那邊把同班號的時間合併成「最常見的」，這裡要照期間列：CI2131 十二月中旬起換了三種抵達時間）。
// 只有台灣⇄日本的直飛；沒有的班號不猜（呼叫端再去找小港看板的記錄）。

type RawRow = { f: string; a: string; dep: string; arr: string; w: number[]; n: number; cs: string[]; from: string; to: string };
const data = raw as { generated: string; windowDays: number; routes: Record<string, RawRow[]> };

/** 同一個班號在一條航線上的一段班表期間（TDX 一列） */
export type Period = { dep: string; arr: string; days: boolean[]; n: number; from: string; to: string };

/** 一個營運班號在一條航線上的班次（單向：from → to） */
export type Leg = {
  /** 營運班號（TDX 寫法，例 BR106、GK018） */
  code: string;
  key: string;
  /** 營運航空公司的 IATA 代碼 */
  airline: string;
  from: string;
  to: string;
  periods: Period[];
  /** 週一～週日有沒有飛（所有期間合併） */
  days: boolean[];
  /** 每週平均幾班（班表視窗 28 天的起飛次數 ÷ 4） */
  perWeek: number;
  codeshares: string[];
  /** 班表有效期間（所有期間的最早起日、最晚迄日） */
  validFrom: string;
  validTo: string;
  /** 飛行時間（分鐘）：最常出現的那一段期間算出來的 */
  minutes: number;
};

/** 查到的一筆：via＝訪客查的是共掛班號（行銷班號）時，那個班號的原樣寫法；營運班號本身是 null */
export type Hit = { leg: Leg; via: string | null };

function buildLegs(): Leg[] {
  const legs: Leg[] = [];
  for (const [route, rows] of Object.entries(data.routes)) {
    const [from, to] = route.split("-");
    const by = new Map<string, RawRow[]>();
    for (const r of rows) by.set(r.f, [...(by.get(r.f) ?? []), r]);
    for (const [code, list] of by) {
      const periods: Period[] = list
        .map((r) => ({ dep: r.dep, arr: r.arr, days: r.w.map((x) => x === 1), n: r.n, from: r.from, to: r.to }))
        .toSorted((a, b) => a.from.localeCompare(b.from) || a.dep.localeCompare(b.dep));
      const main = periods.toSorted((a, b) => b.n - a.n)[0];
      const total = list.reduce((s, r) => s + r.n, 0);
      legs.push({
        code,
        key: flightKey(code),
        airline: list[0].a,
        from,
        to,
        periods,
        days: Array.from({ length: 7 }, (_, i) => periods.some((p) => p.days[i])),
        perWeek: Math.round((total * 7) / data.windowDays),
        codeshares: [...new Set(list.flatMap((r) => r.cs))].toSorted(),
        validFrom: periods.map((p) => p.from).toSorted()[0],
        validTo: periods.map((p) => p.to).toSorted().at(-1)!,
        minutes: flightMinutes(main.dep, main.arr, utcOffset(from), utcOffset(to)),
      });
    }
  }
  return legs.toSorted((a, b) => a.periods[0].dep.localeCompare(b.periods[0].dep) || a.code.localeCompare(b.code));
}

const LEGS = buildLegs();

// 索引：鍵 → 命中。營運班號先放；共掛班號（NH5802 這種行銷班號）指到營運的那一班
const INDEX = new Map<string, Hit[]>();
for (const leg of LEGS) INDEX.set(leg.key, [...(INDEX.get(leg.key) ?? []), { leg, via: null }]);
for (const leg of LEGS) {
  for (const cs of leg.codeshares) {
    const k = flightKey(cs);
    const have = INDEX.get(k) ?? [];
    if (have.some((h) => h.leg === leg)) continue; // 同一班的營運班號跟共掛班號相同（表定裡有這種資料）：留營運那筆
    INDEX.set(k, [...have, { leg, via: cs }]);
  }
}

/** 全部表定班次（測試與統計用） */
export const allLegs = (): readonly Leg[] => LEGS;

/** 這個班號（鍵）的表定班次；沒有回 []。營運班號排在共掛班號前面 */
export const findScheduled = (key: string): Hit[] => (INDEX.get(key) ?? []).toSorted((a, b) => Number(a.via !== null) - Number(b.via !== null));

/** 同一條航線（單向）的其他營運班號，依起飛時間 */
export const routeSiblings = (from: string, to: string, exceptKey: string): Leg[] => LEGS.filter((l) => l.from === from && l.to === to && l.key !== exceptKey);

export type Suggestion = { key: string; code: string; airline: string; from: string; to: string; dep: string };
const suggestionOf = (key: string, hit: Hit): Suggestion => ({ key, code: hit.via ?? hit.leg.code, airline: hit.via ? hit.via.slice(0, 2) : hit.leg.airline, from: hit.leg.from, to: hit.leg.to, dep: hit.leg.periods[0].dep });

/**
 * 查不到時的相近班號：同一家航空公司裡數字最接近的（回程班號通常差 1：CI110 去、CI111 回），最多 limit 個。
 * 只比營運班號與這家公司的共掛班號；航空公司在表定裡完全沒有就回 []
 */
export function suggestSimilar(p: ParsedFlight, limit = 4): Suggestion[] {
  const out: { n: number; s: Suggestion }[] = [];
  const seen = new Set<string>();
  for (const [key, hits] of INDEX) {
    const m = key.match(/^([A-Z0-9]{2})(\d{1,4})/);
    if (!m || m[1] !== p.airline || key === p.key || seen.has(key)) continue;
    seen.add(key);
    out.push({ n: Math.abs(Number(m[2]) - p.num), s: suggestionOf(key, findScheduled(key)[0] ?? hits[0]) });
  }
  return out.toSorted((a, b) => a.n - b.n || a.s.key.localeCompare(b.s.key)).slice(0, limit).map((x) => x.s);
}

/** 今天這班有沒有排（表定）：flies＝今天有；off＝班表期間內但今天不是它飛的星期；outside＝今天不在班表期間內。用起飛機場的當地日期判斷 */
export function scheduledToday(leg: Leg, now: number): { state: "flies" | "off" | "outside"; period: Period | null; date: string; weekday: number } {
  const { date, weekday } = zoneToday(now, zoneOf(leg.from));
  const inRange = leg.periods.filter((p) => date >= p.from && date <= p.to);
  if (inRange.length === 0) return { state: "outside", period: null, date, weekday };
  const hit = inRange.find((p) => p.days[weekday]);
  return hit ? { state: "flies", period: hit, date, weekday } : { state: "off", period: null, date, weekday };
}

/** 資料涵蓋範圍（頁面說明、測試、回報用） */
export function coverage() {
  const operating = new Set(LEGS.map((l) => l.key));
  const all = new Set(INDEX.keys());
  const airports = new Set(LEGS.flatMap((l) => [l.from, l.to]));
  return { operating: operating.size, searchable: all.size, airports: airports.size, routes: Object.keys(data.routes).length, airlines: new Set(LEGS.map((l) => l.airline)).size, generated: AIR_SCHEDULE_UPDATED, windowTo: AIR_SCHEDULE_WINDOW_TO };
}
