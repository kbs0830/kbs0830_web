import type { Metadata } from "next";
import { JapanMonthIndexEn } from "@/components/tools/JapanMonthPageEn";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// Japan by month, English index (2026-12-09): one card per month; month pages in [month]/page.tsx. hreflang to /tools/japan-month comes from withShare().
export const metadata: Metadata = withShare({
  title: `Best Time to Visit Japan: Weather by Month & What to Wear — ${OWNER_NAME}`,
  description: "Japan month by month: average temperatures in 9 cities from Sapporo to Okinawa, what to wear, cherry blossoms, festivals and Japanese holidays to avoid. Climate normals, not a forecast.",
  alternates: { canonical: "/en/tools/japan-month" },
});

export default function EnglishJapanMonthIndex() {
  return <JapanMonthIndexEn />;
}
