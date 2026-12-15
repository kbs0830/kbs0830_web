// 日本 47 都道府県踏破地圖（2026-12-15，大工具 D）：狀態、網址編碼、踏破率、稱號、地方制霸、台灣人視角的覆蓋率。純函式（server 與 client 共用）。
//
// 狀態四種（台灣人的說法）：住過＝在那裡過夜、玩過＝下車玩過但沒過夜、路過＝只是經過（轉車、車窗、轉機）、沒去過。
// 分數：住過 3、玩過 2、路過 1（滿分 47×3＝141）；「踏破」＝住過＋玩過＋路過，有去過就算。
//
// 網址編碼 ?v=：每縣 2 bit（0～3），3 個縣一組湊成 6 bit＝1 個 base64url 字元，47 縣＝16 個字元（最後一組只有 2 縣）。
// 尾巴全是「沒去過」的字元會省略（只去過北海道＝「?v=A」之類的短網址）；讀的時候長度不夠補 0、超過或有怪字元就當無效。

import { codeAt, PREFECTURES } from "@/shared/japan-map/prefectures";

export const N = 47;
export type Level = 0 | 1 | 2 | 3;
/** 索引＝JIS 代碼−1 */
export type Visits = Level[];

export const LEVELS = [3, 2, 1, 0] as const satisfies readonly Level[];
export const LEVEL_LABEL: Record<Level, string> = { 3: "住過", 2: "玩過", 1: "路過", 0: "沒去過" };
export const LEVEL_HINT: Record<Level, string> = {
  3: "在那裡過夜",
  2: "下車玩過，沒過夜",
  1: "只是經過：轉車、車窗、轉機",
  0: "還沒去過",
};
/** 地圖填色：只用強調色的深淺（住過最深）；沒去過＝底色 */
export const LEVEL_MIX: Record<Level, number> = { 3: 90, 2: 60, 1: 35, 0: 0 };
/** 沒去過用中性灰（比底色深一點，實際形狀的地圖才看得出陸地） */
export const levelFill = (lv: Level) => (lv === 0 ? "color-mix(in srgb, var(--muted) 12%, var(--surface))" : `color-mix(in srgb, var(--accent) ${LEVEL_MIX[lv]}%, var(--surface))`);

export const empty = (): Visits => Array.from({ length: N }, () => 0 as Level);

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function encode(v: readonly Level[]): string {
  let s = "";
  for (let i = 0; i < N; i += 3) s += B64[(v[i] ?? 0) * 16 + (v[i + 1] ?? 0) * 4 + (v[i + 2] ?? 0)];
  return s.replace(/A+$/, "");
}

/** 讀網址的 v；格式不對回 null（不要把壞掉的網址當成「全部沒去過」蓋掉別人的資料） */
export function decode(raw: string | null | undefined): Visits | null {
  if (raw == null) return null;
  const s = raw.trim();
  if (s.length > Math.ceil(N / 3)) return null;
  const v = empty();
  for (let k = 0; k < s.length; k++) {
    const n = B64.indexOf(s[k]);
    if (n < 0) return null;
    const trio = [(n >> 4) & 3, (n >> 2) & 3, n & 3] as Level[];
    for (let j = 0; j < 3; j++) {
      const i = k * 3 + j;
      if (i < N) v[i] = trio[j];
      // 第 48、49 縣不存在：有值就是亂改過的網址
      else if (trio[j] !== 0) return null;
    }
  }
  return v;
}

export interface Region {
  key: string;
  zh: string;
  /** 0 起算的索引 */
  idx: number[];
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, k) => from - 1 + k);

/** 八地方區分（北海道、東北、關東、中部、近畿、中國、四國、九州・沖繩） */
export const REGIONS: readonly Region[] = [
  { key: "hokkaido", zh: "北海道", idx: range(1, 1) },
  { key: "tohoku", zh: "東北", idx: range(2, 7) },
  { key: "kanto", zh: "關東", idx: range(8, 14) },
  { key: "chubu", zh: "中部", idx: range(15, 23) },
  { key: "kinki", zh: "近畿", idx: range(24, 30) },
  { key: "chugoku", zh: "中國", idx: range(31, 35) },
  { key: "shikoku", zh: "四國", idx: range(36, 39) },
  { key: "kyushu", zh: "九州・沖繩", idx: range(40, 47) },
];

export const regionOf = (i: number) => REGIONS.find((r) => r.idx.includes(i))!;

export interface RegionStat {
  region: Region;
  visited: number;
  total: number;
  /** 各狀態幾縣 */
  by: Record<Level, number>;
  rate: number;
  done: boolean;
}

export function regionStats(v: readonly Level[]): RegionStat[] {
  return REGIONS.map((region) => {
    const by: Record<Level, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
    region.idx.forEach((i) => by[v[i] ?? 0]++);
    const total = region.idx.length;
    const visited = total - by[0];
    return { region, visited, total, by, rate: visited / total, done: visited === total };
  });
}

export interface Tier {
  min: number;
  title: string;
  line: string;
}

/** 稱號（照去過幾個縣）：門檻由低到高 */
export const TIERS: readonly Tier[] = [
  { min: 0, title: "日本旅行準備中", line: "先點你去過的第一個縣" },
  { min: 1, title: "日本初心者", line: "第一步踏出去了" },
  { min: 4, title: "日本常客", line: "已經不只去東京大阪" },
  { min: 10, title: "日本通", line: "去過的縣超過五分之一" },
  { min: 20, title: "日本達人", line: "比很多日本人去過的還多" },
  { min: 30, title: "日本踏破王", line: "剩下的縣屈指可數" },
  { min: 40, title: "全國制霸候補", line: "最後幾縣，衝" },
  { min: 47, title: "日本全國制霸", line: "47 都道府縣全部踏破" },
];

export const tierOf = (visited: number) => TIERS.findLast((t) => visited >= t.min)!;
export const nextTier = (visited: number) => TIERS.find((t) => t.min > visited) ?? null;

export interface Summary {
  visited: number;
  /** 0～1 */
  rate: number;
  score: number;
  by: Record<Level, number>;
  tier: Tier;
  next: Tier | null;
  regions: RegionStat[];
  /** 已經全部踏破的地方（例：九州・沖繩制霸） */
  conquered: string[];
}

export function summarize(v: readonly Level[]): Summary {
  const by: Record<Level, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  for (let i = 0; i < N; i++) by[v[i] ?? 0]++;
  const visited = N - by[0];
  const regions = regionStats(v);
  return {
    visited,
    rate: visited / N,
    score: by[3] * 3 + by[2] * 2 + by[1],
    by,
    tier: tierOf(visited),
    next: nextTier(visited),
    regions,
    conquered: regions.filter((r) => r.done).map((r) => `${r.region.zh}制霸`),
  };
}

/** 踏破率的顯示：整數百分比（47 縣裡 1 縣＝2.1%，小數點沒有意義） */
export const pct = (x: number) => `${Math.round(x * 100)}%`;

// ── 台灣人視角：觀光廳住宿統計（japan-stays 的資料），台灣人近 12 個月在各縣住的人泊占全日本台灣人泊的比例 ──

export interface TwPop {
  /** 47 個縣各占台灣人泊的比例（0～1，索引＝JIS 代碼−1；沒有資料是 0） */
  share: number[];
  /** 台灣人泊排名（1＝最多） */
  rank: number[];
  /** 統計期間，例「2025 年 10 月～2026 年 9 月」 */
  period: string;
}

/** 從每月的台灣人泊（47 縣）加總算比例與排名 */
export function twPopularity(months: readonly (readonly (number | null)[])[], period: string): TwPop {
  const sum = Array.from({ length: N }, (_, i) => months.reduce((s, m) => s + (m[i] ?? 0), 0));
  const total = sum.reduce((a, b) => a + b, 0) || 1;
  const share = sum.map((x) => Math.round((x / total) * 10000) / 10000);
  const order = sum.map((x, i) => ({ x, i })).toSorted((a, b) => b.x - a.x || a.i - b.i);
  const rank = Array.from({ length: N }, () => 0);
  order.forEach((o, k) => (rank[o.i] = k + 1));
  return { share, rank, period };
}

/** 熱門度分群：排名前 10＝台灣人的熱門縣、後 17（31 名以後）＝冷門縣 */
export const HOT_MAX = 10;
export const COLD_MIN = 31;

export interface TwView {
  /** 去過的縣合計占台灣人泊的比例：「台灣人在日本住的每 100 晚，有幾晚在你去過的縣」 */
  coverage: number;
  hot: number;
  cold: number;
  /** 路線：照去過的縣的平均排名；去過不到 3 縣不給 */
  style: { name: string; line: string } | null;
}

export function twView(v: readonly Level[], pop: TwPop): TwView {
  const idx = v.flatMap((lv, i) => (lv > 0 ? [i] : []));
  const coverage = idx.reduce((s, i) => s + (pop.share[i] ?? 0), 0);
  const hot = idx.filter((i) => pop.rank[i] <= HOT_MAX).length;
  const cold = idx.filter((i) => pop.rank[i] >= COLD_MIN).length;
  let style: TwView["style"] = null;
  if (idx.length >= 3) {
    const avg = idx.reduce((s, i) => s + pop.rank[i], 0) / idx.length;
    style =
      avg <= 12
        ? { name: "王道派", line: "跟大多數台灣人一樣，熱門地都去過" }
        : avg >= 26
          ? { name: "秘境派", line: "專挑台灣人很少住的地方" }
          : { name: "均衡派", line: "熱門跟冷門都有" };
  }
  return { coverage: Math.min(1, coverage), hot, cold, style };
}

export interface Suggestion {
  code: string;
  why: string;
}

/**
 * 下一站：①差 1～2 縣就制霸的地方，補上缺的縣；②還不夠就補台灣人最常住、你還沒去的縣。最多 n 個、不重複。
 * 純粹照資料排，不是行程建議（不看季節、交通）。
 */
export function suggestions(v: readonly Level[], pop: TwPop, n = 3): Suggestion[] {
  const out: Suggestion[] = [];
  const seen = new Set<number>();
  const push = (i: number, why: string) => {
    if (out.length >= n || seen.has(i)) return;
    seen.add(i);
    out.push({ code: codeAt(i), why });
  };
  const near = regionStats(v)
    .filter((r) => !r.done && r.visited > 0 && r.total - r.visited <= 2)
    .toSorted((a, b) => a.total - a.visited - (b.total - b.visited) || b.rate - a.rate);
  for (const r of near) {
    const left = r.region.idx.filter((i) => v[i] === 0).toSorted((a, b) => pop.rank[a] - pop.rank[b]);
    left.forEach((i) => push(i, left.length === 1 ? `去了就${r.region.zh}制霸` : `${r.region.zh}只差 ${left.length} 縣`));
  }
  const byPop = Array.from({ length: N }, (_, i) => i)
    .filter((i) => v[i] === 0)
    .toSorted((a, b) => pop.rank[a] - pop.rank[b]);
  for (const i of byPop) push(i, `台灣人住宿第 ${pop.rank[i]} 名`);
  return out;
}

/** 名稱（分享圖、標題用）：去掉控制字元、最多 12 字 */
export const cleanName = (raw: string | null | undefined) =>
  [...(raw ?? "").replace(/[\p{Cc}\p{Cf}<>]/gu, "").trim()].slice(0, 12).join("");

export const PREF_ZH = PREFECTURES.map((p) => p.zh);
