import { buildGraph, buildPool, eventsFor, type Kind, type Model } from "./crossing";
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
  /** 時空圖上這班對方車的線（AnswerCrossing.lines 的 key；前一天／後一天班表的複本加 ~，不跟同車次的本尊混在一起） */
  key: string;
  /** 事件發生在這班車路線上的哪個位置（跟 route[].pos 同單位：公里） */
  pos: number;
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
/** 這班車路線上有站名的站（含經過站），時空圖的橫軸 */
export interface AnswerRoute {
  name: Name;
  /** 沿這班車的路線累計的里程（公里） */
  pos: number;
  /** 這站時刻表有沒有停 */
  stop: boolean;
  /** 離站分鐘 */
  t: number;
}
export interface CrossingAnswer {
  train: AnswerTrain;
  events: AnswerEvent[];
  /** 比對了幾班車 */
  compared: number;
  /** 時空圖：橫軸（這班車的路線）、對方各車在這條路線上的線（[route 索引, 分鐘]，依行駛順序；只收有事件的車） */
  route: AnswerRoute[];
  lines: Record<string, [number, number][]>;
}

const graph = buildGraph();
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
export const lineKey = (no: string, ghost: boolean) => (ghost ? `${no}~` : no);

/** x 沿路累計里程（含信號站），以及有站名的站組成的 route */
function routeOf(x: Model) {
  const cum: number[] = [0];
  for (let i = 1; i < x.nodes.length; i++) cum.push(cum[i - 1] + (graph.edges.get(x.keys[i - 1])?.len ?? 0));
  const idx = new Map<string, number>();
  const route: AnswerRoute[] = [];
  x.nodes.forEach((code, i) => {
    if (!(code in STATION_NAMES)) return;
    idx.set(code, route.length);
    route.push({ name: stationName(code), pos: r2(cum[i]), stop: x.stop[i], t: r1(x.dep[i]) });
  });
  return { cum, idx, route };
}

/** 時間 t 這班車（x）在路線上的位置（公里）：站與站之間線性插值，停站時停在站上 */
function posAt(x: Model, cum: readonly number[], t: number): number {
  for (let i = 0; i + 1 < x.nodes.length; i++) {
    if (t <= x.arr[i + 1]) {
      const a = x.dep[i];
      const b = x.arr[i + 1];
      return b > a ? cum[i] + Math.min(1, Math.max(0, (t - a) / (b - a))) * (cum[i + 1] - cum[i]) : cum[i + 1];
    }
    if (t <= x.dep[i + 1]) return cum[i + 1];
  }
  return cum.at(-1)!;
}

/** 對方 y 在 x 的路線上的線：只留 y 有停的站、頭尾、與接不起來的地方；站與站之間經過站的時間是線性插值，所以拿掉不影響線的形狀。接不連續（山海線分開走）時只留最長的連續一段 */
function lineOn(y: Model, idx: ReadonlyMap<string, number>): [number, number][] | null {
  const shared: { ri: number; j: number }[] = [];
  y.nodes.forEach((code, j) => {
    const ri = idx.get(code);
    if (ri !== undefined) shared.push({ ri, j });
  });
  if (shared.length < 2) return null;
  let best: typeof shared = [];
  let cur: typeof shared = [];
  for (const s of shared) {
    if (cur.length > 0 && Math.abs(s.ri - cur.at(-1)!.ri) > 1) {
      if (cur.length > best.length) best = cur;
      cur = [];
    }
    cur.push(s);
  }
  if (cur.length > best.length) best = cur;
  if (best.length < 2) return null;
  const pts: [number, number][] = [];
  best.forEach(({ ri, j }, k) => {
    if (!(y.stop[j] || k === 0 || k === best.length - 1)) return;
    pts.push([ri, r1(y.arr[j])]);
    if (y.dep[j] > y.arr[j] + 0.05) pts.push([ri, r1(y.dep[j])]);
  });
  return pts.length >= 2 ? pts : null;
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
  const { cum, idx, route } = routeOf(x);
  const events = eventsFor(x, pool).map<AnswerEvent>((e) => {
    const c = carClass(e.other.cls);
    const at = e.at !== undefined ? x.nodes.indexOf(e.at) : -1;
    return {
      key: lineKey(e.other.no, e.other.ghost),
      pos: r2(at >= 0 ? cum[at] : posAt(x, cum, e.time)),
      kind: e.kind,
      time: e.time,
      ...(e.at !== undefined && { at: stationName(e.at), xStops: e.xStops, yStops: e.yStops }),
      ...(e.between && { between: [stationName(e.between[0]), stationName(e.between[1])] as [Name, Name] }),
      other: { no: e.other.no, cls: e.other.cls, clsName: { zh: c.zh, en: c.en }, rank: c.rank, group: c.group, origin: stationName(e.other.origin), dest: stationName(e.other.dest), ghost: e.other.ghost, delay: e.other.delay },
    };
  });
  const wanted = new Set(events.map((e) => e.key));
  const lines: Record<string, [number, number][]> = {};
  for (const y of pool) {
    const key = lineKey(y.no, y.ghost);
    if (!wanted.has(key) || key in lines || y.end < x.start || y.start > x.end) continue;
    const pts = lineOn(y, idx);
    if (pts) lines[key] = pts;
  }
  return { train: trainSummary(x), events, compared: pool.length, route, lines };
}
