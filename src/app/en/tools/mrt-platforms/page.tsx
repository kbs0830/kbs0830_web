import type { Metadata } from "next";
import { MrtPlatformsView } from "@/components/mrt/MrtViews";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-12-02：捷運小工具（站號、月台、平行轉乘）。資料與出處在 lib/mrt/，頁面本體在 components/mrt/MrtViews.tsx（中英共用）。
export const metadata: Metadata = withShare({
  title: `Metro Platforms: Island or Side? Taipei Interchanges and Every Kaohsiung Station — ${OWNER_NAME}`,
  description: "Island or side platforms at every Taipei Metro interchange and every Kaohsiung MRT and light rail station, with sources. Where no reliable source exists it says to follow the signs.",
  alternates: { canonical: "/en/tools/mrt-platforms" },
});

export default function EnglishPage() {
  return <MrtPlatformsView locale="en" />;
}
