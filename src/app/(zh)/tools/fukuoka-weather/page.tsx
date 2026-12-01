import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import CityWeatherPage from "@/components/tools/CityWeatherPage";
import { OWNER_NAME } from "@/lib/site/site";

// 現在去福岡要穿什麼（TODO J4，2026-11-24）。2026-12-02 起頁面本體搬到共用的 CityWeatherPage（大阪、東京同一套），網址、標題、內容不變。

export const metadata: Metadata = withShare({
  title: `福岡天氣預報＋穿搭：現在去福岡要穿什麼？福岡 vs 高雄氣溫 · Fukuoka Weather — ${OWNER_NAME}`,
  description: "福岡天氣預報：現在幾度、比高雄冷多少，接下來幾天的最高／最低溫跟穿著建議。給從台灣飛福岡的人看的。",
  alternates: { canonical: "/tools/fukuoka-weather" },
});

export default function FukuokaWeatherPage() {
  return <CityWeatherPage id="fk" />;
}
