import type { Metadata } from "next";
import ZukanView from "@/features/radar/components/ZukanView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 /en/radar/zukan（2026-12-02）：畫面跟中文版共用 ZukanView。只有機型、日期、架次，沒有位置。
export const metadata: Metadata = withShare({
  title: `Aircraft Dex: the aircraft types my ADS-B receiver has picked up — ${OWNER_NAME}`,
  description: "Which aircraft has my home ADS-B receiver picked up? A321neo, 777-300ER, 747-8… types received are lit up with the date first seen; types not yet received are silhouettes.",
  alternates: { canonical: "/en/radar/zukan" },
});

export default function EnglishZukanPage() {
  return <ZukanView locale="en" />;
}
