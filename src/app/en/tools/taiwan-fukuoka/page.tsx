import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import TaiwanFukuokaView from "@/features/taiwan-fukuoka/components/TaiwanFukuokaView";

// 英文版（2026-12-02）：畫面跟中文版共用 features/taiwan-fukuoka/components/TaiwanFukuokaView.tsx，傳 locale="en"
export const metadata: Metadata = withShare({
  title: "Taiwan to Fukuoka Direct Flights Today: Kaohsiung, Taoyuan, Taichung",
  description: "Today's direct flights between Taiwan and Fukuoka: departure and arrival times, flight numbers, airlines and delays. Refreshed every 3 minutes.",
  alternates: { canonical: "/en/tools/taiwan-fukuoka" },
});

export default function EnglishTaiwanFukuokaPage() {
  return <TaiwanFukuokaView locale="en" />;
}
