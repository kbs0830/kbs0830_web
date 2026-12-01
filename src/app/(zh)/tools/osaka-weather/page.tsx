import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import CityWeatherPage from "@/components/tools/CityWeatherPage";
import { OWNER_NAME } from "@/lib/site/site";

// 大阪現在天氣與穿著建議（流量待辦，2026-12-02）：照福岡天氣頁的做法，頁面本體在 components/tools/CityWeatherPage.tsx。

export const metadata: Metadata = withShare({
  title: `大阪現在天氣與穿著建議：現在幾度、體感、要穿什麼？大阪 vs 高雄氣溫 · Osaka Weather — ${OWNER_NAME}`,
  description: "大阪現在天氣：現在幾度、體感幾度、比高雄冷多少，接下來幾天的最高／最低溫跟穿著建議。給從台灣去日本的人看的。",
  alternates: { canonical: "/tools/osaka-weather" },
});

export default function OsakaWeatherPage() {
  return <CityWeatherPage id="osaka" />;
}
