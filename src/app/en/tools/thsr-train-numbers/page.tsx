import type { Metadata } from "next";
import ThsrNumbersView from "@/components/thsr/ThsrNumbersView";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `What a Taiwan High Speed Rail Train Number Means: Odd Is Southbound, and More — ${OWNER_NAME}`,
  description: "Type a THSR train number to see its direction, stops and running days, plus numbering patterns checked against the timetable (odd southbound, four-digit limited-day trains, 8xx stops everywhere), with the timetable edition they come from.",
  alternates: { canonical: "/en/tools/thsr-train-numbers" },
});

export default function EnglishPage() {
  return <ThsrNumbersView locale="en" />;
}
