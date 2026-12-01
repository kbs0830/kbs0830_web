import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import AreaView from "@/components/tools/pages/AreaView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `Tsubo, Tatami and Square Meter Converter: How Big Is a 6-Tatami Room? · Area — ${OWNER_NAME}`,
  description:
    'Convert tsubo, tatami (jō), square meters and square feet. Handy for Japanese apartment listings: choose Kyoma, Edoma and other tatami sizes, and work out rent per tsubo.',
  alternates: { canonical: "/en/tools/area" },
});

export default function Page() {
  return <AreaView locale="en" />;
}
