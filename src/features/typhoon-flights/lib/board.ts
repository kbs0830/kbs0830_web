import type { Flight } from "@/features/airports/lib/airport-board";

// 小港看板 → 這頁要的數字（純函式；看板資料來自 features/airports 的 getBoards().khh，3 分鐘快取，這裡不另外抓）。
// 看板的「狀態」只有機場自己寫的：取消、延誤（延遲）、其餘。這頁照看板數，不推測原因（颱風、機務、航管都可能）。

/** 日本的機場（IATA）：小港看板只有代碼跟中文地名，用代碼判斷。涵蓋台灣有定期航班飛過的日本機場，新增航線時補 */
export const JP_AIRPORTS = new Set([
  "FUK", "KIX", "ITM", "NRT", "HND", "NGO", "CTS", "OKA", "SDJ", "KMJ", "KOJ", "HIJ", "OKJ", "TAK", "KMQ", "HKD", "TOY", "KIJ",
  "UKB", "OIT", "NGS", "FSZ", "MMJ", "IBR", "KMI", "AOJ", "ISG", "SHM", "AKJ", "AXT", "FKS", "HNA", "GAJ", "ONJ", "OBO", "KUH",
  "MMB", "TKS", "MYJ", "UBJ", "YGJ", "KKJ", "HSG", "SYO", "UEO", "RIS", "MMY",
]);

export const isJapan = (f: Flight) => f.intl && JP_AIRPORTS.has(f.placeCode);

export interface CityRow {
  code: string;
  name: string;
  total: number;
  cancelled: number;
  delayed: number;
}

export interface Counts {
  total: number;
  cancelled: number;
  delayed: number;
}

export type BoardLevel = "normal" | "some" | "heavy";

export interface BoardSummary extends Counts {
  /** 取消占全部班次的比例（0～100，四捨五入） */
  cancelledPct: number;
  level: BoardLevel;
  japan: Counts & { cities: CityRow[] };
  /** 小港⇄福岡：出發（小港→福岡）、抵達（福岡→小港），照表定時間排 */
  fuk: Counts & { dep: Flight[]; arr: Flight[] };
}

const count = (xs: Flight[]): Counts => ({
  total: xs.length,
  cancelled: xs.filter((f) => f.kind === "cancelled").length,
  delayed: xs.filter((f) => f.kind === "delayed").length,
});

const bySched = (a: Flight, b: Flight) => a.sched.localeCompare(b.sched) || a.code.localeCompare(b.code);

/**
 * 看板整體狀況的分級（只是把看板的數字講成白話，不是預測）：
 *   heavy＝取消 ≥ 10 班而且 ≥ 15%：大面積取消的樣子（颱風停飛日通常是這種）
 *   some ＝有取消，或延誤 ≥ 5 班
 *   normal＝其餘
 */
export function levelOf(c: Counts): BoardLevel {
  if (c.total > 0 && c.cancelled >= 10 && c.cancelled / c.total >= 0.15) return "heavy";
  if (c.cancelled > 0 || c.delayed >= 5) return "some";
  return "normal";
}

export function summarizeBoard(flights: Flight[]): BoardSummary {
  const all = count(flights);
  const jp = flights.filter(isJapan);
  const cities = new Map<string, CityRow>();
  for (const f of jp) {
    const row = cities.get(f.placeCode) ?? { code: f.placeCode, name: f.place || f.placeCode, total: 0, cancelled: 0, delayed: 0 };
    row.total++;
    if (f.kind === "cancelled") row.cancelled++;
    if (f.kind === "delayed") row.delayed++;
    cities.set(f.placeCode, row);
  }
  const fuk = jp.filter((f) => f.placeCode === "FUK");
  return {
    ...all,
    cancelledPct: all.total ? Math.round((all.cancelled / all.total) * 100) : 0,
    level: levelOf(all),
    japan: { ...count(jp), cities: [...cities.values()].toSorted((a, b) => b.total - a.total || a.code.localeCompare(b.code)) },
    fuk: { ...count(fuk), dep: fuk.filter((f) => f.dir === "dep").toSorted(bySched), arr: fuk.filter((f) => f.dir === "arr").toSorted(bySched) },
  };
}
