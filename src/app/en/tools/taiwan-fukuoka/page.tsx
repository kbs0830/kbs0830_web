import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import TaiwanFukuokaView from "@/components/tools/TaiwanFukuokaView";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02）：畫面跟中文版共用 components/tools/TaiwanFukuokaView.tsx，傳 locale="en"
export const metadata: Metadata = withShare({
  title: `Direct Flights Between Taiwan and Fukuoka Today: Kaohsiung, Taipei, Taichung — Times, Airlines, Delays — ${OWNER_NAME}`,
  description: "Every direct flight today between Taiwan's airports (Kaohsiung, Taoyuan, Taichung and more) and Fukuoka: departure and arrival times, airlines and delays. Data from Fukuoka Airport, refreshed every 3 minutes.",
  alternates: { canonical: "/en/tools/taiwan-fukuoka" },
});

export default function EnglishTaiwanFukuokaPage() {
  return <TaiwanFukuokaView locale="en" />;
}
