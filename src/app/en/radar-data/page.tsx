import type { Metadata } from "next";
import RadarDataView from "@/components/radar/RadarDataView";
import { OWNER_NAME } from "@/lib/site/site";

// English /en/radar-data: same access rules as /radar-data (noindex, not in the sitemap)
export const metadata: Metadata = {
  title: `Radar CSV downloads — ${OWNER_NAME}`,
  alternates: { canonical: "/en/radar-data" },
  robots: { index: false, follow: false },
};

export default function Page() {
  return <RadarDataView locale="en" />;
}
