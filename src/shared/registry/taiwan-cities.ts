// 台灣三城（台北・台中・高雄）的基本設定（2026-12-08）。獨立一支、不 import 別的模組：features/japan-weather/lib/weather.ts 也要讀，避免循環。
// 氣候數字與頁面文字在 taiwan-weather.ts。

export const TW_CITY_IDS = ["taipei", "taichung", "kaohsiung"] as const;
export type TwCityId = (typeof TW_CITY_IDS)[number];

export interface TwCity {
  id: TwCityId;
  slug: string;
  zh: string;
  ja: string;
  lat: number;
  lon: number;
  /** 氣象署測站名（臺北・臺中・高雄） */
  station: string;
  /** 日本人飛過來降落的機場 */
  airports: string[];
  /** 這座城市在「現在天氣」那份快取裡的 id（features/japan-weather/lib/weather.ts） */
  liveId: "tp" | "tc" | "kh";
}

export const TW_CITIES: TwCity[] = [
  { id: "taipei", slug: "taipei-weather", zh: "台北", ja: "台北", lat: 25.04, lon: 121.56, station: "臺北", airports: ["TPE", "TSA"], liveId: "tp" },
  { id: "taichung", slug: "taichung-weather", zh: "台中", ja: "台中", lat: 24.15, lon: 120.68, station: "臺中", airports: ["RMQ"], liveId: "tc" },
  { id: "kaohsiung", slug: "kaohsiung-weather", zh: "高雄", ja: "高雄", lat: 22.63, lon: 120.3, station: "高雄", airports: ["KHH"], liveId: "kh" },
];

export const twCity = (id: TwCityId) => TW_CITIES.find((c) => c.id === id)!;
export const twCityBySlug = (slug: string) => TW_CITIES.find((c) => c.slug === slug) ?? null;
