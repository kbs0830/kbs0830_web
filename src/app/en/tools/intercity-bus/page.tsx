import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import { IntercityBusHubView } from "@/components/tools/pages/IntercityBusView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `Taiwan Highway Bus Schedules: Taipei, Taichung, Kaohsiung and More · Intercity Bus — ${OWNER_NAME}`,
  description: "Pick two cities on Taiwan's western corridor and see the scheduled highway-coach travel time, departures per day, first and last bus, busiest hours and which operators run it. From the government's open timetable data, with the data date.",
  alternates: { canonical: "/en/tools/intercity-bus" },
});

export default function Page() {
  return <IntercityBusHubView locale="en" />;
}
