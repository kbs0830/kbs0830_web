import type { Metadata } from "next";
import AirportsView from "@/components/content/AirportsView";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版 /en/airports（2026-12-02）：畫面跟中文版共用 AirportsView。title 鎖「airport boards／Fukuoka／direct」，跟 /en/airports/khh（小港航班動態）不搶同一組字。
export const metadata: Metadata = withShare(
  {
    title: `Kaohsiung & Fukuoka airport boards: today's departures, arrivals and direct flights — ${OWNER_NAME}`,
    description: "Today's full departure and arrival boards for Kaohsiung (KHH) and Fukuoka airports (gates, delays, cancellations), today's direct Kaohsiung ⇄ Fukuoka flights, and Kaohsiung delay statistics for the last 30 days. Updated every 3 minutes from the airports' public flight data.",
    alternates: { canonical: "/en/airports" },
  },
  { ownImage: true },
);

export default function EnglishAirportsPage() {
  return <AirportsView locale="en" />;
}
