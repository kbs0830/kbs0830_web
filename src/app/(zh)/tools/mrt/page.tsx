import type { Metadata } from "next";
import { MrtView } from "@/features/mrt/components/MrtViews";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-02：捷運小工具，一頁三分頁（站號、月台、平行轉乘）。資料與出處在 features/mrt/lib/，頁面本體在 features/mrt/components/MrtViews.tsx（中英共用）。
export const metadata: Metadata = withShare({
  title: `捷運站號、月台、平行轉乘：BL12 是哪一站？台北＋高雄 — ${OWNER_NAME}`,
  description: "查 BL12、R10、O5 這樣的捷運站號是哪一站，臺北捷運與高雄捷運的站號規則；每個轉乘站與高雄每一站是島式或側式月台；台北古亭、中正紀念堂、東門、西門同月台怎麼換線。每項資料附出處，查不到的寫「請看站內指標」。",
  alternates: { canonical: "/tools/mrt" },
});

export default function Page() {
  return <MrtView />;
}
