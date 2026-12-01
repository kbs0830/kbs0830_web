import type { Metadata } from "next";
import YearView from "@/components/content/YearView";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版 /en/2026（2026-12-02）：畫面跟中文版共用 components/content/YearView.tsx。hreflang 由 withShare 依 canonical 自動產生。
export const metadata: Metadata = withShare(
  {
    title: `kbs0830.com in 2026: a year in review — ${OWNER_NAME}`,
    description: "This site runs on a desktop at home. From the first commit to now: commits, deployments, availability, the incidents, and the numbers for visitors and the home radar.",
    alternates: { canonical: "/en/2026" },
  },
  { ownImage: false },
);

export default function EnglishYearPage() {
  return <YearView locale="en" />;
}
