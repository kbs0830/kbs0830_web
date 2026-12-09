import type { Metadata } from "next";
import { cityWeatherMetadata } from "@/features/japan-weather/lib/city-meta";
import CityWeatherPage from "@/features/japan-weather/components/CityWeatherPage";

// 廣島現在天氣與穿著建議（流量待辦，2026-12-02）：照福岡天氣頁的做法，頁面本體在 features/japan-weather/components/CityWeatherPage.tsx；每月數字是日本氣象廳平年值。

export const metadata: Metadata = cityWeatherMetadata("hiroshima", "zh-Hant");

export default function HiroshimaWeatherPage() {
  return <CityWeatherPage id="hiroshima" />;
}
