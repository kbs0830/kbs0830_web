import type { Metadata } from "next";
import { cityWeatherMetadata } from "@/features/japan-weather/lib/city-meta";
import CityWeatherPage from "@/features/japan-weather/components/CityWeatherPage";

// 日本語版（2026-12-15）：ページ本体は中文版と共通の CityWeatherPage（locale="ja"）。
export const metadata: Metadata = cityWeatherMetadata("okayama", "ja");

export default function JapaneseOkayamaWeatherPage() {
  return <CityWeatherPage id="okayama" locale="ja" />;
}
