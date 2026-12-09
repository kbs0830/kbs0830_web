import config from "../data/datasets.json";
import type { Cand, DsId, PartyCount, PartyVote, Rec, RefCase, RefRec } from "./types";

// 資料集與指標的定義、歷屆時間軸的計算。純函式，不碰 DOM，單元測試在 model.test.ts。

export type MetricKind = "party" | "pv" | "turnout" | "share" | "aging";
export interface Metric {
  id: string;
  label: string;
  /** 怎麼畫：party＝第一名政黨上色、pv＝政黨票第一名、turnout＝投票率色階、share＝某個比例的色階、aging＝人口圖層（公投沒有 kind，用 id 對應） */
  kind?: MetricKind;
  /** share：從記錄取值的方式（VALUES 的 key） */
  value?: string;
  /** share：色階上限（%） */
  hi?: number;
  /** share：圖例標題 */
  long?: string;
  /** 提示文字範本：{name} 單位名、{v} 數值、{n} 記錄第 5 欄（有效票合計；村里長是村里數） */
  tip?: string;
  /** 地圖下方說明，{unit} 換成「縣市」或「鄉鎮市區」 */
  note?: string;
  /** 列表「第一名」欄的表頭（沒有就用資料集的） */
  tableWinner?: string;
}
export type DsKind = "candidate" | "party" | "referendum";
export interface TableUi {
  winner: string;
  lead: { head: string; value: string };
  last: { head: string; value: string };
}
/** 畫面細節（文字、面板區塊、列表欄位）；全部寫在 datasets.json 的 ui，名字限定在 vocab 裡 */
export interface DsUi {
  tipSuffix?: string;
  nodataNote?: string;
  /** 縣市層級那張圖要不要標「名義換黨」虛線（資料在 nominal.json） */
  nominal?: boolean;
  /** 歷屆時間軸下面的補充（只有縣市層級顯示） */
  historyNote?: string;
  runLabel?: string;
  panel?: string[];
  seatsLabel?: string;
  table?: TableUi;
  relation?: string[];
}
export interface DsDef {
  id: DsId;
  label: string;
  /** 檔名（public/election/<file>.json） */
  file: string;
  /** candidate＝有候選人姓名；party＝只有政黨；referendum＝同意／不同意 */
  kind: DsKind;
  /** 用「政黨」當單位（沒有候選人姓名） */
  partyOnly: boolean;
  /** 投票率色階的範圍（低於下限＝最淡、高於上限＝最深） */
  turnoutRange: [number, number];
  metrics: Metric[];
  ui: DsUi;
}

// 資料集定義來自 datasets.json（election-analysis 的 config/datasets.json，sync-election.js 複製過來）：
// 新增資料集只要改那份設定；只有「記錄的形狀」是程式（VALUES、面板區塊 BLOCKS、列表欄位 LEAD／LAST），設定用名字引用它們。
// 人口圖層（2026-11-30）：每個資料集都能直接畫「老年人口占比」，人口資料在 pop.json（features/election-map/lib/pop.ts）；是網站自己的圖層，不在資料集設定裡
const POP_LAYER: Metric = { id: "aging", label: "老年人口占比", kind: "aging" };

export const DS: DsDef[] = config.datasets.map((d) => ({
  id: d.id,
  label: d.label,
  file: d.file,
  kind: d.kind as DsKind,
  partyOnly: d.kind === "party",
  turnoutRange: d.turnoutRange as [number, number],
  metrics: [...(d.metrics as Metric[]), POP_LAYER],
  ui: d.ui as DsUi,
}));
export const dsDef = (id: DsId): DsDef => DS.find((d) => d.id === id) ?? DS[0];
export const DS_LABEL: Record<DsId, string> = Object.fromEntries(DS.map((d) => [d.id, d.label]));
export const isRefDs = (id: DsId): boolean => dsDef(id).kind === "referendum";
export const metricOf = (id: DsId, metric: string): Metric | undefined => dsDef(id).metrics.find((m) => m.id === metric);
/** 設定檔裡允許的名字（Python 的 validate 與網站的測試都對這份檢查） */
export const VOCAB = config.vocab;
/** 程式裡實作了的名字（跟 vocab 一模一樣才行，modular.test.ts 會對）：面板區塊、列表「領先」與「最後一欄」的算法 */
export const PANEL_BLOCKS = ["stats", "villageStats", "pv", "seats"] as const;
export const TABLE_LEADS = ["pt", "villages"] as const;
export const TABLE_LASTS = ["turnout", "indep", "affilFemale"] as const;
export type PanelBlock = (typeof PANEL_BLOCKS)[number];
export type TableLead = (typeof TABLE_LEADS)[number];
export type TableLast = (typeof TABLE_LASTS)[number];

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

/** share 類指標「從記錄取值」的方式；設定檔的 value 用名字引用（名字清單在 datasets.json 的 vocab.value） */
export const VALUES: Record<string, (r: Rec) => number> = {
  indep: (r) => indepOf(r),
  affil: (r) => 100 - indepOf(r),
  female: (r) => {
    const [n, , f] = villageOf(r);
    return (f / n) * 100;
  },
  unopp: (r) => {
    const [n, , , u] = villageOf(r);
    return (u / n) * 100;
  },
};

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
