import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import { IntercityBusView } from "@/components/tools/pages/IntercityBusView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `Taiwan Highway Bus Routes, Times and Fares Between Big Cities · Intercity Bus — ${OWNER_NAME}`,
  description: "Pick two of Taiwan's six big cities or Taoyuan Airport and see every scheduled highway-coach route: operator, stops, departures per day, first and last bus, travel time and fares, sortable. Government open timetable data, with the data date.",
  alternates: { canonical: "/en/tools/intercity-bus" },
});

export default function Page() {
  return <IntercityBusView locale="en" />;
}
