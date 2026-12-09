import type { Metadata } from "next";
import TravelView from "@/features/travel/components/TravelView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 /en/travel（2026-12-02）：畫面跟中文版共用 TravelView。hreflang 由 withShare 依 canonical 自動產生。
export const metadata: Metadata = withShare(
  {
    title: `Travel globe — ${OWNER_NAME}`,
    description: "The routes flown and the cities stayed in, on one rotating globe. Only airports and cities are recorded, never dates.",
    alternates: { canonical: "/en/travel" },
  },
  { ownImage: true },
);

export default function EnglishTravelPage() {
  return <TravelView locale="en" />;
}
