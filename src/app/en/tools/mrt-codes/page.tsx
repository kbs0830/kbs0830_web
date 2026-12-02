import type { Metadata } from "next";
import { MrtCodesView } from "@/components/mrt/MrtViews";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-12-02：捷運小工具（站號、月台、平行轉乘）。資料與出處在 lib/mrt/，頁面本體在 components/mrt/MrtViews.tsx（中英共用）。
export const metadata: Metadata = withShare({
  title: `Metro Station Codes: What Is BL12 or R10? Taipei and Kaohsiung — ${OWNER_NAME}`,
  description: "Type a station code such as BL12, R10 or O5 to see which station and line it is and where it sits on the line. How Taipei Metro and Kaohsiung MRT codes work, line colours and interchanges, with sources.",
  alternates: { canonical: "/en/tools/mrt-codes" },
});

export default function EnglishPage() {
  return <MrtCodesView locale="en" />;
}
