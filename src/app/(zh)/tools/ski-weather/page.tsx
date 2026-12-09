import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import { SkiOverviewPage } from "@/features/ski-weather/components/SkiWeatherPage";
import { OWNER_NAME } from "@/shared/site/site";

// 日本滑雪場天氣總覽（流量第二輪④，2026-12-02）：二世谷、白馬、藏王、輕井澤，山上現在幾度＋未來 3 天降雪。頁面本體在 features/ski-weather/components/SkiWeatherPage.tsx。
export const metadata: Metadata = withShare({
  title: `日本滑雪場天氣｜二世谷、白馬、藏王、輕井澤現在幾度、降雪預報 · Ski Weather — ${OWNER_NAME}`,
  description: "二世谷、白馬、藏王、輕井澤四個滑雪場山上現在幾度、未來 3 天降雪幾公分，另有各雪場的滑雪穿著建議、雪季幾月到幾月、藏王樹冰、從台灣怎麼去。資料來自 Open-Meteo，每 30 分鐘更新。",
  alternates: { canonical: "/tools/ski-weather" },
});

export default function SkiWeatherPage() {
  return <SkiOverviewPage />;
}
