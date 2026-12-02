import type { Metadata } from "next";
import { MrtCrossPlatformView } from "@/components/mrt/MrtViews";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-12-02：捷運小工具（站號、月台、平行轉乘）。資料與出處在 lib/mrt/，頁面本體在 components/mrt/MrtViews.tsx（中英共用）。
export const metadata: Metadata = withShare({
  title: `Taipei Metro Same-Platform Transfers: Guting, Dongmen, Ximen — ${OWNER_NAME}`,
  description: "Four Taipei stations let you change lines across one platform: Guting, Chiang Kai-Shek Memorial Hall, Dongmen and Ximen. Pick your line and direction to see which transfer is across the platform and which needs a level change.",
  alternates: { canonical: "/en/tools/mrt-cross-platform" },
});

export default function EnglishPage() {
  return <MrtCrossPlatformView locale="en" />;
}
