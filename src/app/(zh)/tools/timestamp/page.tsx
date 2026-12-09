import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import DevConvertView from "@/features/timestamp/components/DevConvertView";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-11-29：Unix 時間戳記轉換，邏輯在 features/timestamp/lib/timestamp.ts（有單元測試）。
// 2026-12-02 小工具整併：Base64・URL・JWT（/tools/encode）、Cron 表達式解讀（/tools/cron）併進來當分頁 #encode、#cron，舊網址在 next.config.ts 轉過來
export const metadata: Metadata = withShare({
  title: `Unix 時間戳記轉換、Base64／JWT 解碼、Cron 表達式解讀：在瀏覽器裡算 · Dev Converters — ${OWNER_NAME}`,
  description: "貼上 Unix 時間戳記（秒或毫秒）換成 UTC、台北、東京時間；Base64、URL 編碼解碼與 JWT 解碼（exp 轉台北時間、判斷過期）；cron 表達式翻成白話並列出下 5 次執行時間。全部在瀏覽器裡算，不上傳。",
  alternates: { canonical: "/tools/timestamp" },
});

export default function Page() {
  return <DevConvertView />;
}
