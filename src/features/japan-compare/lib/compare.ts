import { addDays } from "@/features/jp-holidays/lib/jp-holidays";
import { isPeakKind, jpPeriods, rate, type JpPeriod, type Rating } from "@/features/leave-planner/lib/planner";
import { WEATHER_CITY_IDS, type JpCityId } from "@/shared/registry/weather-cities";

// 春節／228 去日本哪個城市比較器（2026-12-14）：純函式與型別。沒有 JSON、沒有 server-only，client 元件可以直接 import。
// 資料（氣候常年值、直飛週班次）在 data.ts 於伺服器端組好，當 props 傳給畫面。
// 規則：氣候是「常年值」不是預報；直飛是「表定每週班次」不是有票；日本人潮只算日本自己的假期（jpPeriods），不編數字。

/** 台灣出發的四個機場（順序＝畫面順序） */
export const TW_ORIGINS = [
  { code: "TPE", name: "桃園" },
  { code: "KHH", name: "高雄" },
  { code: "TSA", name: "松山" },
  { code: "RMQ", name: "台中" },
] as const;
export type TwOrigin = (typeof TW_ORIGINS)[number]["code"];

/** 城市 → 去那裡降落的機場。京都沒有機場，用關西（KIX）；東京成田＋羽田兩個都算；金澤是小松 */
export const CITY_AIRPORTS: Record<JpCityId, readonly string[]> = {
  fk: ["FUK"],
  osaka: ["KIX"],
  tokyo: ["NRT", "HND"],
  sapporo: ["CTS"],
  naha: ["OKA"],
  kyoto: ["KIX"],
  nagoya: ["NGO"],
  hiroshima: ["HIJ"],
  sendai: ["SDJ"],
  kumamoto: ["KMJ"],
  kagoshima: ["KOJ"],
  hakodate: ["HKD"],
  kanazawa: ["KMQ"],
  okayama: ["OKJ"],
  yonago: ["YGJ"],
  miyazaki: ["KMI"],
  saga: ["HSG"],
  takamatsu: ["TAK"],
  matsuyama: ["MYJ"],
  niigata: ["KIJ"],
};

/** 穿著建議（只有英文、日文版由伺服器端查好帶進來；中文版畫面照舊用 outfitFor，不多傳資料） */
export interface CompareOutfit {
  tier: string;
  summary: string;
  items: string[];
}

export interface CompareMonth {
  high: number;
  low: number;
  /** 日降水量 1 mm 以上的天數（平年值／近 10 年平均） */
  rainyDays: number;
  snowDays?: number;
  /** 這個月的固定特色（city-guide 查證過的，沒有就是空陣列） */
  highlights: string[];
  outfit?: CompareOutfit;
}

export interface CompareCity {
  id: JpCityId;
  zh: string;
  /** 畫面上顯示的城市名（中文版＝zh；英文、日文版是各自語言的名字） */
  name: string;
  /** 氣候數字的來源：jma＝氣象廳平年値 1991～2020；era5＝Open-Meteo 近 10 年平均 */
  data: "jma" | "era5";
  airports: string[];
  /** 12 個月（第 0 個是 1 月） */
  months: CompareMonth[];
  /** 台灣各機場飛到這個城市的表定每週班次（去程；沒有直飛＝0） */
  flights: Record<TwOrigin, number>;
}

export const SOURCE_TEXT = {
  jma: "日本氣象廳「平年値」1991～2020 年",
  era5: "Open-Meteo 歷史天氣（ERA5 再分析）2015～2024 年平均",
} as const;

export const DEFAULT_START = "2027-02-04";
export const DEFAULT_DAYS = 7;
export const DEFAULT_CITIES: JpCityId[] = ["fk", "sapporo", "osaka"];
export const MIN_DAYS = 2;
export const MAX_DAYS = 14;
export const MIN_CITIES = 2;
export const MAX_CITIES = 3;

/** 快速選日期：2027 年春節（人事行政總處辦公日曆 2/4～2/10）、228 連假（2/27～3/1）等；日期對得上 jp-holidays 的 TW_LONG */
export const PRESETS: { key: string; label: string; start: string; days: number }[] = [
  { key: "cny", label: "春節 2/4～2/10", start: "2027-02-04", days: 7 },
  { key: "228", label: "228 連假 2/27～3/1", start: "2027-02-27", days: 3 },
  { key: "qm", label: "清明 4/3～4/6", start: "2027-04-03", days: 4 },
  { key: "lb", label: "勞動節 4/30～5/2", start: "2027-04-30", days: 3 },
  { key: "ng", label: "國慶 10/9～10/11", start: "2027-10-09", days: 3 },
];

export const isCityId = (s: string): s is JpCityId => (WEATHER_CITY_IDS as readonly string[]).includes(s);

/** 網址的日期：YYYY-MM-DD 而且真的有這天（2027-02-30 不行），年份在 2022～2099（jp-holidays 支援範圍） */
export function parseDate(s: string | null): string | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const y = Number(s.slice(0, 4));
  if (y < 2022 || y > 2099) return null;
  const d = new Date(Date.UTC(y, Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10))));
  return d.toISOString().slice(0, 10) === s ? s : null;
}

export function parseDays(s: string | null): number | null {
  if (!s || !/^\d{1,2}$/.test(s)) return null;
  const n = Number(s);
  return n >= MIN_DAYS && n <= MAX_DAYS ? n : null;
}

/** 網址的城市（逗號分隔）：只收認得的、去重、最多 3 個；不到 2 個就當沒帶 */
export function parseCities(s: string | null): JpCityId[] | null {
  if (!s) return null;
  const list = [...new Set(s.split(",").filter(isCityId))].slice(0, MAX_CITIES);
  return list.length >= MIN_CITIES ? list : null;
}

export const tripEnd = (start: string, days: number) => addDays(start, days - 1);

/** 用哪個月的常年值：行程正中間那天所在的月份（228 連假 2/27～3/1 → 中間是 2/28 → 2 月） */
export const tripMonth = (start: string, days: number) => Number(addDays(start, Math.floor((days - 1) / 2)).slice(5, 7));

/** 行程是否跨月（跨月時畫面提醒「以 N 月計」） */
export const spansMonths = (start: string, days: number) => start.slice(0, 7) !== tripEnd(start, days).slice(0, 7);

export interface Crowd {
  rating: Rating;
  /** 跟行程重疊的人潮期（年末年始、黃金週、お盆、シルバーウィーク）天數 */
  peakDays: number;
  /** 跟行程重疊的一般三連休天數 */
  longDays: number;
  /** 跟行程有交集的日本連休／人潮期（只列出名稱與日期，不編人潮數字） */
  periods: (JpPeriod & { overlap: number })[];
}

const dayCount = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000) + 1;

/** 這幾天日本是不是連假人潮期。日本全國同一組日期，不分城市（沒有各城市自己的人潮資料，不編） */
export function japanCrowd(start: string, days: number): Crowd {
  const end = tripEnd(start, days);
  const periods = jpPeriods(start, end).map((p) => {
    const s = p.start > start ? p.start : start;
    const e = p.end < end ? p.end : end;
    return { ...p, overlap: e >= s ? dayCount(s, e) : 0 };
  });
  const hit = periods.filter((p) => p.overlap > 0);
  const peakDays = hit.filter((p) => isPeakKind(p.kind)).reduce((n, p) => n + p.overlap, 0);
  const longDays = hit.filter((p) => !isPeakKind(p.kind)).reduce((n, p) => n + p.overlap, 0);
  return { rating: rate(peakDays, longDays), peakDays, longDays, periods: hit };
}

export const totalFlights = (c: CompareCity) => TW_ORIGINS.reduce((n, o) => n + c.flights[o.code], 0);

/** 想要的排序鍵 → 這個城市在指定月份的數值（排名區用） */
export type RankKey = "high" | "rain" | "flights";
export const rankValue = (c: CompareCity, month: number, key: RankKey): number => {
  const m = c.months[month - 1];
  return key === "high" ? m.high : key === "rain" ? m.rainyDays : totalFlights(c);
};

/** 在 cities 裡挑某個數值最大／最小的城市；全部一樣大（或不到 2 個）回 null，不硬選 */
export function extreme(cities: readonly CompareCity[], value: (c: CompareCity) => number, which: "max" | "min"): CompareCity | null {
  if (cities.length < 2) return null;
  const sorted = cities.toSorted((a, b) => (which === "max" ? value(b) - value(a) : value(a) - value(b)));
  return value(sorted[0]) === value(sorted[1]) ? null : sorted[0];
}

export const fmtDay = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
/** 2/4～2/10（英文 2/4–2/10、日文 2/4〜2/10） */
export const fmtRange = (start: string, days: number, dash = "～") => `${fmtDay(start)}${dash}${fmtDay(tripEnd(start, days))}`;
export const deg = (n: number) => `${Math.round(n * 10) / 10}`;
