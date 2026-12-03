import { buildPool, eventsFor, type Kind, type Model } from "./crossing";
import { carClass } from "./car-class";
import { STATION_NAMES } from "./network-data";

// 交會查詢的回答（2026-12-02）：把 eventsFor 的結果加上站名、車種，整理成 API 回給畫面的 JSON。純函式。

export interface Name {
  zh: string;
  en: string;
}
export interface AnswerEvent {
  kind: Kind;
  /** 分鐘，可超過 1440 */
  time: number;
  at?: Name;
  between?: [Name, Name];
  xStops?: boolean;
  yStops?: boolean;
  other: { no: string; cls: string; clsName: Name; rank: number; group: string; origin: Name; dest: Name; ghost: boolean; /** 套用的即時誤點分鐘；undefined＝照表定 */ delay?: number };
}
export interface AnswerTrain {
  no: string;
  cls: string;
  clsName: Name;
  group: string;
  origin: Name;
  dest: Name;
  start: number;
  end: number;
  /** 停靠站與時間（分鐘） */
  stops: { name: Name; arr: number; dep: number }[];
  /** 這班車套用的即時誤點分鐘；undefined＝照表定 */
  delay?: number;
}
export interface CrossingAnswer {
  train: AnswerTrain;
  events: AnswerEvent[];
  /** 比對了幾班車 */
  compared: number;
}

export const stationName = (code: string): Name => {
  const n = STATION_NAMES[code];
  return n ? { zh: n[0], en: n[1] } : { zh: `信號站 ${code}`, en: `Signal ${code}` };
};

export function trainSummary(m: Model): AnswerTrain {
  const c = carClass(m.cls);
  return {
    no: m.no,
    cls: m.cls,
    clsName: { zh: c.zh, en: c.en },
    group: c.group,
    origin: stationName(m.nodes[0]),
    dest: stationName(m.nodes.at(-1)!),
    start: m.start,
    end: m.end,
    delay: m.delay,
    stops: m.nodes.flatMap((code, i) => (m.stop[i] ? [{ name: stationName(code), arr: m.arr[i], dep: m.dep[i] }] : [])),
  };
}

export function answerCrossing(models: readonly Model[], no: string): CrossingAnswer | null {
  const x = models.find((m) => m.no === no);
  if (!x) return null;
  const pool = buildPool(models, x);
  const events = eventsFor(x, pool).map<AnswerEvent>((e) => {
    const c = carClass(e.other.cls);
    return {
      kind: e.kind,
      time: e.time,
      ...(e.at !== undefined && { at: stationName(e.at), xStops: e.xStops, yStops: e.yStops }),
      ...(e.between && { between: [stationName(e.between[0]), stationName(e.between[1])] as [Name, Name] }),
      other: { no: e.other.no, cls: e.other.cls, clsName: { zh: c.zh, en: c.en }, rank: c.rank, group: c.group, origin: stationName(e.other.origin), dest: stationName(e.other.dest), ghost: e.other.ghost, delay: e.other.delay },
    };
  });
  return { train: trainSummary(x), events, compared: pool.length };
}
