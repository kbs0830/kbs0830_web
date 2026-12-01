// 日本城市天氣＋穿搭頁的城市設定（福岡 2026-11-24、大阪／東京 2026-12-02，流量待辦）。
// 沒有 server-only：頁面、sitemap、相互連結都要讀；抓資料在 lib/live/weather.ts。
export const WEATHER_CITY_IDS = ["fk", "osaka", "tokyo"] as const;
export type JpCityId = (typeof WEATHER_CITY_IDS)[number];

export interface JpWeatherCity {
  id: JpCityId;
  slug: string; // /tools/<slug>
  zh: string;
  en: string;
  lat: number;
  lon: number;
}

export const JP_WEATHER_CITIES: JpWeatherCity[] = [
  { id: "fk", slug: "fukuoka-weather", zh: "福岡", en: "Fukuoka", lat: 33.59, lon: 130.4 },
  { id: "osaka", slug: "osaka-weather", zh: "大阪", en: "Osaka", lat: 34.69, lon: 135.5 },
  { id: "tokyo", slug: "tokyo-weather", zh: "東京", en: "Tokyo", lat: 35.69, lon: 139.69 },
];

export const jpCity = (id: JpCityId) => JP_WEATHER_CITIES.find((c) => c.id === id)!;
