import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import AirportDistanceView from "@/features/airport-distance/components/AirportDistanceView";
import { hmShortEn, hubHighlights } from "@/features/airport-distance/lib/popular-routes";

// 2026-12-05 answer first: numbers come from routeInfo(), same as the route pages
const { fuk, nrt, kix, cts } = hubHighlights();

export const metadata: Metadata = withShare({
  title: `Taiwan to Japan flight time: Taipei to Tokyo ~${hmShortEn(nrt.hours)} | Distance by airport`,
  description:
    `Taoyuan to Fukuoka ~${hmShortEn(fuk.hours)}, Tokyo Narita ~${hmShortEn(nrt.hours)}, Osaka Kansai ~${hmShortEn(kix.hours)}, Sapporo New Chitose ~${hmShortEn(cts.hours)}. ` +
    "One table of distance and flight time from every Taiwan airport to Japan, plus an arrival-time calculator (1-hour time difference, next-day flag).",
  alternates: { canonical: "/en/tools/airport-distance" },
});

export default function Page() {
  return <AirportDistanceView locale="en" />;
}
