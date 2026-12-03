import { NET_LINES, STATION_NAMES, type NetLine } from "./network-data";

// 台鐵交會查詢（2026-12-02）：一班車沿途跟哪些對向列車交會、被誰超車／超過誰，大約幾點幾分、在哪裡。純函式、沒有 React、沒有 I/O。
// 依表定時刻推算，誤點時不準，僅供參考。
//
// 做法：
//  1. 路網（buildGraph）：官方「臺鐵鐵路里程」每條路線各站的公里數 → 相鄰兩站一條邊、長度＝里程差。西部幹線、海線、成追線、東部幹線、南迴線與主要支線都在裡面。
//  2. 列車（expandTrain）：時刻表只有停靠站的時間；停靠站之間沿路網最短路徑補上每個「經過站」的時間（依里程比例，假設兩個停靠站之間速度固定）。
//     山線／海線用資料裡的 Line 欄位擋掉另一條（Line=1 山線不走海線與成追線，Line=2 海線不走山線與成追線）。
//  3. 事件（eventsFor）：兩班車在同一條邊上
//     - 方向相反：用兩車在邊上的位置（0～1）解「位置相等」的時間點＝交會；兩車同一時間都在某站（到站～離站區間重疊）也算交會（會車）。
//       單線區間（內灣、六家、平溪、深澳、集集、沙崙、蘇澳新—蘇澳、南迴線枋寮—臺東）不報「兩站之間」，只報車站：實際上單線只能在車站會車，
//       邊中間算出來的是時刻插值的誤差，改記到有人停靠比較久的那一端車站。
//     - 方向相同：兩個相鄰站的離站順序對調＝超車；超車發生在後車到站時前車還在站（待避）就記在那一站，否則記在兩站之間。
//  距離只用在「經過站的時間怎麼插值」跟「兩車在邊上的位置」，所以里程差一點點只會讓時間差幾十秒。

export type Kind = "cross" | "overtaken" | "overtakes";

export interface RawTrain {
  no: string;
  /** 車種代碼（CarClass） */
  cls: string;
  /** 官方 LineDir：1 順行、2 逆行 */
  dir: number;
  /** 官方 Line：0 不經山海線、1 山線、2 海線、3 成追、4 山海 */
  line: number;
  /** 停靠站 [車站代碼, 到站分鐘, 離站分鐘]；分鐘從當天 0 點算起，過午夜可超過 1440 */
  stops: [string, number, number][];
}

interface Edge {
  a: string;
  b: string;
  len: number;
  /** W 一般、M 山線、S 海線、C 成追線 */
  kind: "W" | "M" | "S" | "C";
  single: boolean;
}

export interface Graph {
  edges: Map<string, Edge>;
  adj: Map<string, { to: string; key: string; len: number; kind: Edge["kind"] }[]>;
}

export const edgeKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

const MOUNTAIN_FROM = 125.3; // 西部幹線里程：竹南
const MOUNTAIN_TO = 205.9; // 3355（成功與彰化之間的小站）

export function buildGraph(lines: readonly NetLine[] = NET_LINES): Graph {
  const edges = new Map<string, Edge>();
  const adj: Graph["adj"] = new Map();
  for (const ln of lines) {
    for (let i = 0; i + 1 < ln.stops.length; i++) {
      const [a, ma] = ln.stops[i];
      const [b, mb] = ln.stops[i + 1];
      const key = edgeKey(a, b);
      if (edges.has(key)) continue; // 山線跟海線都有的 3355–彰化：留先到的那條
      let kind: Edge["kind"] = "W";
      if (ln.id === "west" && ma >= MOUNTAIN_FROM && mb <= MOUNTAIN_TO) kind = "M";
      if (ln.id === "coast") kind = "S";
      if (ln.id === "chengzhui") kind = "C";
      const len = Math.abs(mb - ma);
      edges.set(key, { a, b, len, kind, single: !!ln.single });
      (adj.get(a) ?? adj.set(a, []).get(a)!).push({ to: b, key, len, kind });
      (adj.get(b) ?? adj.set(b, []).get(b)!).push({ to: a, key, len, kind });
    }
  }
  return { edges, adj };
}

const defaultGraph = buildGraph();

function blockedKinds(line: number): ReadonlySet<Edge["kind"]> {
  if (line === 1) return new Set(["S", "C"]);
  if (line === 2) return new Set(["M", "C"]);
  return new Set();
}

/** 兩站之間的最短路徑（站序，含頭尾）；走不通回 null。節點只有幾百個，不用堆積 */
export function shortestPath(g: Graph, from: string, to: string, line = 0): string[] | null {
  if (from === to) return [from];
  if (!g.adj.has(from) || !g.adj.has(to)) return null;
  const block = blockedKinds(line);
  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, string>();
  const todo = new Set<string>([from]);
  while (todo.size > 0) {
    let u = "";
    let best = Infinity;
    for (const c of todo) {
      const d = dist.get(c)!;
      if (d < best) {
        best = d;
        u = c;
      }
    }
    todo.delete(u);
    if (u === to) break;
    for (const e of g.adj.get(u) ?? []) {
      if (block.has(e.kind)) continue;
      const nd = best + e.len;
      if (nd < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, nd);
        prev.set(e.to, u);
        todo.add(e.to);
      }
    }
  }
  if (!prev.has(to)) return null;
  const path = [to];
  while (path[0] !== from) path.unshift(prev.get(path[0])!);
  return path;
}

export interface Model {
  no: string;
  cls: string;
  dir: number;
  line: number;
  /** 沿路每一站（含經過站）的代碼、到站與離站分鐘 */
  nodes: string[];
  arr: number[];
  dep: number[];
  /** 這一站時刻表有沒有停（false＝經過站） */
  stop: boolean[];
  /** 第 i 條邊（nodes[i]→nodes[i+1]）的 key 與方向（1＝代碼小→大） */
  keys: string[];
  sign: (1 | -1)[];
  edgeAt: Map<string, number>;
  start: number;
  end: number;
  /** 套了時間平移的複本（午夜前後的班次用） */
  ghost: boolean;
  /** 套了 TDX 即時誤點（分鐘）；沒有即時資料就是 undefined（照表定） */
  delay?: number;
}

/** 把有停靠站的時刻表補成每一站都有時間的列車；任兩個停靠站之間走不通就回 null（這班車不納入） */
export function expandTrain(raw: RawTrain, g: Graph = defaultGraph): Model | null {
  const nodes: string[] = [];
  const arr: number[] = [];
  const dep: number[] = [];
  const stop: boolean[] = [];
  for (let i = 0; i < raw.stops.length; i++) {
    const [code, a, d] = raw.stops[i];
    if (i > 0) {
      const [pc, , pd] = raw.stops[i - 1];
      if (pc !== code) {
        const path = shortestPath(g, pc, code, raw.line);
        if (!path) return null;
        const lens = path.slice(1).map((c, k) => g.edges.get(edgeKey(path[k], c))!.len);
        const total = lens.reduce((s, v) => s + v, 0);
        let cum = 0;
        for (let k = 1; k < path.length - 1; k++) {
          cum += lens[k - 1];
          const t = total > 0 ? pd + ((a - pd) * cum) / total : pd;
          nodes.push(path[k]);
          arr.push(t);
          dep.push(t);
          stop.push(false);
        }
      } else continue;
    }
    nodes.push(code);
    arr.push(Math.max(a, dep.at(-1) ?? a));
    dep.push(Math.max(d, a, dep.at(-1) ?? d));
    stop.push(true);
  }
  if (nodes.length < 2) return null;
  const keys: string[] = [];
  const sign: (1 | -1)[] = [];
  const edgeAt = new Map<string, number>();
  for (let i = 0; i + 1 < nodes.length; i++) {
    const k = edgeKey(nodes[i], nodes[i + 1]);
    keys.push(k);
    sign.push(nodes[i] < nodes[i + 1] ? 1 : -1);
    if (!edgeAt.has(k)) edgeAt.set(k, i);
  }
  return { no: raw.no, cls: raw.cls, dir: raw.dir, line: raw.line, nodes, arr, dep, stop, keys, sign, edgeAt, start: dep[0], end: arr.at(-1)!, ghost: false };
}

/** 時間平移的複本：昨天跨午夜的班次（-1440）、明天清晨的班次（+1440），讓午夜前後的查詢也看得到對方 */
export function shifted(m: Model, delta: number): Model {
  return { ...m, arr: m.arr.map((t) => t + delta), dep: m.dep.map((t) => t + delta), start: m.start + delta, end: m.end + delta, ghost: true };
}

export interface TraEvent {
  kind: Kind;
  /** 約幾點（分鐘，可超過 1440） */
  time: number;
  /** 剛好在這一站（車站代碼；經過站也算）；沒有就看 between */
  at?: string;
  /** 在兩站之間（依被查詢那班車的行駛順序，兩個都是有站名的車站） */
  between?: [string, string];
  /** 被查詢的那班車在這個地點有沒有停靠（只有 at 才有） */
  xStops?: boolean;
  /** 對方在這個地點有沒有停靠（只有 at 才有） */
  yStops?: boolean;
  other: { no: string; cls: string; origin: string; dest: string; ghost: boolean; delay?: number };
}

const EPS = 1e-6;

/** 這一站有站名嗎（沒有＝信號站，旅客看不到） */
const named = (code: string) => code in STATION_NAMES;

/** 邊 i（nodes[i]→nodes[i+1]）中間的地點：往兩邊找最近的有站名車站 */
function betweenNames(x: Model, i: number): [string, string] {
  let a = i;
  while (a > 0 && !named(x.nodes[a])) a--;
  let b = i + 1;
  while (b < x.nodes.length - 1 && !named(x.nodes[b])) b++;
  return [x.nodes[a], x.nodes[b]];
}

interface Raw {
  kind: Kind;
  time: number;
  node?: number; // x 的第幾站
  edge?: number; // x 的第幾條邊
  yNode?: number;
}

/** 對向：回傳在這條邊上交會的原始事件（邊中間、兩端車站各一） */
function opposite(x: Model, i: number, y: Model, j: number, single: boolean, out: Raw[]) {
  // x: nodes[i] → nodes[i+1]；y: nodes[j] → nodes[j+1]，其中 y.nodes[j]＝x.nodes[i+1]
  const x0 = x.dep[i];
  const x1 = x.arr[i + 1];
  const y0 = y.dep[j];
  const y1 = y.arr[j + 1];
  if (x1 > x0 && y1 > y0) {
    const lo = Math.max(x0, y0);
    const hi = Math.min(x1, y1);
    if (lo <= hi + EPS) {
      const g = (t: number) => (t - x0) / (x1 - x0) - (1 - (t - y0) / (y1 - y0));
      const glo = g(lo);
      const ghi = g(hi);
      if (glo <= EPS && ghi >= -EPS) {
        const t = ghi === glo ? lo : lo + ((-glo) / (ghi - glo)) * (hi - lo);
        if (!single) out.push({ kind: "cross", time: t, edge: i });
        else {
          // 單線只能在車站會車：邊中間算出來的是時刻插值的誤差，記到「有人停比較久」的那一端車站（一樣久就取比較近的）
          const dwellU = x.dep[i] - x.arr[i] + (y.dep[j + 1] - y.arr[j + 1]);
          const dwellV = x.dep[i + 1] - x.arr[i + 1] + (y.dep[j] - y.arr[j]);
          const nearU = (t - x0) / (x1 - x0) < 0.5;
          const atU = Math.abs(dwellU - dwellV) > EPS ? dwellU > dwellV : nearU;
          out.push(atU ? { kind: "cross", time: t, node: i, yNode: j + 1 } : { kind: "cross", time: t, node: i + 1, yNode: j });
        }
      }
    }
  }
  // 兩端的車站：到站～離站的時間區間有重疊＝同一時間都在這一站
  const u = [x.arr[i], x.dep[i], y.arr[j + 1], y.dep[j + 1]] as const; // x 的 nodes[i] ＝ y 的 nodes[j+1]
  const lo1 = Math.max(u[0], u[2]);
  if (lo1 <= Math.min(u[1], u[3]) + EPS) out.push({ kind: "cross", time: lo1, node: i, yNode: j + 1 });
  const v = [x.arr[i + 1], x.dep[i + 1], y.arr[j], y.dep[j]] as const;
  const lo2 = Math.max(v[0], v[2]);
  if (lo2 <= Math.min(v[1], v[3]) + EPS) out.push({ kind: "cross", time: lo2, node: i + 1, yNode: j });
}

/** 同向：兩個相鄰站的離站順序對調＝超車 */
function same(x: Model, i: number, y: Model, j: number, out: Raw[]) {
  const sP = y.dep[j] - x.dep[i];
  const sS = y.dep[j + 1] - x.dep[i + 1];
  const edgeMid = (a: Model, ai: number, b: Model, bi: number) => {
    // a 先走、b 後走（在 P 站），b 在邊的終點比 a 早到：位置相等的時間
    const a0 = a.dep[ai];
    const a1 = a.arr[ai + 1];
    const b0 = b.dep[bi];
    const b1 = b.arr[bi + 1];
    if (a1 <= a0 || b1 <= b0) return b0;
    const g = (t: number) => (t - a0) / (a1 - a0) - (t - b0) / (b1 - b0);
    const lo = Math.max(a0, b0);
    const hi = Math.min(a1, b1);
    const glo = g(lo);
    const ghi = g(hi);
    return ghi === glo ? lo : lo + ((-glo) / (ghi - glo)) * (hi - lo);
  };
  if (sP > EPS && sS < -EPS) {
    // y 超過 x：y 到 S 站時 x 還在站（待避）→ 記在 S 站；否則在兩站之間
    if (y.arr[j + 1] >= x.arr[i + 1] - EPS) out.push({ kind: "overtaken", time: y.arr[j + 1], node: i + 1, yNode: j + 1 });
    else out.push({ kind: "overtaken", time: edgeMid(x, i, y, j), edge: i });
  } else if (sP < -EPS && sS > EPS) {
    if (x.arr[i + 1] >= y.arr[j + 1] - EPS) out.push({ kind: "overtakes", time: x.arr[i + 1], node: i + 1, yNode: j + 1 });
    else out.push({ kind: "overtakes", time: edgeMid(y, j, x, i), edge: i });
  }
}

/** 同一個車次在同一個方向的事件合併：時間差 1.5 分鐘內視為同一個，車站事件優先 */
function dedupe(list: Raw[]): Raw[] {
  const sorted = list.toSorted((a, b) => a.time - b.time || (a.node === undefined ? 1 : 0) - (b.node === undefined ? 1 : 0));
  const kept: Raw[] = [];
  for (const e of sorted) {
    const dup = kept.find((k) => k.kind === e.kind && Math.abs(k.time - e.time) <= 1.5 && (k.node === undefined || e.node === undefined || x_same(k, e)));
    if (!dup) kept.push(e);
    else if (dup.node === undefined && e.node !== undefined) kept[kept.indexOf(dup)] = e;
  }
  return kept;
}
const x_same = (a: Raw, b: Raw) => a.node === b.node;

/**
 * 這班車（x）沿途跟 pool 裡每一班車的交會與超車，依時間排序。
 * pool 不用先濾掉 x 自己（同車次會略過）；午夜前後的複本由呼叫端用 shifted() 加進 pool。
 */
export function eventsFor(x: Model, pool: readonly Model[], g: Graph = defaultGraph): TraEvent[] {
  const result: TraEvent[] = [];
  for (const y of pool) {
    if (y.no === x.no) continue;
    if (y.end < x.start || y.start > x.end) continue;
    const raws: Raw[] = [];
    for (let i = 0; i + 1 < x.nodes.length; i++) {
      const j = y.edgeAt.get(x.keys[i]);
      if (j === undefined) continue;
      if (x.sign[i] !== y.sign[j]) opposite(x, i, y, j, g.edges.get(x.keys[i])?.single ?? false, raws);
      else same(x, i, y, j, raws);
    }
    const origin = y.nodes[0];
    const dest = y.nodes.at(-1)!;
    for (const r of dedupe(raws)) {
      if (r.time < x.start - EPS || r.time > x.end + EPS) continue;
      const other = { no: y.no, cls: y.cls, origin, dest, ghost: y.ghost, delay: y.delay };
      if (r.node !== undefined) {
        result.push({ kind: r.kind, time: r.time, at: x.nodes[r.node], xStops: x.stop[r.node], yStops: y.stop[r.yNode!], other });
      } else {
        result.push({ kind: r.kind, time: r.time, between: betweenNames(x, r.edge!), other });
      }
    }
  }
  return result.toSorted((a, b) => a.time - b.time || a.other.no.localeCompare(b.other.no));
}

/** x 的對手池：當天所有班次，再加上平移 ±1440 後跟 x 的行駛時間有重疊的複本 */
export function buildPool(models: readonly Model[], x: Model): Model[] {
  const pool: Model[] = [];
  for (const m of models) {
    pool.push(m);
    if (m.end - 1440 >= x.start && m.start - 1440 <= x.end) pool.push(shifted(m, -1440));
    if (m.end + 1440 >= x.start && m.start + 1440 <= x.end) pool.push(shifted(m, 1440));
  }
  return pool;
}
