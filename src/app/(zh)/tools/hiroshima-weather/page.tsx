import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import CityWeatherPage from "@/components/tools/CityWeatherPage";
import { OWNER_NAME } from "@/lib/site/site";

// 廣島現在天氣與穿著建議（流量待辦，2026-12-02）：照福岡天氣頁的做法，頁面本體在 components/tools/CityWeatherPage.tsx；每月數字是日本氣象廳平年值。

export const metadata: Metadata = withShare({
  title: `廣島現在天氣與穿著建議｜現在幾度、幾月去、每月穿什麼 · Hiroshima Weather — ${OWNER_NAME}`,
  description: "廣島現在天氣：現在幾度、體感幾度、比高雄冷多少，接下來幾天的最高／最低溫跟穿著建議；另有廣島 1～12 月的平均氣溫、雨天數（日本氣象廳平年值）與每月穿搭、幾月去最好。",
  alternates: { canonical: "/tools/hiroshima-weather" },
});

export default function HiroshimaWeatherPage() {
  return <CityWeatherPage id="hiroshima" />;
}
