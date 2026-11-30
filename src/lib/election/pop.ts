// 選舉地圖的人口結構（2026-11-30）：內政部戶政司「村里戶數、單一年齡人口」加總到鄉鎮市區（public/election/pop.json，
// scripts/build-election-pop.py 產生）。純函式、不碰 DOM／React，單元測試在 pop.test.ts。
//
// 口徑：戶籍人口（戶籍登記在那裡的人，不是實際住在那裡的人）。選舉人名冊也是戶籍制，所以拿來對照投票結果是合理的，
// 但年輕人常把戶籍留在老家，外地讀書、工作的人口會被算在戶籍地。

/** [人口, 0–14 歲, 20–39 歲, 65 歲以上, 中位年齡×10] */
export type PopRec = readonly [pop: number, kids: number, young: number, senior: number, medianTenths: number];

export interface PopData {
  generated: string;
  fields: string[];
  /** 快照月（"2026-10"）→ 戶政司的民國年月（"11510"） */
  snaps: Record<string, string>;
  county: Record<string, Record<string, PopRec>>;
  town: Record<string, Record<string, Record<string, PopRec>>>;
}

export type PopMetricId = "aging" | "young" | "median";

export interface PopMetric {
  id: PopMetricId;
  label: string;
  /** 單位（顯示用） */
  unit: string;
  /** 地圖色階：低於下限＝最淡、高於上限＝最深 */
  range: [number, number];
  value: (r: PopRec) => number;
}

export const POP_METRICS: PopMetric[] = [
  { id: "aging", label: "65 歲以上占比", unit: "%", range: [10, 35], value: (r) => (r[3] / r[0]) * 100 },
  { id: "young", label: "20–39 歲占比", unit: "%", range: [18, 32], value: (r) => (r[2] / r[0]) * 100 },
  { id: "median", label: "中位年齡", unit: "歲", range: [40, 56], value: (r) => r[4] / 10 },
];
export const popMetric = (id: PopMetricId): PopMetric => POP_METRICS.find((m) => m.id === id) ?? POP_METRICS[0];

/** 「顯示」那排多出來的選項（地圖直接畫人口） */
export const POP_LAYER_ID = "aging";
export const POP_LAYER_LABEL = "老年人口占比";

/** 投票日前最後一個月底的快照鍵（"2026-11-28" → "2026-10"）；沒有那個月（戶政司月資料 2018 年起）回 null */
export function snapFor(pop: PopData, date: string | undefined): string | null {
  if (!date || !/^\d{4}-\d{2}/.test(date)) return null;
  let y = Number(date.slice(0, 4));
  let m = Number(date.slice(5, 7)) - 1;
  if (m === 0) {
    m = 12;
    y--;
  }
  const key = `${y}-${String(m).padStart(2, "0")}`;
  return key in pop.snaps ? key : null;
}

export const popAt = (pop: PopData, snap: string, county: string | null, k: string): PopRec | undefined =>
  county ? pop.town[county]?.[k]?.[snap] : pop.county[k]?.[snap];

/** "2026-10" → "2026 年 10 月底" */
export const snapLabel = (snap: string) => `${snap.slice(0, 4)} 年 ${Number(snap.slice(5))} 月底`;

// ── 統計 ─────────────────────────────────────────────────────────

/** 皮爾森相關係數；少於 3 點或有一邊完全沒變化（標準差 0）回 null */
export function pearson(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

/** 等級（名次，同值取平均名次）：1 起算 */
function ranks(v: number[]): number[] {
  const idx = v.map((x, i) => [x, i] as const).toSorted((a, b) => a[0] - b[0]);
  const out = new Array<number>(v.length);
  for (let i = 0; i < idx.length; ) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) out[idx[k][1]] = avg;
    i = j + 1;
  }
  return out;
}

/** 斯皮爾曼等級相關係數（先轉成名次再算皮爾森）：只看「誰比誰高」，單一離群值（例：金門縣投票率一向偏低）影響小很多 */
export function spearman(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  return pearson(ranks(xs.slice(0, n)), ranks(ys.slice(0, n)));
}

/** 最小平方法的迴歸線 y = a + b·x */
export function ols(xs: number[], ys: number[]): { a: number; b: number } | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return null;
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = ys.reduce((s, v) => s + v, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
  }
  if (sxx === 0) return null;
  const b = sxy / sxx;
  return { a: my - b * mx, b };
}

/** 白話描述相關程度（不做因果推論） */
export function describeR(r: number | null): string {
  if (r === null) return "資料點太少或沒有變化，算不出關係";
  const a = Math.abs(r);
  const dir = r > 0 ? "正" : "負";
  if (a < 0.2) return "幾乎看不出關係";
  if (a < 0.4) return `${dir}相關（弱）`;
  if (a < 0.7) return `${dir}相關（中等）`;
  return `${dir}相關（明顯）`;
}

/** 座標軸刻度：在 [lo, hi] 裡挑大約 count 個「整齊」的值（步長 1、2、2.5、5 × 10^n，選最接近目標個數的那個） */
export function niceTicks(lo: number, hi: number, count = 5): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).reduce((best, s) => (Math.abs((hi - lo) / s - count) < Math.abs((hi - lo) / best - count) ? s : best));
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}
