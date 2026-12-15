// 日本城市天氣＋穿搭頁的城市設定（福岡 2026-11-24、大阪／東京 2026-12-02、札幌／沖繩／京都／名古屋／廣島／仙台 2026-12-02，流量待辦）。
// 沒有 server-only：頁面、sitemap、相互連結都要讀；抓資料在 features/japan-weather/lib/weather.ts。
// 福岡、大阪、東京的月平均來自 Open-Meteo 近 10 年（climate-data.json）；後來新增的六城用日本氣象廳「平年値」1991～2020（jma-normals.json）。
export const WEATHER_CITY_IDS = ["fk", "osaka", "tokyo", "sapporo", "naha", "kyoto", "nagoya", "hiroshima", "sendai", "kumamoto", "kagoshima", "hakodate", "kanazawa", "okayama", "yonago", "miyazaki", "saga", "takamatsu", "matsuyama", "niigata"] as const;
export type JpCityId = (typeof WEATHER_CITY_IDS)[number];

export interface JpWeatherCity {
  id: JpCityId;
  slug: string; // /tools/<slug>
  zh: string;
  en: string;
  /** 日文頁用的名字 */
  ja: string;
  lat: number;
  lon: number;
  /** 氣候數字的來源：jma＝日本氣象廳平年値（1991～2020，測站見 jma-normals.json）；era5＝Open-Meteo 近 10 年平均 */
  data: "jma" | "era5";
  /** 去這個城市降落的機場（機場距離頁用小寫代碼：tpe-cts、khh-cts） */
  airport: string;
}

export const JP_WEATHER_CITIES: JpWeatherCity[] = [
  { id: "fk", slug: "fukuoka-weather", zh: "福岡", en: "Fukuoka", ja: "福岡", lat: 33.59, lon: 130.4, data: "era5", airport: "FUK" },
  { id: "osaka", slug: "osaka-weather", zh: "大阪", en: "Osaka", ja: "大阪", lat: 34.69, lon: 135.5, data: "era5", airport: "KIX" },
  { id: "tokyo", slug: "tokyo-weather", zh: "東京", en: "Tokyo", ja: "東京", lat: 35.69, lon: 139.69, data: "era5", airport: "NRT" },
  { id: "sapporo", slug: "sapporo-weather", zh: "札幌", en: "Sapporo", ja: "札幌", lat: 43.06, lon: 141.35, data: "jma", airport: "CTS" },
  // 沖繩的氣象廳測站是「那覇」（沖繩本島）。搜尋字大多是「沖繩」，所以名字用沖繩、頁面上註明測站
  { id: "naha", slug: "okinawa-weather", zh: "沖繩", en: "Okinawa", ja: "沖縄", lat: 26.21, lon: 127.68, data: "jma", airport: "OKA" },
  { id: "kyoto", slug: "kyoto-weather", zh: "京都", en: "Kyoto", ja: "京都", lat: 35.01, lon: 135.77, data: "jma", airport: "KIX" },
  { id: "nagoya", slug: "nagoya-weather", zh: "名古屋", en: "Nagoya", ja: "名古屋", lat: 35.18, lon: 136.91, data: "jma", airport: "NGO" },
  { id: "hiroshima", slug: "hiroshima-weather", zh: "廣島", en: "Hiroshima", ja: "広島", lat: 34.39, lon: 132.46, data: "jma", airport: "HIJ" },
  { id: "sendai", slug: "sendai-weather", zh: "仙台", en: "Sendai", ja: "仙台", lat: 38.27, lon: 140.87, data: "jma", airport: "SDJ" },
  // 2026-12-08 追加：台灣有直飛（TDX 表定）的四城。金澤的機場是小松（KMQ），天氣用金沢市區測站
  { id: "kumamoto", slug: "kumamoto-weather", zh: "熊本", en: "Kumamoto", ja: "熊本", lat: 32.8, lon: 130.71, data: "jma", airport: "KMJ" },
  { id: "kagoshima", slug: "kagoshima-weather", zh: "鹿兒島", en: "Kagoshima", ja: "鹿児島", lat: 31.6, lon: 130.56, data: "jma", airport: "KOJ" },
  { id: "hakodate", slug: "hakodate-weather", zh: "函館", en: "Hakodate", ja: "函館", lat: 41.77, lon: 140.73, data: "jma", airport: "HKD" },
  { id: "kanazawa", slug: "kanazawa-weather", zh: "金澤", en: "Kanazawa", ja: "金沢", lat: 36.56, lon: 136.66, data: "jma", airport: "KMQ" },
  // 2026-12-15 追加：TDX 表定（12/7～1/3）有台灣直飛的七城。氣象廳測站名稱與城市同名（米子＝鳥取縣的米子測站）；靜岡（FSZ）、長崎（NGS）這段期間沒有直飛，不收
  { id: "okayama", slug: "okayama-weather", zh: "岡山", en: "Okayama", ja: "岡山", lat: 34.66, lon: 133.92, data: "jma", airport: "OKJ" },
  { id: "yonago", slug: "yonago-weather", zh: "米子", en: "Yonago", ja: "米子", lat: 35.43, lon: 133.33, data: "jma", airport: "YGJ" },
  { id: "miyazaki", slug: "miyazaki-weather", zh: "宮崎", en: "Miyazaki", ja: "宮崎", lat: 31.91, lon: 131.42, data: "jma", airport: "KMI" },
  { id: "saga", slug: "saga-weather", zh: "佐賀", en: "Saga", ja: "佐賀", lat: 33.25, lon: 130.3, data: "jma", airport: "HSG" },
  { id: "takamatsu", slug: "takamatsu-weather", zh: "高松", en: "Takamatsu", ja: "高松", lat: 34.34, lon: 134.04, data: "jma", airport: "TAK" },
  { id: "matsuyama", slug: "matsuyama-weather", zh: "愛媛松山", en: "Matsuyama", ja: "松山", lat: 33.84, lon: 132.77, data: "jma", airport: "MYJ" },
  { id: "niigata", slug: "niigata-weather", zh: "新潟", en: "Niigata", ja: "新潟", lat: 37.92, lon: 139.04, data: "jma", airport: "KIJ" },
];

export const jpCity = (id: JpCityId) => JP_WEATHER_CITIES.find((c) => c.id === id)!;
