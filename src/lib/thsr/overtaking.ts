// 高鐵待避：從表定時刻推算「哪班慢車在哪一站停等、被哪幾班超過」（2026-12-02）。純函式、沒有 React。
// 依表定時刻推算，實際以高鐵公告為準。時刻表只有「出發時間（終點站為抵達時間）」，沒有進站時間，
// 所以停等分鐘是「這一段比同區間最快的班次多花幾分鐘」的推算值，不是實測停等時間。

export type Dir = "S" | "N";
export interface Train {
  no: number;
  dir: Dir;
  /** [站序 0=南港…11=左營, 分鐘（午夜後可超過 1440）]，依行駛方向排列 */
  stops: [number, number][];
  /** 一～日（0＝週一）各自是否行駛；null＝每日行駛 */
  days: number[] | null;
}

/** dayIdx：0＝週一…6＝週日 */
export function runsOn(t: Train, dayIdx: number): boolean {
  return t.days === null || t.days[dayIdx] === 1;
}

export function timeAt(t: Train, station: number): number | undefined {
  return t.stops.find((s) => s[0] === station)?.[1];
}

export interface Overtake {
  /** 超車的班次 */
  by: number;
  /** 兩班車都有停的相鄰兩站（站序）：在 from 站 by 比慢車晚走，到 to 站 by 比慢車早 */
  from: number;
  to: number;
}

/** y 是否超過 x：只比較兩班都有時刻的站；回傳每一個「晚走、早到」的相鄰共同站區間（通常 0 或 1 個） */
export function overtakesOf(x: Train, y: Train): Overtake[] {
  if (x.dir !== y.dir || x.no === y.no) return [];
  const common: [number, number, number][] = []; // [站, x 時間, y 時間]，依 x 的行駛順序
  for (const [st, tx] of x.stops) {
    const ty = timeAt(y, st);
    if (ty !== undefined) common.push([st, tx, ty]);
  }
  const out: Overtake[] = [];
  for (let i = 0; i + 1 < common.length; i++) {
    const [a, xa, ya] = common[i];
    const [b, xb, yb] = common[i + 1];
    if (ya > xa && yb < xb) out.push({ by: y.no, from: a, to: b });
  }
  return out;
}

export interface Baselines {
  /** key `${from}-${to}`（行駛方向）→ 該區間所有班次裡最短的「出發到出發」分鐘 */
  min: Map<string, number>;
}

/** 每個方向、每個「相鄰停靠站對」的最短行駛分鐘（用來估多花多久） */
export function buildBaselines(trains: readonly Train[]): Baselines {
  const min = new Map<string, number>();
  for (const t of trains) {
    for (let i = 0; i + 1 < t.stops.length; i++) {
      const key = `${t.dir}${t.stops[i][0]}-${t.stops[i + 1][0]}`;
      const d = t.stops[i + 1][1] - t.stops[i][1];
      const cur = min.get(key);
      if (cur === undefined || d < cur) min.set(key, d);
    }
  }
  return { min };
}

export interface Wait {
  /** 待避的站（站序） */
  station: number;
  /** 推算比同區間最快班次多花的分鐘；0 表示表上看不出多停 */
  extraMin: number;
  /** 在這站超過它的班次（依超車班次出發時間排序） */
  passedBy: number[];
}

export interface TrainResult {
  train: Train;
  waits: Wait[];
  /** 被超過的總次數（同一班超過多次要重複算） */
  overtakenCount: number;
}

function extraAt(x: Train, idx: number, base: Baselines): number {
  if (idx <= 0) return 0;
  const key = `${x.dir}${x.stops[idx - 1][0]}-${x.stops[idx][0]}`;
  const m = base.min.get(key);
  return m === undefined ? 0 : Math.max(0, x.stops[idx][1] - x.stops[idx - 1][1] - m);
}

/** 單班車（在給定的當天班表裡）被誰超過、在哪站待避 */
export function analyzeTrain(x: Train, running: readonly Train[], base: Baselines): TrainResult {
  const byStation = new Map<number, { by: number[]; extra: number }>();
  for (const y of running) {
    for (const ov of overtakesOf(x, y)) {
      // 候選待避站：x 在 (from, to] 之間有停的站
      const cand: number[] = [];
      let within = false;
      for (let i = 0; i < x.stops.length; i++) {
        const st = x.stops[i][0];
        if (st === ov.from) {
          within = true;
          continue;
        }
        if (!within) continue;
        cand.push(i);
        if (st === ov.to) break;
      }
      if (cand.length === 0) continue;
      // 在候選裡挑「比同區間最快班次多花最久」的站（同分取靠近 to 的那站）
      let best = cand[0];
      let bestExtra = -1;
      for (const i of cand) {
        const e = extraAt(x, i, base);
        if (e >= bestExtra) {
          best = i;
          bestExtra = e;
        }
      }
      const st = x.stops[best][0];
      const rec = byStation.get(st) ?? { by: [], extra: extraAt(x, best, base) };
      rec.by.push(y.no);
      byStation.set(st, rec);
    }
  }
  const dirSign = x.dir === "S" ? 1 : -1;
  const waits: Wait[] = [...byStation.entries()]
    .map(([station, r]) => ({
      station,
      extraMin: r.extra,
      passedBy: r.by.toSorted((a, b) => timeOfFirst(running, a) - timeOfFirst(running, b)),
    }))
    .toSorted((a, b) => (a.station - b.station) * dirSign);
  return { train: x, waits, overtakenCount: waits.reduce((n, w) => n + w.passedBy.length, 0) };
}

function timeOfFirst(running: readonly Train[], no: number): number {
  return running.find((t) => t.no === no)?.stops[0][1] ?? 0;
}

export interface DayAnalysis {
  results: TrainResult[];
  /** 每一站被超車的事件數（待避次數） */
  byStation: number[];
}

/** 某個星期幾的整份班表分析（只看當天有行駛的班次） */
export function analyzeDay(all: readonly Train[], dayIdx: number): DayAnalysis {
  const running = all.filter((t) => runsOn(t, dayIdx));
  const base = buildBaselines(running);
  const results = running.map((t) => analyzeTrain(t, running, base));
  const byStation = new Array<number>(12).fill(0);
  for (const r of results) for (const w of r.waits) byStation[w.station] += w.passedBy.length;
  return { results, byStation };
}

export interface GroupStat {
  /** 停靠站數分組 */
  id: "few" | "mid" | "many";
  min: number;
  max: number;
  trains: number;
  /** 平均每班被超過幾次 */
  avg: number;
  /** 被超過至少一次的班次占比（0–1） */
  shareOvertaken: number;
}

/** 依停靠站數分三組（5–7、8–9、10–12 站）的平均被超次數：不替班次取「慢車」這種沒有官方定義的名字 */
export function groupStats(results: readonly TrainResult[]): GroupStat[] {
  const defs: Omit<GroupStat, "trains" | "avg" | "shareOvertaken">[] = [
    { id: "few", min: 0, max: 7 },
    { id: "mid", min: 8, max: 9 },
    { id: "many", min: 10, max: 12 },
  ];
  return defs.map((d) => {
    const g = results.filter((r) => r.train.stops.length >= d.min && r.train.stops.length <= d.max);
    const total = g.reduce((n, r) => n + r.overtakenCount, 0);
    return { ...d, trains: g.length, avg: g.length ? total / g.length : 0, shareOvertaken: g.length ? g.filter((r) => r.overtakenCount > 0).length / g.length : 0 };
  });
}

/** 分鐘（可超過 1440）→ "HH:MM" */
export function fmtMin(m: number): string {
  const h = Math.floor(m / 60) % 24;
  return `${String(h).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
