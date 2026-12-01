import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import TimestampView from "@/components/tools/pages/TimestampView";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-29：Unix 時間戳記轉換，邏輯在 lib/tools/timestamp.ts（有單元測試）
export const metadata: Metadata = withShare({
  title: `Unix 時間戳記轉換：秒、毫秒換成台北、東京時間 · Timestamp — ${OWNER_NAME}`,
  description: "貼上 Unix 時間戳記（秒或毫秒）或日期，馬上換成 UTC、台北、東京時間跟 ISO 8601，順便看是幾小時前。在瀏覽器裡算，不上傳。",
  alternates: { canonical: "/tools/timestamp" },
});

export default function Page() {
  return <TimestampView />;
}
