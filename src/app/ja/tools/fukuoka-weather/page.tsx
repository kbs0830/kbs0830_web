import type { Metadata } from "next";
import { cityWeatherMetadata } from "@/lib/travel/city-meta";
import CityWeatherPage from "@/components/tools/CityWeatherPage";

// 日本語版（2026-12-02 日文版第一階段）：ページ本体は中文版と共通の CityWeatherPage（locale="ja"）。
export const metadata: Metadata = cityWeatherMetadata("fk", "ja");

export default function JapaneseFukuokaWeatherPage() {
  return <CityWeatherPage id="fk" locale="ja" />;
}
