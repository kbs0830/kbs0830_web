// 2027 札幌雪祭 × 台灣春節連假（2026-12-02，流量研究第二輪 #1＋#2）：/tools/sapporo-snow-festival。
// 規則：日期只寫官方網站上讀到的；官方沒寫的（小樽雪燈之路、支笏湖冰濤等活動的 2027 日期）不寫數字。
// 雪祭：さっぽろ雪まつり官網首頁與大通、つどーむ會場頁（2026-12-02 讀）寫「2027年2月4日（木）～2月11日（木・祝）」，沒有標「予定」；
//   各會場詳細內容官網說 2026 年 12 月中旬起更新（目前頁面下半是 2026 年內容），所以改日期只要改 SNOW_FESTIVAL。
// 春節：台灣 2027 春節連假 2/4～2/10，來自 features/jp-holidays/lib/tw-jp-holidays.ts 的 TW_LONG（行政院人事行政總處 116 年辦公日曆）。
// 日本當週：2/4～2/10 不是日本國定假日，只有 2/11 建國記念の日（內閣府「国民の祝日」）。
import type { FaqItem } from "@/shared/registry/faq-sources";
import { addDays, holidaysOfYear, weekdayOf, WEEKDAY_EN, WEEKDAY_ZH } from "@/features/jp-holidays/lib/jp-holidays";
import { CAO_SOURCE, TW_LONG, TW_SOURCE } from "@/features/jp-holidays/lib/tw-jp-holidays";
import { cityMonthData, outfitFor } from "@/features/japan-weather/lib/fukuoka-climate";
import { jmaNormalsUrl } from "@/features/japan-weather/lib/city-guide";
import { OUTFIT_EN } from "@/features/japan-weather/lib/city-guide-en";
import { sunMid } from "@/features/japan-weather/lib/sun-text";

export const SNOW_UPDATED = "2026-12-02";
export const SNOW_FESTIVAL = { start: "2027-02-04", end: "2027-02-11" } as const;
export const SNOW_SOURCES = {
  top: { label: "さっぽろ雪まつり 公式サイト", labelEn: "Sapporo Snow Festival official site", url: "https://www.snowfes.com/" },
  odori: { label: "大通会場（公式）", labelEn: "Odori site (official)", url: "https://www.snowfes.com/sites/odori/" },
  tsudome: { label: "つどーむ会場（公式）", labelEn: "Tsudome site (official)", url: "https://www.snowfes.com/sites/tsudome/" },
  tw: { label: TW_SOURCE.label, labelEn: "Taiwan DGPA: government office calendar", url: TW_SOURCE.url },
  cao: { label: CAO_SOURCE.label, labelEn: "Cabinet Office of Japan: national holidays", url: CAO_SOURCE.url },
} as const;

const cny = TW_LONG[2027].find((l) => l.start === "2027-02-04")!;
const days = (a: string, b: string) => {
  const out: string[] = [];
  for (let d = a; d <= b; d = addDays(d, 1)) out.push(d);
  return out;
};

export const FESTIVAL_DAYS = days(SNOW_FESTIVAL.start, SNOW_FESTIVAL.end);
export const CNY = { start: cny.start, end: cny.end };
export const CNY_DAYS = days(cny.start, cny.end);
export const OVERLAP_DAYS = FESTIVAL_DAYS.filter((d) => CNY_DAYS.includes(d));
export const JP_HOLIDAY_DAYS = FESTIVAL_DAYS.filter((d) => holidaysOfYear(2027).some((h) => h.date === d));

export const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
export const wk = (d: string, en: boolean) => (en ? WEEKDAY_EN : WEEKDAY_ZH)[weekdayOf(d)];
export const rangeText = (a: string, b: string, en: boolean) => `${md(a)} (${wk(a, en)}) – ${md(b)} (${wk(b, en)})`;

export interface WinterMonth {
  month: number;
  low: number;
  high: number;
  snowDays?: number;
  tier: string;
  tierEn: string;
  summary: string;
  summaryEn: string;
  sun: ReturnType<typeof sunMid>;
}

/** 12、1、2 月：直接讀札幌每月天氣的資料（氣象廳平年值），不另抄一份 */
export const WINTER_MONTHS: WinterMonth[] = [12, 1, 2].map((m) => {
  const c = cityMonthData("sapporo")[m - 1];
  const o = outfitFor(c.high, c.low);
  return { month: m, low: c.low, high: c.high, snowDays: c.snowDays, tier: o.tier, tierEn: OUTFIT_EN[o.tier].tier, summary: o.summary, summaryEn: OUTFIT_EN[o.tier].summary, sun: sunMid("sapporo", m) };
});

const feb = WINTER_MONTHS[2];
const fest = `2027/2/4（四）～2/11（四・祝）`;
const festEn = "Feb 4 to Feb 11, 2027 (Thursday to Thursday; Feb 11 is a national holiday)";

export const SNOW_FAQ: FaqItem[] = [
  {
    q: "2027 札幌雪祭是幾月幾號？",
    a: `官方網站列的 2027 年さっぽろ雪まつり是 ${fest}，大通、つどーむ、すすきの三個會場同一組日期（截至 ${SNOW_UPDATED}，依官網）。各會場的雪像與活動內容官網說 12 月中旬起更新，出發前請再看一次。`,
    qEn: "When is the 2027 Sapporo Snow Festival?",
    aEn: `The official site lists the 2027 Sapporo Snow Festival as ${festEn}, with the same dates at the Odori, Tsudome and Susukino sites (as of December 2, 2026, per the official site). The site says venue details will be updated from mid-December, so check again before you go.`,
    source: { label: SNOW_SOURCES.top.label, labelEn: SNOW_SOURCES.top.labelEn, url: SNOW_SOURCES.top.url },
  },
  {
    q: "2027 春節連假跟札幌雪祭重疊幾天？",
    a: `台灣 2027 春節連假是 2/4（四）～2/10（三）共 7 天，雪祭是 2/4～2/11 共 8 天，所以整段春節連假都在雪祭期間內，重疊 ${OVERLAP_DAYS.length} 天；雪祭最後一天 2/11 已經是上班日。`,
    qEn: "How many days does the 2027 Lunar New Year holiday overlap with the Sapporo Snow Festival?",
    aEn: `Taiwan's 2027 Lunar New Year holiday runs Feb 4 (Thu) to Feb 10 (Wed), 7 days, and the festival runs Feb 4 to Feb 11, 8 days. The whole holiday falls inside the festival, an overlap of ${OVERLAP_DAYS.length} days; the last festival day, Feb 11, is already a working day in Taiwan.`,
    source: { label: SNOW_SOURCES.tw.label, labelEn: SNOW_SOURCES.tw.labelEn, url: SNOW_SOURCES.tw.url },
  },
  {
    q: "春節期間日本有放假嗎？",
    a: "沒有。日本 2027 年 2/4～2/10 不是國定假日，2/6、2/7 是一般週末；雪祭最後一天 2/11 是建國記念の日（國定假日）。所以那一週是台灣放假、日本照常的錯位。",
    qEn: "Is Japan on holiday during Lunar New Year?",
    aEn: "No. Feb 4 to Feb 10, 2027 are not national holidays in Japan; Feb 6 and 7 are an ordinary weekend. Only Feb 11, the last festival day, is a national holiday (National Foundation Day). So it is a holiday in Taiwan but a normal week in Japan.",
    source: { label: SNOW_SOURCES.cao.label, labelEn: SNOW_SOURCES.cao.labelEn, url: SNOW_SOURCES.cao.url },
  },
  {
    q: "北海道 2 月穿什麼？",
    a: `札幌 2 月平均最低 ${feb.low}°C、最高 ${feb.high}°C，建議「${feb.tier}」：${feb.summary}戴手套、帽子、圍巾，鞋底要防滑，因為路面常結冰（日本氣象廳 1991～2020 平年值，不是預報）。`,
    qEn: "What should I wear in Hokkaido in February?",
    aEn: `Sapporo in February averages a low of ${feb.low}°C and a high of ${feb.high}°C. Suggested outfit: "${feb.tierEn}". ${feb.summaryEn} Add gloves, a hat and a scarf, and wear non-slip soles because pavements are often icy (Japan Meteorological Agency 1991–2020 normals, not a forecast).`,
    source: { label: "気象庁：平年値（札幌）", labelEn: "Japan Meteorological Agency: normals (Sapporo)", url: jmaNormalsUrl("sapporo") ?? "https://www.jma.go.jp/jma/indexe.html" },
  },
  {
    q: "從台灣怎麼飛札幌？",
    a: "目的地是新千歲機場（CTS）。桃園、高雄出發的距離與大約飛行時間，在本站機場距離頁有算（桃園 tpe-cts、高雄 khh-cts）；哪些航空公司有直飛，看本站直飛總表。春節連假機位吃緊，要先訂。",
    qEn: "How do I fly to Sapporo from Taiwan?",
    aEn: "You land at New Chitose Airport (CTS). The distance and rough flight time from Taoyuan and Kaohsiung are on this site's airport distance pages (tpe-cts, khh-cts), and the direct flights table shows which airlines fly. Seats get tight over the holiday, so book early.",
  },
  {
    q: "新千歲機場到札幌市區要多久？",
    a: "搭 JR 快速「Airport」最快約 36～37 分鐘（日間），白天每小時 6 班，車站直結航廈（依 JR 北海道官網）。下雪天可能誤點，行程留餘裕。",
    qEn: "How long from New Chitose Airport to central Sapporo?",
    aEn: "The JR Rapid \"Airport\" takes about 36 to 37 minutes at best in the daytime, with six trains an hour, and the station is under the terminal (per JR Hokkaido). Snow can cause delays, so leave some margin.",
    source: { label: "JR 北海道：快速 Airport", labelEn: "JR Hokkaido: Rapid Airport", url: "https://www.jrhokkaido.co.jp/airport/" },
  },
];
