import type { Metadata } from "next";
import { cityWeatherMetadata } from "@/lib/travel/city-meta";
import CityWeatherPage from "@/components/tools/CityWeatherPage";

// 大阪現在天氣與穿著建議（流量待辦，2026-12-02）：照福岡天氣頁的做法，頁面本體在 components/tools/CityWeatherPage.tsx。

export const metadata: Metadata = cityWeatherMetadata("osaka", "zh-Hant");

export default function OsakaWeatherPage() {
  return <CityWeatherPage id="osaka" />;
}
