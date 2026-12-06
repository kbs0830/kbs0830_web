import type { Metadata } from "next";
import PageShell from "@/components/layout/PageShell";
import NewYearHolidayBody from "@/components/tools/NewYearHolidayBody";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-12-07：內容與出處在 lib/tools/new-year-holiday.ts；頂部狀態與國道摘要在 <Suspense> 內（Cache Components）。
export const metadata: Metadata = withShare({
  title: `2027 元旦連假 1/1–1/3：國道高乘載、台鐵高鐵加開、跨年交通 — ${OWNER_NAME}`,
  description: "2027 元旦連假 1/1～1/3 共 3 天：國道 1/2、1/3 國 5 北向高乘載管制、收費優惠與匝道封閉，台鐵加開 139 列次、高鐵加開 74 班次，逐日時間軸；每項標官方出處與查證日，連假結束後自動改導向春節。",
  alternates: { canonical: "/tools/new-year-holiday-2027" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · New Year Holiday" title={<>2027 元旦連假交通</>} intro="跨年到 1/3 收假：國道哪天管制、台鐵高鐵加開多少、收假日要注意什麼，逐日看。">
      <ToolJsonLd href="/tools/new-year-holiday-2027" />
      <NewYearHolidayBody />
    </PageShell>
  );
}
