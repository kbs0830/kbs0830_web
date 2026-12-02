import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import CityWeatherPage from "@/components/tools/CityWeatherPage";

// 現在去福岡要穿什麼（TODO J4，2026-11-24）。2026-12-02 起頁面本體搬到共用的 CityWeatherPage（大阪、東京同一套），網址、標題、內容不變。

export const metadata: Metadata = withShare({
  title: "福岡今天天氣穿搭｜本週氣溫、比高雄冷幾度、穿什麼",
  description: "福岡今天幾度、比高雄冷幾度、該穿什麼外套；本週每天的最高最低溫與穿搭，另附 12 個月的穿搭整理，飛福岡前看這頁就夠。",
  alternates: { canonical: "/tools/fukuoka-weather" },
});

export default function FukuokaWeatherPage() {
  return <CityWeatherPage id="fk" />;
}
