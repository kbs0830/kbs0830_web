import type { Metadata } from "next";
import RadarView from "@/features/radar/components/RadarView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 /en/radar（2026-12-02）：畫面跟中文版共用 RadarView。隱私規則一樣：只有數字、航空公司、時段，不放位置、涵蓋範圍、離哪個機場多近。
export const metadata: Metadata = withShare({
  title: `A self-built ADS-B aircraft radar: Raspberry Pi + SDR, feeding Flightradar24 · My Radar — ${OWNER_NAME}`,
  description: "An ADS-B receiver built at home (Raspberry Pi + SDR) showing how many aircraft are being received right now, the rhythm of the day and the airlines, with the data also shared with Flightradar24.",
  alternates: { canonical: "/en/radar" },
}, { ownImage: true });

export default function EnglishRadarPage() {
  return <RadarView locale="en" />;
}
