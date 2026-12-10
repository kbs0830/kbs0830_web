import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import JapanHomeCostView from "@/features/japan-home-cost/components/JapanHomeCostView";
import { OWNER_NAME } from "@/shared/site/site";

// 日本買房・持有成本試算（2026-12-10，工具盤點 N1）
export const metadata: Metadata = withShare({
  title: `日本買房持有成本試算｜取得稅、登錄免許稅、固定資產稅、修繕積立金 — ${OWNER_NAME}`,
  description: "台灣人在日本買房要準備多少？輸入成交價、面積、新築年，算出仲介費上限、不動產取得稅、登錄免許稅、印紙稅，每年固定資產稅、都市計畫稅、管理費、修繕積立金與 10 年合計，換成新台幣；稅率附官方出處與查證日。",
  alternates: { canonical: "/tools/japan-home-cost" },
});

export default function Page() {
  return <JapanHomeCostView />;
}
