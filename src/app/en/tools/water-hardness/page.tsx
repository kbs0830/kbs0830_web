import type { Metadata } from "next";
import WaterView from "@/features/water-hardness/components/WaterView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

export const metadata: Metadata = withShare({
  title: `Is My Tap Water Soft or Hard? Taiwan Water Hardness Map by Township — ${OWNER_NAME}`,
  description: "Pick a Taiwanese county and township to see the total hardness Taiwan Water publishes, whether it is soft or hard on the USGS scale, and how it compares with the 300 mg/L legal limit. 341 townships; no data is guessed.",
  alternates: { canonical: "/en/tools/water-hardness" },
});

export default function EnglishPage() {
  return <WaterView locale="en" />;
}
