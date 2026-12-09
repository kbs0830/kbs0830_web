import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import AirTravelStatsView from "@/features/air-travel-stats/components/AirTravelStatsView";
import { OWNER_NAME } from "@/shared/site/site";
import { data, ymLabelEn } from "@/features/air-travel-stats/lib/aviation-stats";

export const metadata: Metadata = withShare({
  title: `Taiwan–Japan Air Travel Stats: Taiwanese Visitors to Japan and Taiwan Airport Passengers Since the Pandemic · Air Travel Stats — ${OWNER_NAME}`,
  description: `How many Taiwanese travel to Japan? Official data from Taiwan's CAA and the Japan National Tourism Organization (JNTO): international passengers at Taiwan's airports since 2016 and monthly Taiwanese visitors to Japan since 2003, and where each has recovered to. Updated to ${ymLabelEn(data.jnto.through)}.`,
  alternates: { canonical: "/en/tools/air-travel-stats" },
});

export default function Page() {
  return <AirTravelStatsView locale="en" />;
}
