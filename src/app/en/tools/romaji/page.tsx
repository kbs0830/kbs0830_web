import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import RomajiView from "@/components/tools/pages/RomajiView";
import { OWNER_NAME } from "@/lib/site/site";

// 羅馬字轉換：英文版
export const metadata: Metadata = withShare({
  title: `Japanese Name to Romaji: Passport Hepburn, Standard Hepburn, Kunrei — ${OWNER_NAME}`,
  description: "Convert hiragana or katakana to romaji: passport spelling (MOFA Hepburn, all caps), standard Hepburn with macrons and Kunrei-shiki side by side, for passports, flight bookings and visa forms.",
  alternates: { canonical: "/en/tools/romaji" },
});

export default function Page() {
  return <RomajiView locale="en" />;
}
