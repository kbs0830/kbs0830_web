import type { Metadata } from "next";
import ThsrView from "@/features/thsr/components/ThsrView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

export const metadata: Metadata = withShare({
  title: `Taiwan High Speed Rail: Overtaking, Train Crossings and Train Numbers — ${OWNER_NAME}`,
  description: "Enter a Taiwan High Speed Rail train number to see where it waits for a faster train, which trains pass it, which oncoming trains it crosses and roughly when, and what the numbering means (odd is southbound). Worked out from the scheduled timetable with its date; inaccurate when trains run late.",
  alternates: { canonical: "/en/tools/thsr" },
});

export default function EnglishPage() {
  return <ThsrView locale="en" />;
}
