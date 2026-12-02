import { analyzeTrain, buildBaselines, overtakesOf, runsOn, timeAt, type Train } from "./overtaking";

// 高鐵交會查詢（2026-12-02）：一班車沿途會跟哪些對向列車交會、同向會被誰超過／超過誰，大約幾點幾分、在哪裡。純函式、沒有 React。
// 依表定時刻推算，誤點時會不準。
// 距離：沒有取得官方各站里程（鐵道局「高鐵沿線里程座標」CSV 被網站防護擋掉），所以用「各站之間最短行駛分鐘」當距離的替身（chainage），
// 位置在兩個停靠站之間用出發時間做線性插值；車速不一定固定、停站時間也沒建模，所以時間是「約」。

/** 各站的累計距離替身（站序 0＝南港，單位：分鐘）：相鄰兩站之間所有班次裡最短的「出發到出發」分鐘，由南港累加 */
export function buildChainage(trains: readonly Train[], stationCount = 12): number[] {
  const adj = new Array<number>(stationCount - 1).fill(Infinity);
  for (const t of trains) {
    for (let i = 0; i + 1 < t.stops.length; i++) {
      const a = t.stops[i][0];
      const b = t.stops[i + 1][0];
      if (Math.abs(a - b) === 1) {
        const k = Math.min(a, b);
        adj[k] = Math.min(adj[k], t.stops[i + 1][1] - t.stops[i][1]);
      }
    }
  }
  const ch = [0];
  for (let k = 0; k < stationCount - 1; k++) ch.push(ch[k] + (Number.isFinite(adj[k]) ? adj[k] : 10));
  return ch;
}

/** t 分鐘時列車的位置（chainage）；不在行駛時間內回傳 undefined */
export function positionAt(train: Train, t: number, ch: readonly number[]): number | undefined {
  const s = train.stops;
  if (t < s[0][1] || t > s[s.length - 1][1]) return undefined;
  for (let i = 0; i + 1 < s.length; i++) {
    const [a, ta] = s[i];
    const [b, tb] = s[i + 1];
    if (t >= ta && t <= tb) return tb === ta ? ch[a] : ch[a] + ((t - ta) / (tb - ta)) * (ch[b] - ch[a]);
  }
  return undefined;
}

/** 列車第一次到達位置 p 的時間（p 在行駛範圍外回傳 undefined） */
export function timeAtPosition(train: Train, p: number, ch: readonly number[]): number | undefined {
  const s = train.stops;
  for (let i = 0; i + 1 < s.length; i++) {
    const [a, ta] = s[i];
    const [b, tb] = s[i + 1];
    const pa = ch[a];
    const pb = ch[b];
    if ((p >= Math.min(pa, pb) - 1e-9 && p <= Math.max(pa, pb) + 1e-9) && pa !== pb) return ta + ((p - pa) / (pb - pa)) * (tb - ta);
  }
  return undefined;
}

export type EventKind = "cross" | "passedBy" | "passes";
export interface CrossEvent {
  kind: EventKind;
  /** 約幾點（分鐘，午夜後可超過 1440） */
  time: number;
  /** 剛好在某一站（站序）；否則看 between */
  station?: number;
  /** 兩站之間（依這班車的行駛順序） */
  between?: [number, number];
  other: Train;
}

const NEAR_STATION = 0.75; // 離車站 chainage 差這麼多分鐘以內就算「在那一站」

function locate(x: Train, p: number, ch: readonly number[]): Pick<CrossEvent, "station" | "between"> {
  for (let i = 0; i < ch.length; i++) if (Math.abs(ch[i] - p) <= NEAR_STATION) return { station: i };
  // 找這班車行駛順序裡夾住 p 的兩站
  for (let i = 0; i + 1 < x.stops.length; i++) {
    const a = x.stops[i][0];
    const b = x.stops[i + 1][0];
    const lo = Math.min(ch[a], ch[b]);
    const hi = Math.max(ch[a], ch[b]);
    if (p > lo && p < hi) {
      // 夾住 p 的相鄰「車站」（不只停靠站）
      const dir = ch[b] > ch[a] ? 1 : -1;
      let from = a;
      let to = b;
      for (let s = Math.min(a, b); s < Math.max(a, b); s++) {
        if (p > ch[s] && p < ch[s + 1]) {
          from = dir === 1 ? s : s + 1;
          to = dir === 1 ? s + 1 : s;
        }
      }
      return { between: [from, to] };
    }
  }
  return {};
}

/** 與對向列車的交會（位置相等的時間點） */
export function oppositeCrossings(x: Train, y: Train, ch: readonly number[]): { time: number; pos: number } | undefined {
  if (x.dir === y.dir) return undefined;
  const lo = Math.max(x.stops[0][1], y.stops[0][1]);
  const hi = Math.min(x.stops[x.stops.length - 1][1], y.stops[y.stops.length - 1][1]);
  if (lo > hi) return undefined;
  const pts = new Set<number>([lo, hi]);
  for (const [, t] of x.stops) if (t > lo && t < hi) pts.add(t);
  for (const [, t] of y.stops) if (t > lo && t < hi) pts.add(t);
  const ts = [...pts].toSorted((a, b) => a - b);
  const f = (t: number) => (positionAt(x, t, ch) ?? NaN) - (positionAt(y, t, ch) ?? NaN);
  for (let i = 0; i < ts.length; i++) {
    const f1 = f(ts[i]);
    if (Number.isNaN(f1)) continue;
    if (Math.abs(f1) < 1e-9) return { time: ts[i], pos: positionAt(x, ts[i], ch)! };
    if (i + 1 < ts.length) {
      const f2 = f(ts[i + 1]);
      if (!Number.isNaN(f2) && f1 * f2 < 0) {
        const t = ts[i] + (f1 / (f1 - f2)) * (ts[i + 1] - ts[i]);
        return { time: t, pos: positionAt(x, t, ch)! };
      }
    }
  }
  return undefined;
}

/** 這班車（當天班表 running 裡）沿途所有交會與超車事件，依時間排序 */
export function crossingsFor(x: Train, running: readonly Train[], ch: readonly number[]): CrossEvent[] {
  const out: CrossEvent[] = [];
  for (const y of running) {
    if (y.no === x.no) continue;
    if (y.dir !== x.dir) {
      const c = oppositeCrossings(x, y, ch);
      if (c) out.push({ kind: "cross", time: c.time, other: y, ...locate(x, c.pos, ch) });
    }
  }
  const base = buildBaselines(running);
  // 被超過：沿用待避分析的站與時間（這班車在該站的出發時間）
  for (const w of analyzeTrain(x, running, base).waits) {
    const tx = timeAt(x, w.station)!;
    for (const no of w.passedBy) {
      const y = running.find((t) => t.no === no)!;
      out.push({ kind: "passedBy", time: tx, station: w.station, other: y });
    }
  }
  // 超過別人：同方向、別人被這班車超過的站；時間用這班車在該站位置的推算時間
  for (const y of running) {
    if (y.dir !== x.dir || y.no === x.no || overtakesOf(y, x).length === 0) continue;
    const w = analyzeTrain(y, running, base).waits.find((v) => v.passedBy.includes(x.no));
    if (!w) continue;
    const t = timeAt(x, w.station) ?? timeAtPosition(x, ch[w.station], ch);
    if (t !== undefined) out.push({ kind: "passes", time: t, station: w.station, other: y });
  }
  return out.toSorted((a, b) => a.time - b.time || a.other.no - b.other.no);
}

export { runsOn };
