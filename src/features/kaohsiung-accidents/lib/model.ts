// 高雄交通事故統計的資料型別與純函式（2026-11-30）。資料是 public/accidents/kaohsiung.json，
// 由 scripts/build-kaohsiung-accidents.py 把警政署 A1／A2 逐案資料彙整成「格子、排行、各種分布」。
// 這裡只做篩選與加總，不碰 DOM／React；單元測試在 model.test.ts。
//
// 口徑：A1＝當場或 24 小時內死亡的事故；A2＝受傷或超過 24 小時才死亡的事故。一起事故算一件（原始資料一列是一位當事者）。

export type Cls = "A1" | "A2";
export type Sev = "all" | "a1";
/** 年份索引（對應 years）；null＝全部年份 */
export type Period = number | null;

export interface Hotspot {
  /** 這一格最常出現的地點文字（已去掉「高雄市」） */
  name: string;
  n: number;
  a1: number;
  dead: number;
  inj: number;
  /** 這一格最常見的主要肇因（警方初判） */
  cause: string;
  /** 地圖座標（相對 vb 原點 ×1000） */
  xy: [number, number];
}

export interface TownGeo {
  n: string;
  d: string;
  a: [number, number];
}

export interface AccidentData {
  generated: string;
  years: number[];
  /** 格子大小（度） */
  cell: number;
  geo: { vb: [number, number, number, number]; towns: TownGeo[] };
  /** [x, y, 各年事故數 × N, 各年 A1 數 × N]；x、y＝(地圖座標 − vb 原點) × 1000 */
  cells: number[][];
  hotspots: Record<string, Hotspot[]>;
  yearly: Record<string, { a1: number; a2: number; dead: number; injured: number }>;
  national: Record<string, { a1: number; dead: number }>;
  /** 各年「座標可用」的事故比例（0～1）；不可用的（範圍外、預設座標）不在 cells／hotspots 裡，但仍算進其他統計 */
  geoUsable: Record<string, number>;
  /** hourly[類別][年份索引][0..23] */
  hourly: Record<Cls, number[][]>;
  /** weekHour[星期一=0..日=6][0..23]，全部年份、A1＋A2 */
  weekHour: number[][];
  /** 以下四組：類別 → 名稱 → 各年件數 */
  causes: Record<Cls, Record<string, number[]>>;
  involve: Record<Cls, Record<string, number[]>>;
  firstKind: Record<Cls, Record<string, number[]>>;
  form: Record<Cls, Record<string, number[]>>;
  ages: Record<Cls, { labels: string[]; counts: number[][] }>;
}

export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
export const periodIdx = (ny: number, p: Period): number[] => (p === null ? range(ny) : [p]);
export const sumAt = (a: readonly number[], idx: readonly number[]): number => idx.reduce((s, i) => s + (a[i] ?? 0), 0);
const classes = (sev: Sev): Cls[] => (sev === "a1" ? ["A1"] : ["A1", "A2"]);

/** 一個格子在這個期間、這個嚴重度的事故數 */
export function cellValue(cell: readonly number[], ny: number, idx: readonly number[], sev: Sev): number {
  const base = sev === "a1" ? 2 + ny : 2;
  return idx.reduce((s, i) => s + (cell[base + i] ?? 0), 0);
}

/** 熱點排行的 key：全部事故 "all"／"2025"；只看死亡事故 "a1:all"／"a1:2025" */
export const hotspotKey = (d: Pick<AccidentData, "years">, p: Period, sev: Sev): string => `${sev === "a1" ? "a1:" : ""}${p === null ? "all" : d.years[p]}`;

/** 24 小時的事故數 */
export function hourSeries(d: Pick<AccidentData, "hourly" | "years">, idx: readonly number[], sev: Sev): number[] {
  const out = new Array<number>(24).fill(0);
  for (const c of classes(sev)) for (const i of idx) for (let h = 0; h < 24; h++) out[h] += d.hourly[c][i]?.[h] ?? 0;
  return out;
}

/** 把 A1、A2 的「名稱 → 各年件數」合併（只看死亡事故時只取 A1） */
export function mergeBy(m: Record<Cls, Record<string, number[]>>, sev: Sev): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const c of classes(sev))
    for (const [k, arr] of Object.entries(m[c])) {
      const cur = (out[k] ??= new Array<number>(arr.length).fill(0));
      arr.forEach((v, i) => (cur[i] += v));
    }
  return out;
}

export interface RankRow {
  label: string;
  n: number;
  /** 占這個期間事故的比例（%）；一起事故可以同時涉入多種車種，所以車種的比例加起來會超過 100 */
  pct: number;
}

/** 依期間加總後取前 k 名；total＝分母（期間內的事故數） */
export function rank(m: Record<string, number[]>, idx: readonly number[], total: number, k: number): RankRow[] {
  return Object.entries(m)
    .map(([label, arr]) => ({ label, n: sumAt(arr, idx), pct: total ? (sumAt(arr, idx) / total) * 100 : 0 }))
    .filter((r) => r.n > 0)
    .toSorted((a, b) => b.n - a.n)
    .slice(0, k);
}

export interface Totals {
  accidents: number;
  a1: number;
  a2: number;
  dead: number;
  injured: number;
}

export function periodTotals(d: Pick<AccidentData, "years" | "yearly">, idx: readonly number[]): Totals {
  const t: Totals = { accidents: 0, a1: 0, a2: 0, dead: 0, injured: 0 };
  for (const i of idx) {
    const y = d.yearly[String(d.years[i])];
    if (!y) continue;
    t.a1 += y.a1;
    t.a2 += y.a2;
    t.dead += y.dead;
    t.injured += y.injured;
  }
  t.accidents = t.a1 + t.a2;
  return t;
}

/** 期間內某嚴重度的事故數（排行的分母） */
export const sevTotal = (t: Totals, sev: Sev): number => (sev === "a1" ? t.a1 : t.accidents);

/** 指標的最大值落在哪一個索引（例：事故最多的小時） */
export function argMax(a: readonly number[]): number {
  let best = 0;
  a.forEach((v, i) => {
    if (v > a[best]) best = i;
  });
  return best;
}

/** 幾個百分比的變化（0→1 的小數 → "+12.3%"／"−4.5%"） */
export const changePct = (from: number, to: number): number => (from ? (to / from - 1) * 100 : 0);

/**
 * 「市區」放大範圍：把所有事故（每個格子的事故數當權重）的 x、y 各取 2%～98% 分位，外面各留 6%。
 * 高雄的山區（桃源、那瑪夏、茂林）占了地圖一大半面積，但事故幾乎都在西邊的平原，不放大的話市區擠成一團。
 * 回傳地圖座標的 viewBox：[x, y, w, h]。
 */
export function coreBox(d: Pick<AccidentData, "cells" | "years" | "geo">): [number, number, number, number] {
  const ny = d.years.length;
  const vb = d.geo.vb;
  const q = (axis: 0 | 1, p: number): number => {
    const rows = d.cells.map((c) => [c[axis], cellValue(c, ny, range(ny), "all")] as const).toSorted((a, b) => a[0] - b[0]);
    const total = rows.reduce((s, r) => s + r[1], 0);
    let acc = 0;
    for (const [v, w] of rows) {
      acc += w;
      if (acc >= total * p) return v;
    }
    return rows.at(-1)?.[0] ?? 0;
  };
  const x0 = q(0, 0.02);
  const x1 = q(0, 0.98);
  const y0 = q(1, 0.02);
  const y1 = q(1, 0.98);
  const padX = (x1 - x0) * 0.06;
  const padY = (y1 - y0) * 0.06;
  // 保持跟整張地圖一樣的長寬比，不然放大後圓點會變橢圓
  const w = (x1 - x0 + 2 * padX) / 1000;
  const h = (y1 - y0 + 2 * padY) / 1000;
  const ratio = vb[2] / vb[3];
  const [fw, fh] = w / h > ratio ? [w, w / ratio] : [h * ratio, h];
  const cx = vb[0] + (x0 + x1) / 2000;
  const cy = vb[1] + (y0 + y1) / 2000;
  return [cx - fw / 2, cy - fh / 2, fw, fh];
}
