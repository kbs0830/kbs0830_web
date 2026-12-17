import type { FaqSource } from "@/shared/registry/faq-sources";
import type { JpCityId } from "@/shared/registry/weather-cities";

// 日本櫻花開花、滿開「平年值」（2026-12-02，流量第二輪③）。
// 來源：氣象廳「生物季節觀測」的平年日（1991～2020 年平均；2027 年開花頁的「平年日」欄，2026-12-02 讀取）。
// 開花：https://www.data.jma.go.jp/sakura/data/sakura_kaika.html　滿開：https://www.data.jma.go.jp/sakura/data/sakura_mankai.html
// 平年值之外，另放一份「別家公布的預測」（JMC_2027_1，只放新聞稿核對得到的數字）；本站不做自己的預測。
// 沒有 server-only：頁面、測試、sitemap 都讀。

export interface SakuraNormal {
  id: JpCityId;
  /** 氣象廳的觀測站名（日文） */
  station: string;
  /** 觀測的品種：someiyoshino＝染井吉野、hikan＝寒緋櫻（沖繩） */
  species: "someiyoshino" | "hikan";
  /** 開花日平年值（月-日） */
  bloom: [number, number];
  /** 滿開日平年值（月-日） */
  full: [number, number];
}

export const SAKURA_NORMALS: SakuraNormal[] = [
  { id: "naha", station: "那覇", species: "hikan", bloom: [1, 16], full: [2, 4] },
  { id: "fk", station: "福岡", species: "someiyoshino", bloom: [3, 22], full: [3, 31] },
  { id: "tokyo", station: "東京", species: "someiyoshino", bloom: [3, 24], full: [3, 31] },
  { id: "nagoya", station: "名古屋", species: "someiyoshino", bloom: [3, 24], full: [4, 2] },
  { id: "hiroshima", station: "広島", species: "someiyoshino", bloom: [3, 25], full: [4, 3] },
  { id: "kyoto", station: "京都", species: "someiyoshino", bloom: [3, 26], full: [4, 4] },
  { id: "osaka", station: "大阪", species: "someiyoshino", bloom: [3, 27], full: [4, 4] },
  { id: "sendai", station: "仙台", species: "someiyoshino", bloom: [4, 8], full: [4, 13] },
  // 2026-12-08 追加（氣象廳生物季節觀測 平年日，同一頁 sakura_kaika／sakura_mankai 讀取；觀測站名同天氣頁，染井吉野）
  { id: "kumamoto", station: "熊本", species: "someiyoshino", bloom: [3, 22], full: [4, 1] },
  { id: "kagoshima", station: "鹿児島", species: "someiyoshino", bloom: [3, 26], full: [4, 5] },
  { id: "hakodate", station: "函館", species: "someiyoshino", bloom: [4, 28], full: [5, 2] },
  { id: "kanazawa", station: "金沢", species: "someiyoshino", bloom: [4, 3], full: [4, 8] },
  { id: "sapporo", station: "札幌", species: "someiyoshino", bloom: [5, 1], full: [5, 6] },
];

/** 日期檢查下拉的地區順序（南 → 北）。client 元件不能 import koyo/data.ts（整份 58 站會跟進 bundle），所以抄一份字串；koyo/lib/data.test.ts 對照 REGIONS，改了會被擋 */
export const REGION_ORDER = ["沖繩", "九州・山口", "四國", "中國地方", "近畿", "東海", "關東・甲信", "北陸", "東北", "北海道"];

export const JMA_SAKURA_KAIKA: FaqSource = { label: "気象庁：さくらの開花（平年日）", labelEn: "JMA: cherry blossom first bloom (normal dates)", url: "https://www.data.jma.go.jp/sakura/data/sakura_kaika.html" };
export const JMA_SAKURA_MANKAI: FaqSource = { label: "気象庁：さくらの満開（平年日）", labelEn: "JMA: cherry blossom full bloom (normal dates)", url: "https://www.data.jma.go.jp/sakura/data/sakura_mankai.html" };

/** 官方／權威機構的開花預測頁（我們不自己預測）。氣象廳本身不發布開花預測，只公布觀測紀錄與平年值 */
export const SAKURA_FORECASTS = [
  { zh: "日本氣象協會 tenki.jp 櫻花開花預測", en: "Japan Weather Association (tenki.jp) bloom forecast", ja: "日本気象協会 tenki.jp 桜開花予想", url: "https://tenki.jp/sakura/expectation/" },
  { zh: "Weathernews 櫻花前線預測", en: "Weathernews cherry blossom forecast", ja: "ウェザーニュース 桜開花予想", url: "https://weathernews.jp/sakura/" },
] as const;

/** 沒有年份的日期 → 該年的 UTC 日序（用 2027，平年值沒有閏日問題；只拿來比大小、算天數） */
export const dayOfYear = ([m, d]: [number, number]) => Math.round((Date.UTC(2027, m - 1, d) - Date.UTC(2027, 0, 1)) / 86_400_000);
const fromDay = (n: number): [number, number] => {
  const t = new Date(Date.UTC(2027, 0, 1 + n));
  return [t.getUTCMonth() + 1, t.getUTCDate()];
};

/** 建議安排的區間：滿開前 3 天到滿開後 4 天（花期通常開花後約 2 週、滿開後約 1 週落花；這是本站的粗略抓法，不是官方說法） */
export function viewingWindow(n: SakuraNormal): [[number, number], [number, number]] {
  const f = dayOfYear(n.full);
  return [fromDay(f - 3), fromDay(f + 4)];
}

/** 開花到滿開差幾天 */
export const bloomToFull = (n: SakuraNormal) => dayOfYear(n.full) - dayOfYear(n.bloom);

export const fmtMD = ([m, d]: [number, number], locale: "zh-Hant" | "en" | "ja") => {
  if (locale === "en") return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun"][m - 1]} ${d}`;
  return locale === "ja" ? `${m}月${d}日` : `${m}/${d}`;
};

/** 2026 年實際跟平年的差（天，負＝比平年早）：氣象廳 2027 年開花頁的「昨年日」欄（2026-12-02 讀取），拿來說明每年會前後差一週以上 */
export const LAST_YEAR_DIFF: Partial<Record<JpCityId, { bloom: [number, number]; diff: number }>> = {
  tokyo: { bloom: [3, 19], diff: -5 },
  fk: { bloom: [3, 24], diff: 2 },
  sapporo: { bloom: [4, 18], diff: -13 },
};


/** 日本気象株式会社（JMC）「2027 年第 1 回 桜の開花予想」（2026-12-17 公布，PR TIMES 新聞稿）。
 *  開花日取自新聞稿裡的預測圖（站主與總機 2026-12-17 對照）：札幌 4/20、青森 4/10、金澤 3/28、仙台 3/31、京都 3/24、福岡 3/22、東京 3/19、名古屋 3/20、大阪 3/24。
 *  只有開花、沒有滿開；廣島、長野不在圖上，青森本頁沒有這一城，都不放。沒預測的城市維持平年值並標「平年值」，不要自己補。
 *  diff＝預測開花日減平年值（天，負＝比平年早），由單元測試對照 SAKURA_NORMALS。 */
export const JMC_2027_1 = {
  issuer: "日本気象株式会社（JMC）",
  edition: "第 1 回",
  issued: "2026-12-17",
  /** 新聞稿網址 */
  url: "https://prtimes.jp/main/html/rd/p/000000022.000135496.html",
  bloom: {
    fk: { date: [3, 22] as [number, number], diff: 0 },
    tokyo: { date: [3, 19] as [number, number], diff: -5 },
    kyoto: { date: [3, 24] as [number, number], diff: -2 },
    osaka: { date: [3, 24] as [number, number], diff: -3 },
    nagoya: { date: [3, 20] as [number, number], diff: -4 },
    kanazawa: { date: [3, 28] as [number, number], diff: -6 },
    sendai: { date: [3, 31] as [number, number], diff: -8 },
    sapporo: { date: [4, 20] as [number, number], diff: -11 },
  } satisfies Partial<Record<JpCityId, { date: [number, number]; diff: number }>>,
  /** 九州的區域展望（新聞稿文字） */
  kyushu: "平年並みか遅め",
} as const;

export const jmcBloom = (id: JpCityId): { date: [number, number]; diff: number } | undefined => (JMC_2027_1.bloom as Partial<Record<JpCityId, { date: [number, number]; diff: number }>>)[id];
