import data from "@/lib/travel/climate-data.json";
import jma from "@/lib/travel/jma-normals.json";
import { jpCity, type JpCityId } from "@/lib/travel/weather-cities";

// 福岡每月穿搭（TODO V2，2026-11-27）：/tools/fukuoka-weather/3 這類 12 頁。
// 數字全部來自 climate-data.json（scripts/gen-climate.mjs 從 Open-Meteo 歷史天氣 API 抓 2015～2024 十年算出來的，不手寫）。
// 穿著建議是照「平均最高溫、平均最低溫」分幾個區間給的一般建議，不是預報；梅雨、颱風的說明是九州的一般氣候常識。
// ⚠️ 這是 ERA5 再分析（約 25 公里格點）的平均，跟氣象站實測會差一兩度，頁面上要寫清楚資料來源，不寫成氣象局的官方統計。
// 2026-12-02 新增的六城（札幌、沖繩、京都、名古屋、廣島、仙台）改用日本氣象廳「平年値」1991～2020（jma-normals.json，scripts/gen-climate-jma.mjs 從氣象廳網站抓的）。
// 兩種來源的欄位一樣：平均最高溫、最低溫、日降水量 1 mm 以上的天數；氣象廳的另外有雪日數。

export type Month = { high: number; low: number; rainyDays: number; snowDays?: number };

export const SOURCE = data.source;
export const YEAR_RANGE = data.years as [number, number];

/** 這個城市的月平均數字從哪來（頁面「資料來源」那段、FAQ 用）。jma＝氣象廳平年値，測站名在 station */
export function climateSource(id: JpCityId) {
  if (jpCity(id).data === "jma") {
    return { kind: "jma" as const, label: jma.source, period: jma.period as [number, number], station: jma.cities[id as keyof typeof jma.cities].station };
  }
  return { kind: "era5" as const, label: SOURCE, period: YEAR_RANGE, station: null };
}

const fukuoka = data.fukuoka as Month[];
const kaohsiung = data.kaohsiung as Month[];
// 大阪、東京（2026-12-02，流量待辦）：同一份資料、同一套穿著規則，頁面在 /tools/osaka-weather/<月>、/tools/tokyo-weather/<月>
const jmaMonths = (id: keyof typeof jma.cities): Month[] => jma.cities[id].months.map((m) => ({ high: m.high, low: m.low, rainyDays: m.rainyDays, snowDays: m.snowDays }));
const cityData = {
  fk: fukuoka,
  osaka: data.osaka as Month[],
  tokyo: data.tokyo as Month[],
  sapporo: jmaMonths("sapporo"),
  naha: jmaMonths("naha"),
  kyoto: jmaMonths("kyoto"),
  nagoya: jmaMonths("nagoya"),
  hiroshima: jmaMonths("hiroshima"),
  sendai: jmaMonths("sendai"),
  kumamoto: jmaMonths("kumamoto"),
  kagoshima: jmaMonths("kagoshima"),
  hakodate: jmaMonths("hakodate"),
  kanazawa: jmaMonths("kanazawa"),
} satisfies Record<JpCityId, Month[]>;

/** 這個城市 12 個月的平均（第 0 個是 1 月） */
export const cityMonthData = (id: JpCityId): Month[] => cityData[id];

export const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

/** 網址的月份（1～12，不能有前導 0 或其他字元）→ 數字；不合法回 null */
export function parseMonth(s: string): number | null {
  if (!/^(?:[1-9]|1[0-2])$/.test(s)) return null;
  return Number(s);
}

type Outfit = { tier: string; summary: string; items: string[] };

/** 依平均最高溫分區間；平均最低溫很低（< 5°C）時一律當冬季重裝 */
export function outfitFor(high: number, low: number): Outfit {
  if (high < 12 || low < 5) {
    return {
      tier: "冬季重裝",
      summary: "很冷，要穿厚外套。",
      items: ["羽絨外套或厚大衣", "發熱衣加毛衣（洋蔥式穿法，室內暖氣很強，要能一層一層脫）", "圍巾、手套、毛帽", "室內外溫差大，帶好脫的外層"],
    };
  }
  if (high < 17) {
    return {
      tier: "大衣・厚外套",
      summary: "偏冷，大衣或厚夾克加針織衫。",
      items: ["大衣或厚夾克", "長袖加針織衫或薄毛衣", "早晚更冷，圍巾很好用"],
    };
  }
  if (high < 22) {
    return {
      tier: "薄外套・長袖",
      summary: "舒服但早晚涼，長袖加薄外套。",
      items: ["長袖上衣", "薄外套、襯衫外搭或輕便風衣", "晚上帶一件，白天可以脫"],
    };
  }
  if (high < 27) {
    return {
      tier: "短袖加薄外套",
      summary: "白天偏暖，短袖就夠，室內冷氣、晚上帶一件薄的。",
      items: ["短袖或薄長袖", "輕薄外套（室內冷氣、夜晚用）", "防曬"],
    };
  }
  return {
    tier: "夏裝・防曬",
    summary: "很熱，輕薄透氣、防曬、補水。",
    items: ["短袖、透氣材質", "帽子、墨鏡、防曬乳", "隨身水壺，中午別在戶外太久"],
  };
}

type MonthInfo = {
  month: number;
  fukuoka: Month;
  kaohsiung: Month;
  /** 高雄平均最高溫減福岡（正的＝福岡比高雄冷；夏天可能是負的） */
  highGap: number;
  lowGap: number;
  outfit: Outfit;
  rainNote: string | null;
  title: string;
  description: string;
  answer: string;
};

const r1 = (n: number) => Math.round(n * 10) / 10;

/** 各城市的梅雨、颱風、雪（頁面的雨天提醒用，中日文一起放這裡）。沒寫的城市用九州／關西／關東那套「6 月到 7 月中梅雨、8～9 月颱風」 */
export interface RainSeason {
  months: number[];
  zh: string;
  ja: string;
  en: string;
}
const DEFAULT_REGION: Record<JpCityId, { zh: string; ja: string; en: string }> = {
  fk: { zh: "九州", ja: "九州", en: "Kyushu" },
  osaka: { zh: "關西", ja: "関西", en: "The Kansai region" },
  tokyo: { zh: "關東", ja: "関東", en: "The Kanto region" },
  sapporo: { zh: "北海道", ja: "北海道", en: "Hokkaido" },
  naha: { zh: "沖繩", ja: "沖縄", en: "Okinawa" },
  kyoto: { zh: "關西", ja: "関西", en: "The Kansai region" },
  nagoya: { zh: "東海", ja: "東海", en: "The Tokai region" },
  hiroshima: { zh: "中國地方", ja: "中国地方", en: "The Chugoku region" },
  sendai: { zh: "東北", ja: "東北", en: "The Tohoku region" },
  kumamoto: { zh: "九州", ja: "九州", en: "Kyushu" },
  kagoshima: { zh: "九州南部", ja: "九州南部", en: "Southern Kyushu" },
  hakodate: { zh: "北海道", ja: "北海道", en: "Hokkaido" },
  kanazawa: { zh: "北陸", ja: "北陸", en: "The Hokuriku region" },
};
export function rainSeasonsFor(id: JpCityId): { plum: RainSeason | null; typhoon: RainSeason | null } {
  const region = DEFAULT_REGION[id];
  if (id === "sapporo" || id === "hakodate") {
    // 北海道沒有明顯的梅雨，颱風也很少直接影響
    return { plum: { months: [6, 7], zh: "北海道沒有明顯的梅雨季，6、7 月反而是雨少、涼爽的時候", ja: "北海道ははっきりした梅雨がなく、6〜7月は雨が少なくさわやかな時期です", en: "Hokkaido has no distinct rainy season; June and July are actually the dry, cool months" }, typhoon: null };
  }
  if (id === "naha") {
    return {
      plum: { months: [5, 6], zh: "沖繩的梅雨比本州早，約 5 月上旬到 6 月下旬，常常整天陰雨", ja: "沖縄の梅雨は本州より早く、おおむね5月上旬から6月下旬で、一日中どんよりと雨が続く日が多くなります", en: "Okinawa's rainy season comes earlier than on the main islands, roughly early May to late June, with many gray, rainy days" },
      typhoon: { months: [7, 8, 9, 10], zh: "7～10 月是颱風季，班機與船班可能受影響，出發前看一下預報", ja: "7〜10月は台風シーズンで、飛行機や船が欠航することもあるので、出発前に予報を確認してください", en: "July to October is typhoon season; flights and ferries can be cancelled, so check the forecast before you go" },
    };
  }
  if (id === "sendai") {
    return {
      plum: { months: [6, 7], zh: "東北南部的梅雨約 6 月中旬到 7 月下旬，氣溫偏涼", ja: "東北南部の梅雨はおおむね6月中旬から7月下旬で、気温はやや低めです", en: "The rainy season in southern Tohoku runs roughly from mid June to late July, with cooler temperatures" },
      typhoon: { months: [8, 9], zh: "8、9 月是颱風季，出發前看一下預報", ja: "8〜9月は台風シーズンなので、出発前に予報を確認してください", en: "August and September are typhoon season, so check the forecast before you go" },
    };
  }
  return {
    plum: { months: [6, 7], zh: `${region.zh} 6 月到 7 月中是梅雨季，常常整天陰雨`, ja: `${region.ja}は6月から7月中旬が梅雨で、一日中どんよりと雨が続く日が多くなります`, en: `${region.en} has its rainy season from June to mid July, with many gray, rainy days` },
    typhoon: { months: [8, 9], zh: "8、9 月是颱風季，出發前看一下預報", ja: "8〜9月は台風シーズンなので、出発前に予報を確認してください", en: "August and September are typhoon season, so check the forecast before you go" },
  };
}

/** 雨（雪）的提醒：雨天多、或剛好是梅雨、颱風季的月份；有氣象廳雪日數的城市多一句雪 */
function rainNoteFor(id: JpCityId, month: number, rainyDays: number, snowDays = 0): string | null {
  const { plum, typhoon } = rainSeasonsFor(id);
  const notes: string[] = [];
  if (plum?.months.includes(month)) notes.push(plum.zh);
  if (typhoon?.months.includes(month)) notes.push(typhoon.zh);
  if (snowDays >= 3) notes.push(`氣象廳平年值的雪日數約 ${snowDays} 天${snowDays >= 10 ? "，路面常有積雪、結冰，鞋底要防滑" : ""}`);
  if (rainyDays >= 15) notes.push(`平均一個月有 ${rainyDays} 天下雨（日降水量 1 mm 以上），帶摺疊傘或輕便雨衣`);
  else if (rainyDays >= 11) notes.push(`平均一個月約 ${rainyDays} 天下雨，包包放一把摺疊傘比較安心`);
  return notes.length ? `${notes.join("；")}。` : null;
}

export interface CityMonthInfo {
  month: number;
  city: Month;
  kaohsiung: Month;
  outfit: Outfit;
  rainNote: string | null;
  title: string;
  description: string;
  answer: string;
}

/** 大阪、東京（也可以是福岡）的每月頁資料；標題照大家會搜的寫法：「大阪 3 月天氣與穿搭」 */
export function cityMonthInfo(id: JpCityId, month: number): CityMonthInfo | null {
  if (!MONTHS.includes(month)) return null;
  const zh = jpCity(id).zh;
  const c = cityData[id][month - 1];
  const k = kaohsiung[month - 1];
  const outfit = outfitFor(c.high, c.low);
  const highGap = r1(k.high - c.high);
  const lowGap = r1(k.low - c.low);
  const vs = highGap >= 2 ? `比高雄冷約 ${Math.round(highGap)} 度（白天）到 ${Math.round(Math.max(lowGap, 0))} 度（早晚）。` : "氣溫跟高雄差不多，不用特別換季。";
  const answer = `${zh} ${month} 月平均最低 ${c.low}°C、最高 ${c.high}°C，穿「${outfit.tier}」：${outfit.summary}${vs}`;
  return {
    month,
    city: c,
    kaohsiung: k,
    outfit,
    rainNote: rainNoteFor(id, month, c.rainyDays, c.snowDays),
    // 標題照搜尋字（2026-12-05 Search Console：「廣島天氣穿著」「12月 廣島 服裝」）：氣象廳六城「12 月廣島天氣與穿著｜平均 -1～9°C、下雨 7 天」；
    // 福岡、大阪、東京維持「<城市> <月> 月天氣與穿搭」開頭（已經有排名），只把結尾換成「怎麼穿？」
    title: jpCity(id).data === "jma" ? `${month} 月${zh}天氣與穿著｜平均 ${c.low}～${c.high}°C、下雨 ${Math.round(c.rainyDays)} 天` : `${zh} ${month} 月天氣與穿搭：平均 ${c.low}～${c.high}°C，怎麼穿？`,
    description: jpCity(id).data === "jma" ? `${answer}日本氣象廳 1991～2020 年平年值，不是預報。` : `${answer}近 10 年平均，不是預報。`,
    answer,
  };
}

export function monthInfo(month: number): MonthInfo | null {
  if (!MONTHS.includes(month)) return null;
  const f = fukuoka[month - 1];
  const k = kaohsiung[month - 1];
  const outfit = outfitFor(f.high, f.low);
  const highGap = r1(k.high - f.high);
  const lowGap = r1(k.low - f.low);
  // 夏天福岡白天可能跟高雄差不多熱、甚至更熱（8 月資料就是），差距不到 2 度就不寫「比高雄冷」
  const vsKaohsiung =
    highGap >= 2
      ? `比高雄冷約 ${Math.round(highGap)} 度（白天）到 ${Math.round(Math.max(lowGap, 0))} 度（早晚）。`
      : "氣溫跟高雄差不多，不用特別換季。";
  const answer = `福岡 ${month} 月平均最低 ${f.low}°C、最高 ${f.high}°C，穿「${outfit.tier}」：${outfit.summary}${vsKaohsiung}`;
  return {
    month,
    fukuoka: f,
    kaohsiung: k,
    highGap,
    lowGap,
    outfit,
    rainNote: rainNoteFor("fk", month, f.rainyDays),
    title: `福岡 ${month} 月天氣與穿搭：平均 ${f.low}～${f.high}°C，怎麼穿？`,
    description: `${answer}近 10 年平均，不是預報。`,
    answer,
  };
}
