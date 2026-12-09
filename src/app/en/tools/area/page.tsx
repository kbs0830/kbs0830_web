import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import AreaView from "@/features/area/components/AreaView";
import { OWNER_NAME } from "@/shared/site/site";

export const metadata: Metadata = withShare({
  title: `Japan Converter: Tsubo, Tatami, m² and Reiwa, Minguo, Gregorian Years · Area & Era — ${OWNER_NAME}`,
  description:
    'Convert tsubo, tatami (jō), square meters and square feet. Handy for Japanese apartment listings: choose Kyoma, Edoma and other tatami sizes, and work out rent per tsubo. Also converts Reiwa, Heisei, Showa, Taisho and Meiji years to Gregorian and Minguo (ROC) years, with the Chinese zodiac, so R8 or H31 on Japanese IDs, contracts and receipts makes sense.',
  alternates: { canonical: "/en/tools/area" },
});

export default function Page() {
  return <AreaView locale="en" />;
}
