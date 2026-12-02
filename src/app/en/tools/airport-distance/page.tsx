import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import AirportDistanceView from "@/components/tools/pages/AirportDistanceView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `What Time Do I Land? Taiwan to Japan Arrival Time Calculator and Airport Distance · Airport Distance — ${OWNER_NAME}`,
  description:
    "Leaving Taiwan at 10:00, what time do you land in Japan? Pick the airports and departure time to get the local arrival time, with the 1-hour time difference and next-day flag. You can also enter two 3-letter airport codes (such as TPE and FUK) to get the flight distance in km and miles and a rough flight time, for about 3,200 airports with scheduled service; then add the flight time to your local departure time to see when you land and whether it's the next day.",
  alternates: { canonical: "/en/tools/airport-distance" },
});

export default function Page() {
  return <AirportDistanceView locale="en" />;
}
