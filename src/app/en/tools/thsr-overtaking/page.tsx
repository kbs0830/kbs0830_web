import type { Metadata } from "next";
import ThsrOvertakingView from "@/components/thsr/ThsrOvertakingView";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `Which THSR Trains Wait to Be Passed, and Where? Taiwan High Speed Rail Overtaking — ${OWNER_NAME}`,
  description: "Pick a Taiwan High Speed Rail train to see where it waits, how much longer than the fastest train on that leg, and which trains pass it; plus the stations where it happens most. Worked out from the scheduled timetable, with its effective date.",
  alternates: { canonical: "/en/tools/thsr-overtaking" },
});

export default function EnglishPage() {
  return <ThsrOvertakingView locale="en" />;
}
