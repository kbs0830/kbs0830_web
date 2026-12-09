import type { Metadata } from "next";
import KhhTransitView from "@/features/kaohsiung-transit-live/components/KhhTransitView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-06：高雄捷運即時到站概況＋YouBike 高雄即時（TDX）。畫面在 features/kaohsiung-transit-live/components/KhhTransitView.tsx；資料與用量見 features/kaohsiung-transit-live/lib/kaohsiung-live.ts。
export const metadata: Metadata = withShare({
  title: `高雄 YouBike 哪裡有車、捷運現在有車嗎？高科大・駁二即時站況 — ${OWNER_NAME}`,
  description: "高雄 YouBike 全市現在幾站有車、幾站空了，高科大各校區、主要捷運站、駁二附近的站況，可借排行與離我最近；加上高雄捷運紅橘線與環狀輕軌的到站概況。資料來源：交通部 TDX。",
  alternates: { canonical: "/tools/kaohsiung-transit-live" },
});

export default function Page() {
  return <KhhTransitView />;
}
