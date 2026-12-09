import type { Model } from "./crossing";
import { carClass } from "./car-class";
import { stationName, type Name } from "./crossing-answer";
import { applyDelay, type LiveBoard } from "./live-model";
import { STATION_NAMES } from "./network-data";

// 台鐵即時誤點頁的回答（2026-12-03）：把 TDX 看板跟當天班表合起來。純函式，API 回的 JSON 就是這些。
// 三種問法：一班車（目前在哪、誤點幾分、沿途預計時間）、一個車站（接下來的車與預計時間）、全線誤點清單。
// 預計時間＝表定＋目前誤點分鐘（這是推算：趕點、再延誤都沒反映）。

export interface RunningTrain {
  no: string;
  cls: string;
  clsName: Name;
  rank: number;
  group: string;
  dest: Name;
  origin: Name;
  /** 目前所在（或剛離開）的站 */
  at: Name;
  status: 0 | 1 | 2;
  delay: number;
  /** 下一個停靠站與預計到站分鐘（0 點起）；已到終點為 undefined */
  next?: { name: Name; eta: number };
}

/** 表定的下一個停靠站（在 live 站之後、有停）。m 是已套用誤點的 model，l 是 live 位置 index */
function nextStop(m: Model, k: number, status: 0 | 1 | 2): { name: Name; eta: number } | undefined {
  const from = status === 2 ? k + 1 : k; // 還沒離站：這一站（進站中）算下一個
  for (let i = from; i < m.nodes.length; i++) if (m.stop[i]) return { name: stationName(m.nodes[i]), eta: m.arr[i] };
  return undefined;
}

/** 全線正在跑的車（看板有、班表有、位置對得上）。nowMin＝台灣今天 0 點起的分鐘 */
export function runningTrains(models: readonly Model[], board: LiveBoard, nowMin: number): RunningTrain[] {
  const out: RunningTrain[] = [];
  for (const base of models) {
    const l = board.byNo.get(base.no);
    if (!l) continue;
    const m = applyDelay(base, l, nowMin);
    if (!m) continue;
    const k = m.nodes.indexOf(l.station);
    const c = carClass(m.cls);
    const next = nextStop(m, k, l.status);
    out.push({
      no: m.no,
      cls: m.cls,
      clsName: { zh: c.zh, en: c.en },
      rank: c.rank,
      group: c.group,
      origin: stationName(m.nodes[0]),
      dest: stationName(m.nodes.at(-1)!),
      at: stationName(l.station),
      status: l.status,
      delay: l.delay,
      ...(next && { next }),
    });
  }
  return out;
}

export interface TrainLive {
  running: RunningTrain | null;
  /** 沿途停靠站：表定與預計（沒有即時資料時 est＝表定） */
  stops: { name: Name; sched: number; est: number; passed: boolean }[];
}

/** 一班車的即時狀態。base 是原始（未套誤點）的 model */
export function trainLive(base: Model, board: LiveBoard | null, nowMin: number): TrainLive {
  const l = board?.byNo.get(base.no);
  const m = l ? applyDelay(base, l, nowMin) : null;
  const k = m && l ? m.nodes.indexOf(l.station) : -1;
  const running = m && l ? (runningTrains([base], board!, nowMin)[0] ?? null) : null;
  const stops = base.nodes.flatMap((code, i) =>
    base.stop[i]
      ? [{ name: stationName(code), sched: base.dep[i], est: (m ?? base).dep[i], passed: k >= 0 && (l!.status === 2 ? i <= k : i < k) }]
      : [],
  );
  return { running, stops };
}

export interface BoardRow {
  no: string;
  cls: string;
  clsName: Name;
  rank: number;
  group: string;
  dest: Name;
  /** 表定離站（分鐘）、預計離站（分鐘）、誤點分鐘（沒即時資料＝undefined） */
  sched: number;
  est: number;
  delay?: number;
  /** 終點站就是這一站（只下車） */
  terminal: boolean;
}

/** 某站接下來的車：預計離站時間在 [nowMin - 2, nowMin + windowMin] 內、且有停。依預計時間排序 */
export function stationBoard(models: readonly Model[], board: LiveBoard | null, code: string, nowMin: number, windowMin = 90): BoardRow[] {
  if (!(code in STATION_NAMES)) return [];
  const rows: BoardRow[] = [];
  for (const base of models) {
    const i = base.nodes.indexOf(code);
    if (i < 0 || !base.stop[i]) continue;
    const l = board?.byNo.get(base.no);
    const m = l ? applyDelay(base, l, nowMin) : null;
    const k = m && l ? m.nodes.indexOf(l.station) : -1;
    // 這班車已經離開這一站就不列（有即時位置時用位置判斷，否則用時間）
    if (m && l && (l.status === 2 ? k >= i : k > i)) continue;
    const t = m ? m.dep[i] : base.dep[i];
    const terminal = i === base.nodes.length - 1;
    const at = terminal ? (m ?? base).arr[i] : t;
    if (at < nowMin - 2 || at > nowMin + windowMin) continue;
    const c = carClass(base.cls);
    rows.push({ no: base.no, cls: base.cls, clsName: { zh: c.zh, en: c.en }, rank: c.rank, group: c.group, dest: stationName(base.nodes.at(-1)!), sched: terminal ? base.arr[i] : base.dep[i], est: at, delay: m?.delay, terminal });
  }
  return rows.toSorted((a, b) => a.est - b.est || a.no.localeCompare(b.no));
}
