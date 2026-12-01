import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import EraView from "@/components/tools/pages/EraView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `What Gregorian Year Is Reiwa 8? Japanese Era, Minguo and Gregorian Year Converter · Era — ${OWNER_NAME}`,
  description:
    'Convert Reiwa, Heisei, Showa, Taisho and Meiji years to Gregorian and Minguo (ROC) years, with the Chinese zodiac. Makes sense of R8 or H31 on Japanese IDs, contracts and receipts.',
  alternates: { canonical: "/en/tools/era" },
});

export default function Page() {
  return <EraView locale="en" />;
}
