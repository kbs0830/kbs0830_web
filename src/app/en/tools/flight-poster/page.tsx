import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import FlightPosterView from "@/components/tools/pages/FlightPosterView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `Flight Log Poster Maker: Paste Your Routes, Get a Route Map · Flight Poster — ${OWNER_NAME}`,
  description:
    'Paste the routes you have flown (3-letter airport codes) and draw a clean route-map poster in your browser, then download it as PNG or SVG. No sign-up, nothing uploaded.',
  alternates: { canonical: "/en/tools/flight-poster" },
});

export default function Page() {
  return <FlightPosterView locale="en" />;
}
