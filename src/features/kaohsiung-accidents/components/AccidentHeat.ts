import { cellValue, type Sev } from "@/features/kaohsiung-accidents/lib/model";

// 高雄事故地圖的「熱度格／行政區」計算（2026-12-03 全站 UI/UX 健檢包 F）。純函式，單元測試在 AccidentHeat.test.ts。
// 原本一個 200 公尺格子畫一個圓點（上萬個），市區疊成一整片藍，看不出熱點；改成把格子併成約 600 公尺的方格、
// 依事故數分 5 級上色（同一個顏色由淡到濃＋圖例寫數字範圍，色弱也分得出來），或依行政區加總。

/** 幾個原始格子併成一格（原始格子約 200 公尺，3 × 3 ≈ 600 公尺） */
export const MERGE = 3;
/** 原始格子在 cells 座標（地圖座標 × 1000）裡的寬度 */
export const CELL_UNITS = 2;

export interface Bin {
  bx: number;
  by: number;
  v: number;
}

/** 把 cells 併成大格子並加總這個期間、這個嚴重度的事故數（0 的不回傳） */
export function heatBins(cells: readonly (readonly number[])[], ny: number, idx: readonly number[], sev: Sev, merge = MERGE): Bin[] {
  const size = CELL_UNITS * merge;
  const m = new Map<string, Bin>();
  for (const c of cells) {
    const v = cellValue(c, ny, idx, sev);
    if (!v) continue;
    const bx = Math.floor(c[0] / size);
    const by = Math.floor(c[1] / size);
    const key = `${bx},${by}`;
    const b = m.get(key);
    if (b) b.v += v;
    else m.set(key, { bx, by, v });
  }
  return [...m.values()];
}

/** 整齊的數字（1、2、5 × 10^n 附近），讓圖例的範圍好讀 */
function nice(x: number): number {
  if (x <= 10) return Math.max(1, Math.round(x));
  const p = 10 ** Math.floor(Math.log10(x));
  const f = x / p;
  const r = f < 1.5 ? 1 : f < 2.25 ? 2 : f < 3.5 ? 2.5 : f < 7.5 ? 5 : 10;
  return Math.round(r * p);
}

/**
 * 分級的上界（遞增、不重複）：用分位數（15、40、65、85%）而不是等距——事故數極度偏斜（少數格子特別多），
 * 等距的話九成格子都擠在最淡那一級。最後一級的上界是最大值。
 */
export function classBreaks(values: readonly number[], qs: readonly number[] = [0.4, 0.7, 0.88, 0.97]): number[] {
  if (!values.length) return [];
  const v = values.toSorted((a, b) => a - b);
  const max = v.at(-1)!;
  const out: number[] = [];
  for (const q of qs) {
    const b = nice(v[Math.min(v.length - 1, Math.floor(q * v.length))]);
    if (b < max && (out.length === 0 || b > out.at(-1)!)) out.push(b);
  }
  out.push(max);
  return out;
}

/** v 落在第幾級（0 起算） */
export const classOf = (v: number, breaks: readonly number[]): number => {
  const i = breaks.findIndex((b) => v <= b);
  return i < 0 ? breaks.length - 1 : i;
};

/** 圖例文字：「1–4」「5–12」…最後一級「120–385」 */
export function breakLabels(breaks: readonly number[]): string[] {
  return breaks.map((b, i) => {
    const lo = i === 0 ? 1 : breaks[i - 1] + 1;
    return lo >= b ? String(b) : `${lo}–${b}`;
  });
}

/** 第 i 級（共 n 級）的填色：強調色一種顏色，由淡到濃（深色模式自動跟著主題變數） */
export const rampFill = (i: number, n: number): string => `color-mix(in srgb, var(--accent) ${Math.round(18 + (82 * (n <= 1 ? 1 : i / (n - 1))))}%, var(--surface))`;

/** SVG path 字串的外框（只處理 M／L／Z 的絕對座標，這份底圖就是這種格式） */
export function pathBBox(d: string): [number, number, number, number] {
  const nums = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    x0 = Math.min(x0, nums[i]);
    x1 = Math.max(x1, nums[i]);
    y0 = Math.min(y0, nums[i + 1]);
    y1 = Math.max(y1, nums[i + 1]);
  }
  return [x0, y0, x1, y1];
}

/** 「左營區博愛二路 / 裕誠路」→ 路口；沒有斜線的是路段或地標 */
export const spotKind = (name: string, en: boolean): string => (name.includes("/") ? (en ? "junction" : "路口") : en ? "spot" : "地點");
