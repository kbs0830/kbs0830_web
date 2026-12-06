import type { Metadata } from "next";
import FreewayView from "@/components/freeway/FreewayView";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 國道即時路況（2026-12-06）：頁面本體在 components/freeway/FreewayView.tsx，資料與用量說明在 lib/freeway/live.ts。
export const metadata: Metadata = withShare({
  title: `國道即時路況：現在哪裡塞車、台北到台中高雄開車要多久 · Freeway Traffic — ${OWNER_NAME}`,
  description: "國道現在哪裡塞：全國壅塞段數、最慢的路段排行（可排序）、國 1 與國 3 南下北上壅塞條，以及台北到新竹、台中、嘉義、高雄現在開車大約多久。每 5 分鐘更新，資料來自交通部 TDX。",
  alternates: { canonical: "/tools/freeway" },
});

export default function FreewayPage() {
  return <FreewayView />;
}
