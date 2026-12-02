import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import CityWeatherPage from "@/components/tools/CityWeatherPage";
import { OWNER_NAME } from "@/lib/site/site";

// 日本語版（2026-12-02）：ページ本体は中文版と共通の CityWeatherPage（locale="ja"）。
export const metadata: Metadata = withShare({
  title: `広島の天気と服装｜いま何を着る？何月に行く？月別の気温 — ${OWNER_NAME}`,
  description: "広島のいまの気温・体感温度と、高雄（台湾）との差。これから数日の最高・最低気温と服装の目安、気象庁の平年値による月別の気温・雨の日数、何月に行くのがいいかを表示します。",
  alternates: { canonical: "/ja/tools/hiroshima-weather" },
});

export default function JapaneseHiroshimaWeatherPage() {
  return <CityWeatherPage id="hiroshima" locale="ja" />;
}
