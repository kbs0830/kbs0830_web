import type { Metadata } from "next";
import { cityWeatherMetadata } from "@/features/japan-weather/lib/city-meta";
import CityWeatherPage from "@/features/japan-weather/components/CityWeatherPage";

// 高松現在天氣與穿著建議（流量待辦，2026-12-15）：照福岡天氣頁的做法，頁面本體在 features/japan-weather/components/CityWeatherPage.tsx；每月數字是日本氣象廳平年值。

export const metadata: Metadata = cityWeatherMetadata("takamatsu", "zh-Hant");

export default function TakamatsuWeatherPage() {
  return <CityWeatherPage id="takamatsu" />;
}
