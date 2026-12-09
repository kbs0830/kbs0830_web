import raw from "../data/aviation-stats.json";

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
const MONTH_NAMES_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** 英文版："2026-10" → "October 2026" */
export const ymLabelEn = (ym: string) => `${MONTH_NAMES_EN[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`;

/** 民航局各機場的英文名（資料裡是中文全名；英文版用這張表，沒列到的機場退回原名） */
export const AIRPORT_NAME_EN: Record<string, string> = {
  臺灣桃園國際機場: "Taiwan Taoyuan International Airport",
  高雄國際機場: "Kaohsiung International Airport",
  臺北松山國際機場: "Taipei Songshan Airport",
  花蓮機場: "Hualien Airport",
  臺東機場: "Taitung Airport",
  澎湖機場: "Penghu Airport",
  臺中國際機場: "Taichung International Airport",
  臺南機場: "Tainan Airport",
  嘉義機場: "Chiayi Airport",
  七美機場: "Qimei Airport",
  望安機場: "Wang-an Airport",
  蘭嶼機場: "Lanyu Airport",
  綠島機場: "Green Island Airport",
  金門機場: "Kinmen Airport",
  馬祖北竿機場: "Matsu Beigan Airport",
  馬祖南竿機場: "Matsu Nangan Airport",
  恆春機場: "Hengchun Airport",
};
