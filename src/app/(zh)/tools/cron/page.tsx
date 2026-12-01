import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import CronView from "@/components/tools/pages/CronView";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-30：Cron 表達式解讀，邏輯在 lib/tools/cron.ts（有單元測試）
export const metadata: Metadata = withShare({
  title: `Cron 表達式在線解讀：翻成白話、列出下 5 次執行時間 · Cron — ${OWNER_NAME}`,
  description: "貼上 cron 表達式（例如 */5 * * * * 或 0 9 * * 1-5），翻成中文白話，列出接下來 5 次執行的日期時間，可切換台北、東京、UTC。支援 @daily 等巨集、月份星期英文縮寫。",
  alternates: { canonical: "/tools/cron" },
});

export default function Page() {
  return <CronView />;
}
