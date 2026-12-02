import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import CityWeatherPage from "@/components/tools/CityWeatherPage";
import { OWNER_NAME } from "@/lib/site/site";

// 日本語版（2026-12-02 日文版第一階段）：ページ本体は中文版と共通の CityWeatherPage（locale="ja"）。
export const metadata: Metadata = withShare({
  title: `福岡の天気と服装｜いま何を着る？高雄との気温差・数日先の予報 — ${OWNER_NAME}`,
  description: "福岡はいま何度？高雄（台湾）と何度違う？これから数日の最高・最低気温と、おすすめの服装を表示します。福岡へ旅行する前の服装選びに。",
  alternates: { canonical: "/ja/tools/fukuoka-weather" },
});

export default function JapaneseFukuokaWeatherPage() {
  return <CityWeatherPage id="fk" locale="ja" />;
}
