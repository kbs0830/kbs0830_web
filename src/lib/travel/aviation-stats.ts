import raw from "./aviation-stats.json";

// 台日航空旅客統計（2026-11-30）：民航局「各機場營運量」＋日本政府観光局 JNTO「訪日外客統計」。
// JSON 由 scripts/build-aviation-stats.py 產生（每月重跑一次，民航局的月份會累積）；這裡只做衍生計算，純函式、不讀檔。

export interface PaxRecord {
  flights: number;
  total: number;
  intl: number;
  cross: number;
  domestic: number;
  transit: number;
}
export interface AirportRow extends PaxRecord {
  name: string;
}
export interface AviationData {
  updated: string;
  caa: { period: string; url: string };
  jnto: { through: string; url: string };
  taiwanAnnual: Record<string, PaxRecord>;
  taiwanMonthly: Record<string, PaxRecord>;
  airports: Record<string, AirportRow[]>;
  japan: Record<"total" | "taiwan" | "korea" | "china" | "hongkong" | "usa", Record<string, number>>;
}

export const data = raw as AviationData;

/** 某年 1～throughMonth 月的合計（缺任何一個月就回 null，不拿不完整的數字去比） */
export function sumMonths(series: Record<string, number>, year: number, throughMonth = 12): number | null {
  let sum = 0;
  for (let m = 1; m <= throughMonth; m++) {
    const v = series[`${year}-${String(m).padStart(2, "0")}`];
    if (v === undefined) return null;
    sum += v;
  }
  return sum;
}

/** 某年 12 個月的數列；還沒到的月份是 null（折線在那裡斷掉，不補 0） */
export function monthsOfYear(series: Record<string, number>, year: number): (number | null)[] {
  return Array.from({ length: 12 }, (_, i) => series[`${year}-${String(i + 1).padStart(2, "0")}`] ?? null);
}

/** 單月最高紀錄 */
export function peak(series: Record<string, number>): { ym: string; value: number } {
  let best = { ym: "", value: 0 };
  for (const [ym, value] of Object.entries(series)) if (value > best.value) best = { ym, value };
  return best;
}

/** 民航局「國際＋兩岸」旅客（人次，進出境各算一次，含過境） */
export const intlPax = (r: PaxRecord) => r.intl + r.cross;

export interface IndexPoint {
  year: number;
  japan: number | null;
  taiwan: number | null;
}

/** 以 base 年 = 100 的兩條指數：訪日台灣旅客（JNTO 全年合計）、台灣國際＋兩岸航線旅客（民航局） */
export function indexSeries(from = 2016, to?: number, base = 2019): IndexPoint[] {
  const last = to ?? Math.max(...Object.keys(data.taiwanAnnual).map(Number));
  const baseJapan = sumMonths(data.japan.taiwan, base);
  const baseTaiwan = data.taiwanAnnual[String(base)] ? intlPax(data.taiwanAnnual[String(base)]) : null;
  const out: IndexPoint[] = [];
  for (let year = from; year <= last; year++) {
    const j = sumMonths(data.japan.taiwan, year);
    const t = data.taiwanAnnual[String(year)];
    out.push({
      year,
      japan: j !== null && baseJapan ? (j / baseJapan) * 100 : null,
      taiwan: t && baseTaiwan ? (intlPax(t) / baseTaiwan) * 100 : null,
    });
  }
  return out;
}

/** 民國年月 "2026-10" → "2026 年 10 月" */
export const ymLabel = (ym: string) => `${ym.slice(0, 4)} 年 ${Number(ym.slice(5))} 月`;
