import type { Metadata } from "next";
import StaysView from "@/features/japan-stays/components/StaysView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 日本語版（2026-12-15）：台湾からの旅行者の宿泊統計（観光庁「宿泊旅行統計調査」）。中文版と同じ StaysView に locale="ja" を渡す。
// 中文版（/tools/japan-stays）の title・内容・レイアウトは変えていない。英語版はまだない（hreflang は中・日のみ）。
export const metadata: Metadata = withShare({
  title: `台湾人旅行者はどこに泊まる？日本47都道府県の宿泊マップ（台湾・韓国・香港）— ${OWNER_NAME}`,
  description:
    "観光庁「宿泊旅行統計調査」を月ごとに整理。47都道府県をクリックすると、台湾からの旅行者の延べ宿泊者数（人泊）、外国人宿泊者に占める割合、前年同月・コロナ前の2019年との比較がわかります。割合・延べ宿泊者数のランキング（高い順・低い順）と、韓国・香港との比較つき。2015年からの月次データで、誤差の大きい推計値は別表示です。",
  alternates: { canonical: "/ja/tools/japan-stays" },
});

export default function JapaneseJapanStaysPage() {
  return <StaysView locale="ja" />;
}
