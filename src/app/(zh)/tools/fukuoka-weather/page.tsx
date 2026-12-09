import type { Metadata } from "next";
import { cityWeatherMetadata } from "@/features/japan-weather/lib/city-meta";
import CityWeatherPage from "@/features/japan-weather/components/CityWeatherPage";

// 現在去福岡要穿什麼（TODO J4，2026-11-24）。2026-12-02 起頁面本體搬到共用的 CityWeatherPage（大阪、東京同一套），網址、標題、內容不變。

export const metadata: Metadata = cityWeatherMetadata("fk", "zh-Hant");

export default function FukuokaWeatherPage() {
  return <CityWeatherPage id="fk" />;
}
