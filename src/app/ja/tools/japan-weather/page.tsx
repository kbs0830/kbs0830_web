import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import JapanWeatherPage from "@/features/japan-weather/components/JapanWeatherPage";
import { OWNER_NAME } from "@/shared/site/site";

// 日本語版（2026-12-02）：ページ本体は中文版と共通の JapanWeatherPage（locale="ja"）。
export const metadata: Metadata = withShare({
  title: `主要13都市の今日の天気と服装｜東京・大阪・福岡・札幌・沖縄の気温 — ${OWNER_NAME}`,
  description: "福岡・大阪・東京など主要13都市の今日の気温と体感温度、数日間の最高・最低気温と服装、月別の服装の目安をまとめました。",
  alternates: { canonical: "/ja/tools/japan-weather" },
});

export default function JapaneseJapanWeatherPage() {
  return <JapanWeatherPage locale="ja" />;
}
