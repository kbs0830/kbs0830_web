import type { Metadata } from "next";
import KhhFlightsView from "@/components/content/KhhFlightsView";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版 /en/airports/khh（2026-12-02）：畫面跟中文版共用 KhhFlightsView。
export const metadata: Metadata = withShare(
  {
    title: `Kaohsiung Airport (KHH) flight status: today's departures, arrivals and delays — ${OWNER_NAME}`,
    description:
      "Live flight status for Kaohsiung International Airport (KHH): departures and arrivals in the next hour with delays and cancellations, flights per hour today, frequent destinations, MRT and transport. Data from Kaohsiung International Airport, updated every 3 minutes.",
    alternates: { canonical: "/en/airports/khh" },
  },
  { ownImage: true },
);

export default function EnglishKhhFlightsPage() {
  return <KhhFlightsView locale="en" />;
}
