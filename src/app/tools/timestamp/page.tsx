import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import TimestampConverter from "@/components/tools/TimestampConverter";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-29：Unix 時間戳記轉換，邏輯在 lib/tools/timestamp.ts（有單元測試）
export const metadata: Metadata = withShare({
  title: `Unix 時間戳記轉換：秒、毫秒換成台北、東京時間 · Timestamp — ${OWNER_NAME}`,
  description: "貼上 Unix 時間戳記（秒或毫秒）或日期，馬上換成 UTC、台北、東京時間跟 ISO 8601，順便看是幾小時前。在瀏覽器裡算，不上傳。",
  alternates: { canonical: "/tools/timestamp" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Timestamp" title={<>時間戳記轉換</>} intro="log 裡一串 1700000000 到底是幾點？貼上來換成台北、東京時間。">
      <ToolJsonLd href="/tools/timestamp" />
      <TimestampConverter />
      <ToolNote>
        <p>Unix 時間戳記是從 1970-01-01 00:00:00 UTC 起算的秒數（JavaScript 用毫秒）。日期字串沒有寫時區就當台北時間（+08:00），要指定時區請寫成 2026-11-29T08:00:00Z 或 +09:00 這種格式。</p>
        <p>全部在你的瀏覽器裡算，輸入的東西不會送出去。</p>
      </ToolNote>
    </PageShell>
  );
}
