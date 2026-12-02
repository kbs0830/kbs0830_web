import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import JapanWeatherPage from "@/components/tools/JapanWeatherPage";
import { OWNER_NAME } from "@/lib/site/site";

// 日本語版（2026-12-02）：ページ本体は中文版と共通の JapanWeatherPage（locale="ja"）。
export const metadata: Metadata = withShare({
  title: `日本の天気と服装ガイド｜福岡・大阪・東京・札幌・沖縄の今日の気温 — ${OWNER_NAME}`,
  description: "福岡・大阪・東京・札幌・沖縄・京都・名古屋・広島・仙台のいまの気温と体感温度、高雄（台湾）との差、これから数日の最高・最低気温と服装、9都市の今日の気温一覧、月別の服装の目安。",
  alternates: { canonical: "/ja/tools/japan-weather" },
});

export default function JapaneseJapanWeatherPage() {
  return <JapanWeatherPage locale="ja" />;
}
