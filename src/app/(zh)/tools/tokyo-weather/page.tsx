import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import CityWeatherPage from "@/components/tools/CityWeatherPage";
import { OWNER_NAME } from "@/lib/site/site";

// 東京現在天氣與穿著建議（流量待辦，2026-12-02）：照福岡天氣頁的做法，頁面本體在 components/tools/CityWeatherPage.tsx。

export const metadata: Metadata = withShare({
  title: `東京現在天氣與穿著建議：現在幾度、體感、要穿什麼？東京 vs 高雄氣溫 · Tokyo Weather — ${OWNER_NAME}`,
  description: "東京現在天氣：現在幾度、體感幾度、比高雄冷多少，接下來幾天的最高／最低溫跟穿著建議。給從台灣去日本的人看的。",
  alternates: { canonical: "/tools/tokyo-weather" },
});

export default function TokyoWeatherPage() {
  return <CityWeatherPage id="tokyo" />;
}
