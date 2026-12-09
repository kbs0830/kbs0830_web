import type { Metadata } from "next";
import { MrtView } from "@/features/mrt/components/MrtViews";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-02：捷運小工具，一頁三分頁（站號、月台、平行轉乘）。資料與出處在 features/mrt/lib/，頁面本體在 features/mrt/components/MrtViews.tsx（中英共用）。
export const metadata: Metadata = withShare({
  title: `Taipei & Kaohsiung Metro: Station Codes, Platforms, Same-Platform Transfers — ${OWNER_NAME}`,
  description: "Look up a metro station code such as BL12 or R10, how Taipei Metro and Kaohsiung MRT codes work, island or side platforms station by station, and where you can change lines across one platform (Guting, Dongmen, Ximen). Sources for every fact.",
  alternates: { canonical: "/en/tools/mrt" },
});

export default function EnglishPage() {
  return <MrtView locale="en" />;
}
