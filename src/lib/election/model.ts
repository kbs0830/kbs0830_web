import type { Cand, DsId, PartyCount, PartyVote, Rec, RefCase, RefRec } from "./types";

// 資料集與指標的定義、歷屆時間軸的計算。純函式，不碰 DOM，單元測試在 model.test.ts。

export interface Metric {
  id: string;
  label: string;
}
export interface DsDef {
  id: DsId;
  label: string;
  /** 檔名（public/election/<file>.json） */
  file: string;
  /** 用「政黨」當單位（沒有候選人姓名） */
  partyOnly: boolean;
  metrics: Metric[];
}

// 人口圖層（2026-11-30）：每個資料集都能直接畫「老年人口占比」，人口資料在 pop.json（lib/election/pop.ts）
const POP_LAYER: Metric = { id: "aging", label: "老年人口占比" };

export const DS: DsDef[] = [
  { id: "M", label: "縣市長", file: "m", partyOnly: false, metrics: [{ id: "party", label: "政黨" }, { id: "turnout", label: "投票率" }, POP_LAYER] },
  { id: "P", label: "總統", file: "p", partyOnly: false, metrics: [{ id: "party", label: "政黨" }, { id: "turnout", label: "投票率" }, POP_LAYER] },
  {
    id: "L",
    label: "立委",
    file: "l",
    partyOnly: true,
    metrics: [{ id: "party", label: "區域最大政黨" }, { id: "pv", label: "政黨票最大政黨" }, { id: "turnout", label: "投票率" }, { id: "indep", label: "區域無黨籍占比" }, POP_LAYER],
  },
  {
    id: "R",
    label: "公投",
    file: "ref",
    partyOnly: false,
    metrics: [{ id: "agree", label: "同意率" }, { id: "turnout", label: "投票率" }, { id: "thr", label: "同意/選舉人" }, POP_LAYER],
  },
  { id: "C", label: "議員", file: "c", partyOnly: true, metrics: [{ id: "party", label: "最大政黨" }, { id: "indep", label: "無黨籍占比" }, POP_LAYER] },
  {
    id: "V",
    label: "村里長",
    file: "v",
    partyOnly: true,
    metrics: [
      { id: "party", label: "最多里長政黨" },
      { id: "affil", label: "政黨籍占比" },
      { id: "female", label: "女性占比" },
      { id: "unopp", label: "無競爭占比" },
      { id: "turnout", label: "投票率" },
      POP_LAYER,
    ],
  },
];
export const dsDef = (id: DsId): DsDef => DS.find((d) => d.id === id) ?? DS[0];
export const DS_LABEL: Record<DsId, string> = { M: "縣市長", P: "總統", L: "立委", R: "公投", C: "議員", V: "村里長" };

/** 投票率色階的範圍（低於下限＝最淡、高於上限＝最深） */
export const TURNOUT_RANGE: Record<DsId, [number, number]> = { M: [45, 90], P: [45, 90], L: [45, 90], C: [45, 90], V: [45, 90], R: [20, 75] };
/** 村里長的比例類指標：色階上限 */
export const VILLAGE_HI: Record<string, number> = { affil: 60, female: 60, unopp: 100 };
export const VILLAGE_LABEL: Record<string, string> = { affil: "政黨籍里長占比", female: "女性里長占比", unopp: "無競爭（只有 1 人參選）村里占比" };

/** 手機上太小、手指點不準的縣市＋離島：地圖上方另外給一排按鈕 */
export const QUICK_PICKS = ["台北市", "基隆市", "新竹市", "嘉義市", "澎湖縣", "金門縣", "連江縣"];
/** 縣市層級地圖上太小、不放文字標籤的縣市 */
export const NO_LABEL = new Set(["台北市", "基隆市", "新竹市", "嘉義市"]);
/** 同名的縣與市：標籤要寫全名，不能只留「新竹」 */
const FULL_NAME_LABEL = new Set(["新竹縣", "嘉義縣"]);
export const countyLabel = (k: string): string => (FULL_NAME_LABEL.has(k) ? k : k.replace(/[縣市]$/, ""));

// ── 各資料集額外欄位的取法 ─────────────────────────────────────────
export const winnerOf = (r: Rec): Cand => r[0][0];
export const seatsOf = (r: Rec): PartyCount[] | null => (r[5] as PartyCount[] | null | undefined) ?? null;
export const indepOf = (r: Rec): number => Number(r[6] ?? 0);
export const pvOf = (r: Rec): PartyVote | null => (r[7] as PartyVote | null | undefined) ?? null;
export type VillageExt = [villages: number, cands: number, female: number, unopposed: number, pending: number];
export const villageOf = (r: Rec): VillageExt => r[5] as VillageExt;

/** 村里長的比例指標值（%） */
export function villageValue(metric: string, r: Rec): number {
  const [n, , f, u] = villageOf(r);
  if (metric === "affil") return 100 - indepOf(r);
  if (metric === "female") return (f / n) * 100;
  return (u / n) * 100;
}

// ── 公投 ─────────────────────────────────────────────────────────
export interface RefView {
  agree: number;
  disagree: number;
  electors: number;
  ballots: number;
  /** 同意率（同意／(同意＋不同意)） */
  ag: number;
  /** 投票率 */
  to: number | null;
  /** 同意票占選舉人 */
  th: number | null;
}
export function refView(r: RefRec): RefView {
  const [a, d, e, b] = r;
  return { agree: a, disagree: d, electors: e, ballots: b, ag: (a / (a + d)) * 100, to: e ? (b / e) * 100 : null, th: e ? (a / e) * 100 : null };
}
export function refTotal(recs: Iterable<RefRec>): RefRec {
  const t: [number, number, number, number] = [0, 0, 0, 0];
  for (const r of recs) for (let i = 0; i < 4; i++) t[i] += r[i];
  return t;
}

export interface RefEvent {
  /** 投票日 */
  k: string;
  label: string;
  cases: RefCase[];
}
/** 公投案件依投票日分組；同一年有兩個投票日時標「年·月」 */
export function refEvents(cases: RefCase[]): RefEvent[] {
  const by = new Map<string, RefCase[]>();
  for (const c of cases) by.set(c.date, [...(by.get(c.date) ?? []), c]);
  const dates = [...by.keys()].toSorted();
  const perYear = new Map<string, number>();
  for (const d of dates) perYear.set(d.slice(0, 4), (perYear.get(d.slice(0, 4)) ?? 0) + 1);
  return dates.map((d) => ({
    k: d,
    label: (perYear.get(d.slice(0, 4)) ?? 0) > 1 ? `${d.slice(0, 4)}·${Number(d.slice(5, 7))}月` : d.slice(0, 4),
    cases: (by.get(d) ?? []).toSorted((a, b) => a.no - b.no),
  }));
}

// ── 歷屆時間軸 ───────────────────────────────────────────────────
export interface HistRow {
  /** 輪次鍵 */
  c: string;
  /** 選舉日 */
  d: string;
  /** 第一名的名字 */
  w: string;
  /** 第一名的政黨序號 */
  p: number;
  pct: number;
  /** 領先第二名（百分點） */
  m: number;
  to: number | null;
  mv: number;
}

export function historyRows(cycles: string[], dates: Record<string, string>, get: (cyc: string) => Rec | undefined): HistRow[] {
  const rows: HistRow[] = [];
  for (const c of cycles) {
    const r = get(c);
    if (r) rows.push({ c, d: dates[c], w: r[0][0][0], p: r[0][0][1], pct: r[0][0][2], m: r[1], to: r[2], mv: r[3] });
  }
  return rows;
}

export interface HistSummary {
  /** 目前這個政黨連續當選幾屆（含最新一屆） */
  terms: number;
  /** 這一段的第一次當選日到最新一屆的選舉日，幾年 */
  years: number;
  /** 這一段從哪一輪開始 */
  since: string;
  /** 歷來換黨次數 */
  flips: number;
  /** 歷來共幾段「同一政黨連續」 */
  runs: number;
  /** terms 為 1（剛換黨）時：前一段是哪個政黨、連續幾屆 */
  prev: { party: number; terms: number } | null;
}

export function summarize(hs: HistRow[]): HistSummary | null {
  if (hs.length < 2) return null;
  let i = hs.length - 1;
  while (i > 0 && hs[i - 1].p === hs[i].p) i--;
  const terms = hs.length - i;
  const years = (new Date(hs[hs.length - 1].d).getTime() - new Date(hs[i].d).getTime()) / 31_557_600_000;
  let flips = 0;
  for (let j = 1; j < hs.length; j++) if (hs[j].p !== hs[j - 1].p) flips++;
  let prev: HistSummary["prev"] = null;
  if (terms === 1) {
    const j = i - 1;
    let e = j;
    while (e > 0 && hs[e - 1].p === hs[j].p) e--;
    prev = { party: hs[j].p, terms: j - e + 1 };
  }
  return { terms, years, since: hs[i].c, flips, runs: flips + 1, prev };
}

/** 選舉日 → 年（含小數），畫時間軸用 */
export function yearFrac(date: string): number {
  const t = new Date(date);
  const y = t.getUTCFullYear();
  return y + (t.getTime() - Date.UTC(y, 0, 1)) / 31_557_600_000;
}
