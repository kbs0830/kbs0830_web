import type { Metadata } from "next";
import FlightsView from "@/features/travel/components/FlightsView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 /en/flights（2026-12-02）：畫面跟中文版共用 FlightsView；只有航班代碼＋起降機場，不記日期。
export const metadata: Metadata = withShare({
  title: `Routes and airports flown: Kaohsiung, Fukuoka, Taipei, Tokyo — ${OWNER_NAME}`,
  description: "A personal flight log: the routes flown (Kaohsiung, Fukuoka, Taipei, Tokyo and more) with distances and counts, the airports and airlines, plus a route map and aircraft types.",
  alternates: { canonical: "/en/flights" },
}, { ownImage: true });

export default function EnglishFlightsPage() {
  return <FlightsView locale="en" />;
}
