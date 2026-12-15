import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import JapanWeatherPage from "@/features/japan-weather/components/JapanWeatherPage";
import { OWNER_NAME } from "@/shared/site/site";

// 日本天氣與穿搭總覽（2026-12-02，使用者：「日本那幾個穿搭把他們合起來」）：20 個城市合成一個入口，頁面本體在 features/japan-weather/components/JapanWeatherPage.tsx。
// 20 個城市頁（/tools/fukuoka-weather 等）網址照舊，各自的標題、canonical 不動。
export const metadata: Metadata = withShare({
  title: `日本天氣與穿搭：福岡、大阪、東京、札幌、沖繩現在幾度？要穿什麼 · Japan Weather — ${OWNER_NAME}`,
  description: "福岡、大阪、東京、札幌、沖繩、京都、名古屋、廣島、仙台、熊本、鹿兒島、函館、金澤、岡山、米子、宮崎、佐賀、高松、愛媛松山、新潟 20 個城市現在幾度、體感幾度、比高雄冷多少，這幾天的最高最低溫與穿搭建議，另有 20 城今天溫度一覽、每月穿搭與幾月去最好。給從台灣去日本的人看的。",
  alternates: { canonical: "/tools/japan-weather" },
});

export default function JapanWeatherToolPage() {
  return <JapanWeatherPage />;
}
