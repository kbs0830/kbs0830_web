import type { Metadata } from "next";
import AccidentsView, { ACCIDENT_FIRST as first, ACCIDENT_LAST as last } from "@/features/kaohsiung-accidents/components/AccidentsView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版（2026-12-02）：畫面跟中文版共用 features/kaohsiung-accidents/components/AccidentsView.tsx，傳 locale="en"
export const metadata: Metadata = withShare({
  title: `Kaohsiung Traffic Accident Map: A1 and A2 Crash Hotspots, Times and Causes (${first}–${last}) — ${OWNER_NAME}`,
  description: `Traffic crashes in Kaohsiung, Taiwan, ${first}–${last}: hotspot maps and rankings for fatal (A1) and injury (A2) crashes, time of day and week, causes as first assessed by police, and vehicle types involved. Built from the police's case-level open data, with crashes that have wrong coordinates excluded.`,
  alternates: { canonical: "/en/tools/kaohsiung-accidents" },
});

export default function EnglishKaohsiungAccidentsPage() {
  return <AccidentsView locale="en" />;
}
