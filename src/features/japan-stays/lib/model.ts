// 日本 47 都道府縣・台灣人住宿熱度（2026-12-14）：資料型別與純函式（server 與 client 共用，不 import 資料檔）。
// 資料檔 data/stays.json 由 scripts/build-japan-stays.py 產生：觀光廳「宿泊旅行統計調査」第 2 次速報「参考第1表」。
// 每個月一筆：t＝外國人延べ宿泊者数合計、tw／kr／hk＝台灣／韓國／香港（人泊，陣列索引＝JIS 代碼−1），e＝標了「*」（標準誤差率 30% 以上）的索引，
// b＝調查範圍（emp10＝從業者 10 人以上的設施，2025 年以前；room20＝客室 20 室以上的設施，2026 年 1 月起）。
//
import { nf, p2 } from "@/shared/format";
import type { Locale } from "@/shared/i18n/config";

// 主指標是「占外國人的比例」（台灣人泊 ÷ 外國人泊）：分子分母來自同一張表、同一個調查範圍，2026 年改範圍對它的影響比人數小；人數是副指標。

export const NATS = ["tw", "kr", "hk"] as const;
export type Nat = (typeof NATS)[number];
export type Basis = "emp10" | "room20" | "other";
type Series = (number | null)[];

export interface MonthRec {
  src: string;
  b: Basis;
  /** 全國合計（表上「令和8年9月」那一列；不是 47 縣相加，四捨五入不一定對得上） */
  jp?: Partial<Record<"t" | Nat, number | null>>;
  t: Series;
  tw: Series;
  kr?: Series;
  hk?: Series;
  e?: Partial<Record<"t" | Nat, number[]>>;
}

export interface Stays {
  generated: string;
  parser?: number;
  page: string;
  start: string;
  latest: string;
  prefs: string[];
  data: Record<string, MonthRec>;
  missing: Record<string, string>;
}

export const NAT_LABEL: Record<Nat, { name: string; people: string }> = {
  tw: { name: "台灣", people: "台灣人" },
  kr: { name: "韓國", people: "韓國人" },
  hk: { name: "香港", people: "香港人" },
};

export const BASIS_LABEL: Record<Basis, string> = {
  emp10: "從業者 10 人以上的設施",
  room20: "客室 20 室以上的設施",
  other: "調查範圍不明",
};

export type Metric = "share" | "count";
export type Base = "lastYear" | "y2019";
export const BASE_LABEL: Record<Base, string> = { lastYear: "去年同月", y2019: "2019 年同月（疫情前）" };

/** "2026-09" 往前／往後 n 個月 */
export function shiftYm(ym: string, months: number): string {
  const [y, m] = ym.split("-").map(Number);
  const k = y * 12 + (m - 1) + months;
  return `${Math.floor(k / 12)}-${p2((k % 12) + 1)}`;
}

export function baseMonth(ym: string, base: Base): string {
  return base === "lastYear" ? shiftYm(ym, -12) : `2019-${ym.slice(5)}`;
}

/** "2026-09" → "2026 年 9 月" */
export const ymLabel = (ym: string, locale?: Locale) => (locale === "ja" ? `${ym.slice(0, 4)}年${Number(ym.slice(5))}月` : `${ym.slice(0, 4)} 年 ${Number(ym.slice(5))} 月`);

export interface Stat {
  /** 0 起算＝JIS 代碼−1 */
  i: number;
  count: number | null;
  total: number | null;
  /** 0～1；外國人合計是 0 或沒有資料時是 null */
  share: number | null;
  /** 這個縣的人數或合計被觀光廳標「*」（標準誤差率 30% 以上） */
  err: boolean;
}

export function stat(rec: MonthRec, nat: Nat, i: number): Stat {
  const count = rec[nat]?.[i] ?? null;
  const total = rec.t[i] ?? null;
  const share = count !== null && total ? count / total : null;
  const err = Boolean(rec.e?.[nat]?.includes(i) || rec.e?.t?.includes(i));
  return { i, count, total, share, err };
}

export function stats(rec: MonthRec, nat: Nat): Stat[] {
  return rec.t.map((_, i) => stat(rec, nat, i));
}

const val = (s: Stat, metric: Metric) => (metric === "share" ? s.share : s.count);

/** 排行：沒有數字的不列；includeErr=false 時誤差大的不列。dir=desc＝高→低 */
export function ranking(list: Stat[], metric: Metric, dir: "desc" | "asc", includeErr: boolean): Stat[] {
  return list
    .filter((s) => val(s, metric) !== null && (includeErr || !s.err))
    .toSorted((a, b) => {
      const d = (val(a, metric) as number) - (val(b, metric) as number);
      return (dir === "desc" ? -d : d) || a.i - b.i;
    });
}

/** 人數最多的前 n 個縣（第一屏的答案；不含誤差大的） */
export function topByCount(rec: MonthRec, nat: Nat, n = 5): Stat[] {
  return ranking(stats(rec, nat), "count", "desc", false).slice(0, n);
}

/** 熱度分級：五分位數的切點（4 個），值相同的不重複 */
export function breaks(values: number[]): number[] {
  const v = values.toSorted((a, b) => a - b);
  if (!v.length) return [];
  const q = (p: number) => v[Math.min(v.length - 1, Math.floor(p * v.length))];
  return [...new Set([q(0.2), q(0.4), q(0.6), q(0.8)])];
}

/** 0～breaks.length 級 */
export function level(x: number, br: number[]): number {
  let k = 0;
  while (k < br.length && x >= br[k]) k++;
  return k;
}

/** 只用強調色的深淺（淺→深 5 級） */
export const LEVEL_MIX = [14, 30, 48, 68, 90];
export const levelFill = (k: number, of: number) => {
  const idx = of <= 1 ? 4 : Math.round((k / of) * (LEVEL_MIX.length - 1));
  return `color-mix(in srgb, var(--accent) ${LEVEL_MIX[idx]}%, var(--surface))`;
};

export interface Delta {
  base: string;
  /** 占比差幾個百分點 */
  pp: number | null;
  /** 人數變化（比例，0.12＝+12%） */
  pct: number | null;
  /** 兩個月的調查範圍不一樣（2025 以前 vs 2026 起） */
  basisChanged: boolean;
}

export function delta(s: Stats_, ym: string, nat: Nat, i: number, base: Base): Delta {
  const bym = baseMonth(ym, base);
  const now = s.data[ym];
  const then = s.data[bym];
  if (!now || !then) return { base: bym, pp: null, pct: null, basisChanged: false };
  const a = stat(now, nat, i);
  const b = stat(then, nat, i);
  return {
    base: bym,
    pp: a.share !== null && b.share !== null ? (a.share - b.share) * 100 : null,
    pct: a.count !== null && b.count ? a.count / b.count - 1 : null,
    basisChanged: now.b !== then.b,
  };
}
type Stats_ = Pick<Stays, "data">;

/** 所有月份（start～latest），新的在前；沒有資料的也列（頁面標「沒有資料」） */
export function allMonths(s: Pick<Stays, "start" | "latest">): string[] {
  const out: string[] = [];
  for (let ym = s.latest; ym >= s.start; ym = shiftYm(ym, -1)) out.push(ym);
  return out;
}

/** 某縣最近 n 個月的序列（舊→新），沒有資料的月份是 null */
export function history(s: Pick<Stays, "data">, nat: Nat, i: number, end: string, n: number): { ym: string; st: Stat | null }[] {
  return Array.from({ length: n }, (_, k) => {
    const ym = shiftYm(end, k - n + 1);
    const rec = s.data[ym];
    return { ym, st: rec ? stat(rec, nat, i) : null };
  });
}

/** 12345 → "1.2 萬"（日文 "1.2万"）、980 → "980" */
export function fmtCount(n: number | null, locale?: Locale): string {
  if (n === null) return "—";
  if (n >= 10000) return `${(n / 10000).toFixed(n >= 1_000_000 ? 0 : 1)}${locale === "ja" ? "万" : " 萬"}`;
  return nf.format(n);
}
export const fmtShare = (x: number | null, digits = 1) => (x === null ? "—" : `${(x * 100).toFixed(digits)}%`);
export const fmtPp = (pp: number | null, locale?: Locale) => (pp === null ? "—" : `${pp >= 0 ? "+" : "−"}${Math.abs(pp).toFixed(1)}${locale === "ja" ? "ポイント" : " 個百分點"}`);
export const fmtPct = (p: number | null) => (p === null ? "—" : `${p >= 0 ? "+" : "−"}${Math.abs(p * 100).toFixed(0)}%`);
