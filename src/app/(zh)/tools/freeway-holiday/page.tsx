import type { Metadata } from "next";
import FreewayHolidayView from "@/features/freeway-holiday/components/FreewayHolidayView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 國道連假塞車時光機（2026-12-14）：頁面本體在 features/freeway-holiday/components/FreewayHolidayView.tsx。
export const metadata: Metadata = withShare({
  title: `國道連假塞車時光機：春節、228 幾點最塞（2022～2026 實測） · Freeway Holiday — ${OWNER_NAME}`,
  description: "過去五年春節與 228 連假，國 1、國 3、國 5 每 30 分鐘哪一段塞、塞幾公里：選方向跟除夕、初一、初二…，看歷年同一天的熱度格與最塞時段排行。高公局交通資料庫實測，不是預報。",
  alternates: { canonical: "/tools/freeway-holiday" },
});

export default function FreewayHolidayPage() {
  return <FreewayHolidayView />;
}
