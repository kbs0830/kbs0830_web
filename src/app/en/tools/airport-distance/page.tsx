import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import AirportDistanceView from "@/components/tools/pages/AirportDistanceView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `Taiwan to Japan Flight Time & Distance by Airport, Plus Arrival Time Calculator — ${OWNER_NAME}`,
  description:
    "Distance and flight time from every Taiwan airport to Japan, in one table. Pick the airports and departure time to see when you land in Japan (1-hour time difference, next-day flag), or enter any two 3-letter airport codes.",
  alternates: { canonical: "/en/tools/airport-distance" },
});

export default function Page() {
  return <AirportDistanceView locale="en" />;
}
