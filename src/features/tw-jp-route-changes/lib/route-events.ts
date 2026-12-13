import type { WeeklySnapshot } from "@scripts/lib/air-weekly.js";
import { routeChanges } from "@scripts/lib/route-changes.js";
import { AIRPORT_ZH } from "@scripts/lib/airport-zh.js";
import { mdOf, type ChangeKind } from "./kinds";
import { airlineOf } from "@/features/airport-distance/lib/route-flights";
import raw from "../../../../public/air-schedule/tw-jp-weekly.json";

// 台日直飛航線變化（2026-12-13，12/10 工具盤點 N5）：把 public/air-schedule/tw-jp-weekly.json（每週快照，scripts/build-air-schedule.mjs 從交通部 TDX 航空表定整理）
// 交給 scripts/lib/route-changes.js 算出「哪一週開始新開、停飛、班次變多變少」，這裡再把去程、回程合成一筆、補上中文名稱。
// 這是「班表裡排好的未來變化」不是已發生的歷史：目前只有一份快照，所以沒有「第一次發現日」；之後快照累積了再補。
// 沒排到的週（高雄、松山、台中、台南到 2027-02-28、部分航空公司更早）資料是 null，不當停飛，頁面另外講清楚。

export const TW_AIRPORTS = ["TPE", "TSA", "KHH", "RMQ", "TNN"] as const;
export type TwAirport = (typeof TW_AIRPORTS)[number];

const snapshot = raw as unknown as WeeklySnapshot;

export type Side = { before: number; after: number; codes: string[] };
export type RouteEvent = {
  id: string;
  kind: ChangeKind;
  /** 台灣端、日本端機場代碼 */
  tw: string;
  jp: string;
  airline: string;
  airlineName: string;
  /** 變化開始的那一週（週一，YYYY-MM-DD） */
  week: string;
  /** 去程（台灣→日本）、回程；只有一個方向有變化時另一個是 null */
  out: Side | null;
  back: Side | null;
  /** 開航且整條航線以前沒有任何航空公司在飛（不是多一家來飛） */
  newRoute: boolean;
  /** 開航但以前飛過（復航） */
  resumed: boolean;
  /** 每週單向班次差（去程為主，沒有去程用回程）；排序用 */
  delta: number;
};

export const airportZh = (code: string): string => (AIRPORT_ZH as Record<string, string>)[code] ?? code;
const TW_ZH: Record<string, string> = { TPE: "桃園", TSA: "松山", KHH: "高雄", RMQ: "台中", TNN: "台南" };
export const twAirportZh = (code: string): string => TW_ZH[code] ?? airportZh(code);

/** 把兩個方向的事件合成一筆（同航空公司、同日本機場、同類型、同一週） */
export function buildEvents(snap: WeeklySnapshot): RouteEvent[] {
  const twSet = new Set<string>(TW_AIRPORTS);
  const by = new Map<string, RouteEvent>();
  for (const e of routeChanges([snap])) {
    const outbound = twSet.has(e.from);
    const tw = outbound ? e.from : e.to;
    const jp = outbound ? e.to : e.from;
    const id = `${tw}-${jp}-${e.airline}-${e.type}-${e.week}`;
    const side: Side = { before: e.before, after: e.after, codes: e.codes };
    const cur =
      by.get(id) ??
      ({
        id,
        kind: e.type,
        tw,
        jp,
        airline: e.airline,
        airlineName: airlineOf(`${e.airline}0`) ?? e.airline,
        week: e.week,
        out: null,
        back: null,
        newRoute: false,
        resumed: false,
        delta: 0,
      } satisfies RouteEvent);
    if (outbound) cur.out = side;
    else cur.back = side;
    cur.newRoute ||= e.newRoute;
    cur.resumed ||= e.resumed;
    by.set(id, cur);
  }
  return [...by.values()]
    .map((e) => {
      const s = e.out ?? e.back!;
      return { ...e, delta: s.after - s.before };
    })
    .toSorted((a, b) => a.week.localeCompare(b.week) || a.tw.localeCompare(b.tw) || a.jp.localeCompare(b.jp) || a.airline.localeCompare(b.airline));
}

export type Coverage = { airport: string; to: string }[];

export type RouteChangesData = {
  events: RouteEvent[];
  /** 快照涵蓋的每一週（週一） */
  weeks: string[];
  /** 快照建立日、TDX 更新日 */
  builtAt: string;
  tdxUpdated: string;
  /** 表定排到哪一天（桃園航線） */
  coverTo: string;
  /** 比較早就沒排的台灣機場：機場 → 資料到哪天 */
  airportTo: Coverage;
  /** 事件裡出現的日本機場、台灣機場（篩選用，依事件數多到少） */
  jpAirports: string[];
  twAirports: string[];
};

export function routeChangesData(snap: WeeklySnapshot = snapshot): RouteChangesData {
  const events = buildEvents(snap);
  const count = (pick: (e: RouteEvent) => string) => {
    const m = new Map<string, number>();
    for (const e of events) m.set(pick(e), (m.get(pick(e)) ?? 0) + 1);
    return [...m].toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
  };
  return {
    events,
    weeks: snap.weeks,
    builtAt: snap.builtAt,
    tdxUpdated: snap.tdxUpdated,
    coverTo: snap.coverTo,
    airportTo: Object.entries(snap.airportTo ?? {})
      .filter(([, to]) => to < snap.coverTo)
      .map(([airport, to]) => ({ airport, to }))
      .toSorted((a, b) => a.airport.localeCompare(b.airport)),
    jpAirports: count((e) => e.jp),
    twAirports: TW_AIRPORTS.filter((a) => events.some((e) => e.tw === a)),
  };
}

/** 一筆事件的一句白話：「星宇航空 高雄⇄神戶：12/28 那週起新開，每週 7 班」 */
export function describeEvent(e: RouteEvent): string {
  const route = `${twAirportZh(e.tw)}⇄${airportZh(e.jp)}`;
  const s = e.out ?? e.back!;
  const when = `${mdOf(e.week)} 那週起`;
  const asym = e.out && e.back && (e.out.before !== e.back.before || e.out.after !== e.back.after);
  const tail = asym ? `（去程 ${e.out!.before}→${e.out!.after}、回程 ${e.back!.before}→${e.back!.after}）` : "";
  const oneWay = e.out && !e.back ? "（只有去程有變）" : !e.out && e.back ? "（只有回程有變）" : "";
  switch (e.kind) {
    case "start":
      return `${e.airlineName} ${route}：${when}${e.resumed ? "復航" : e.newRoute ? "新開航線" : "新開"}，每週 ${s.after} 班${tail}${oneWay}`;
    case "stop":
      return `${e.airlineName} ${route}：${when}沒有班次（原本每週 ${s.before} 班）${tail}${oneWay}`;
    case "increase":
      return `${e.airlineName} ${route}：${when}每週 ${s.before} → ${s.after} 班${tail}${oneWay}`;
    case "decrease":
      return `${e.airlineName} ${route}：${when}每週 ${s.before} → ${s.after} 班${tail}${oneWay}`;
  }
}
