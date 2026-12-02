import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import CityWeatherPage from "@/components/tools/CityWeatherPage";
import { OWNER_NAME } from "@/lib/site/site";

// 日本語版（2026-12-02 日文版第一階段）：ページ本体は中文版と共通の CityWeatherPage（locale="ja"）。
export const metadata: Metadata = withShare({
  title: `東京の天気と服装｜いま何を着る？気温・体感温度・数日先の予報 — ${OWNER_NAME}`,
  description: "東京のいまの気温・体感温度と、高雄（台湾）との差。これから数日の最高・最低気温と、おすすめの服装を表示します。",
  alternates: { canonical: "/ja/tools/tokyo-weather" },
});

export default function JapaneseTokyoWeatherPage() {
  return <CityWeatherPage id="tokyo" locale="ja" />;
}
