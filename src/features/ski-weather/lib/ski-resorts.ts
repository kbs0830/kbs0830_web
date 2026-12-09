// 滑雪場天氣頁的雪場設定（流量待辦「流量第二輪④：滑雪場天氣」，2026-12-02）。
// 跟 9 城天氣（weather-cities.ts）分開：滑雪場是山區，即時天氣用「山上的座標＋指定海拔」抓，不是市區；也沒有氣象廳測站的月平均，所以不放月平均。
// 沒有 server-only：頁面、sitemap、i18n 都要讀；抓資料在 features/ski-weather/lib/ski-weather.ts。
//
// 取樣高度（elev）是依雪場山腰概略設定的，不是官方測站；Open-Meteo 會把網格預報修正到這個海拔。雪場各處高低差可達數度，頁面上有寫。
// 雪季是「一般年份的大約範圍」，不是今年的開放日；今年開哪些雪道、開到哪天一律以官網為準（official）。
import type { JpCityId } from "@/shared/registry/weather-cities";

export const SKI_RESORT_IDS = ["niseko", "hakuba", "zao", "karuizawa"] as const;
export type SkiResortId = (typeof SKI_RESORT_IDS)[number];

interface Bi {
  zh: string;
  en: string;
}

export interface SkiResort {
  id: SkiResortId;
  zh: string;
  en: string;
  /** 雪場名（頁面標題下方用） */
  place: Bi;
  /** 取樣座標（度，小數 2 位）與海拔（公尺） */
  lat: number;
  lon: number;
  elev: number;
  /** 取樣點在哪裡的說明 */
  point: Bi;
  /** 一般年份的雪季大約範圍 */
  season: Bi;
  /** 這個雪場的特色一句話（搜尋字：樹冰、粉雪…） */
  feature: Bi;
  official: { label: Bi; url: string };
  /** 最近的、有台灣直飛的機場：航線頁用小寫代碼（tpe-cts） */
  routes: string[];
  /** 機場到雪場怎麼去（概略，交通業者公告為準） */
  transfer: Bi;
  /** 旁邊的城市天氣頁 */
  city: JpCityId;
  /** 機場到市區頁（有的才連） */
  airportToCity?: string;
}

export const SKI_RESORTS: SkiResort[] = [
  {
    id: "niseko",
    zh: "二世谷",
    en: "Niseko",
    place: { zh: "北海道 ニセコ（比樂夫 Hirafu 一帶）", en: "Hokkaido, Niseko (around Hirafu)" },
    lat: 42.85,
    lon: 140.67,
    elev: 750,
    point: { zh: "比樂夫（Hirafu）雪場山腰一帶，取樣海拔 750 m", en: "Mid-mountain around the Hirafu area, sampled at 750 m" },
    season: { zh: "約 11 月下旬～5 月上旬（依雪場與年份而異）", en: "roughly late November to early May (varies by resort and year)" },
    feature: { zh: "粉雪著名，雪量大、氣溫低，冬天幾乎天天下雪", en: "Famous for dry powder snow; cold, with frequent snowfall through winter" },
    official: { label: { zh: "Niseko United 官網", en: "Niseko United official site" }, url: "https://www.niseko.ne.jp/en/" },
    routes: ["tpe-cts", "khh-cts"],
    transfer: { zh: "從新千歲機場搭直達巴士或 JR 轉車，大約 2.5～3 小時（冬天視路況，請查巴士業者公告）。", en: "From New Chitose Airport, take a direct bus or the JR line with a transfer: roughly 2.5 to 3 hours, longer in bad winter weather. Check the bus operator's latest timetable." },
    city: "sapporo",
    airportToCity: "cts",
  },
  {
    id: "hakuba",
    zh: "白馬",
    en: "Hakuba",
    place: { zh: "長野縣 白馬村（八方尾根一帶）", en: "Nagano, Hakuba Village (around Happo-one)" },
    lat: 36.7,
    lon: 137.81,
    elev: 1400,
    point: { zh: "八方尾根雪場兔平（うさぎ平）一帶，取樣海拔 1,400 m", en: "Around the Usagidaira area of Happo-one, sampled at 1,400 m" },
    season: { zh: "約 11 月下旬～5 月上旬；2026-27 雪季八方尾根官網公告 11 月 22 日全面開幕", en: "roughly late November to early May; for 2026-27 the Happo-one site announced its grand opening on November 22" },
    feature: { zh: "北阿爾卑斯山腳，雪場多、國際遊客多，滑雪之外也有溫泉", en: "At the foot of the Northern Alps, with many resorts, a very international crowd and hot springs" },
    official: { label: { zh: "白馬八方尾根官網", en: "Hakuba Happo-one official site" }, url: "https://www.happo-one.jp/" },
    routes: ["tpe-nrt", "tpe-hnd"],
    transfer: { zh: "白馬沒有機場。多半飛東京（成田或羽田）→ 搭北陸新幹線到長野（東京車站出發約 1.5 小時）→ 轉巴士約 1 小時到白馬，全程半天左右。", en: "There is no airport in Hakuba. Most people fly to Tokyo (Narita or Haneda), take the Hokuriku Shinkansen to Nagano (about 1.5 hours from Tokyo Station), then a bus of about 1 hour to Hakuba: about half a day in total." },
    city: "tokyo",
    airportToCity: "nrt",
  },
  {
    id: "zao",
    zh: "藏王",
    en: "Zao",
    place: { zh: "山形縣 藏王溫泉滑雪場", en: "Yamagata, Zao Onsen ski resort" },
    lat: 38.15,
    lon: 140.44,
    elev: 1400,
    point: { zh: "藏王溫泉雪場上段（樹冰會出現的高度帶），取樣海拔 1,400 m", en: "The upper part of Zao Onsen, the elevation band where the snow monsters form, sampled at 1,400 m" },
    season: { zh: "約 12 月～3 月為主（部分年份 11 月底先開放；樹冰多在 1 月下旬～2 月中旬最完整，以官網與纜車公告為準）", en: "mainly December to March (some years open in late November); the snow monsters are usually best from late January to mid-February, so check the official site and the ropeway notice" },
    feature: { zh: "「樹冰（霧冰）」是招牌：樹被冰雪包成一尊尊雪怪", en: "Known for the snow monsters (juhyo): trees completely encased in snow and ice" },
    official: { label: { zh: "藏王溫泉官方網站", en: "Zao Onsen official site" }, url: "https://zaomountainresort.com/" },
    routes: ["tpe-sdj"],
    transfer: { zh: "從仙台機場搭巴士或 JR 到山形（約 1～1.5 小時），再轉巴士到藏王溫泉（約 40 分鐘），全程大約 2.5～3 小時；班次跟冬季路況請看交通業者公告。", en: "From Sendai Airport take a bus or JR to Yamagata (about 1 to 1.5 hours), then a bus to Zao Onsen (about 40 minutes): roughly 2.5 to 3 hours overall. Check the operators for timetables and winter road conditions." },
    city: "sendai",
  },
  {
    id: "karuizawa",
    zh: "輕井澤",
    en: "Karuizawa",
    place: { zh: "長野縣 輕井澤（輕井澤王子滑雪場一帶）", en: "Nagano, Karuizawa (around Karuizawa Prince Snow Resort)" },
    lat: 36.35,
    lon: 138.63,
    elev: 1050,
    point: { zh: "輕井澤王子滑雪場一帶，取樣海拔 1,050 m", en: "Around Karuizawa Prince Snow Resort, sampled at 1,050 m" },
    season: { zh: "約 12 月中下旬～3 月中旬（雪量不多、以人造雪為主，開放期較短）", en: "roughly mid-to-late December to mid-March; snowfall is light and artificial snow is used, so the season is shorter" },
    feature: { zh: "離東京近、搭新幹線就到，適合第一次滑雪或週末短旅", en: "Close to Tokyo by Shinkansen, handy for first-timers and weekend trips" },
    official: { label: { zh: "輕井澤王子滑雪場官網", en: "Karuizawa Prince Snow Resort official site" }, url: "https://www.princehotels.co.jp/ski/karuizawa/" },
    routes: ["tpe-nrt", "tpe-hnd"],
    transfer: { zh: "輕井澤沒有機場。飛東京（成田或羽田）→ 到東京車站 → 北陸新幹線到輕井澤站約 1 小時。", en: "There is no airport in Karuizawa. Fly to Tokyo (Narita or Haneda), go to Tokyo Station, then the Hokuriku Shinkansen to Karuizawa Station takes about 1 hour." },
    city: "tokyo",
    airportToCity: "nrt",
  },
];

export const skiResort = (id: string) => SKI_RESORTS.find((r) => r.id === id);

/** 依氣溫給滑雪穿著建議：保守寫法（只講大方向，個人差異大）。數字是取樣點的氣溫，不是體感 */
export function skiAdvice(temp: number, locale: "zh-Hant" | "en" = "zh-Hant"): string {
  const en = locale === "en";
  if (temp >= 2) return en ? "Mild and wet snow: a waterproof shell matters most; keep the mid layer thin." : "偏暖、雪偏濕：以防水外套為主，中層穿薄一點。";
  if (temp >= -5) return en ? "A standard setup works: a wicking base layer, a warm mid layer and a waterproof, windproof shell." : "一般雪衣就夠：排汗內層＋保暖中層＋防水防風外層。";
  if (temp >= -12) return en ? "Cold: use a thicker mid layer (fleece or light down), a neck gaiter, warm gloves and a hat." : "偏冷：中層加厚（刷毛或薄羽絨）、圍脖、保暖手套與帽子。";
  return en ? "Very cold: add a face cover and keep all skin covered; lift rides feel much colder than the number." : "很冷：加面罩、不要露出皮膚；坐纜車時體感比數字更冷。";
}

/** 這頁的雪場到台灣的航線頁網址（路線頁的存在由呼叫端用 routeInfo 驗證） */
export const skiPath = (id?: SkiResortId) => (id ? `/tools/ski-weather/${id}` : "/tools/ski-weather");
