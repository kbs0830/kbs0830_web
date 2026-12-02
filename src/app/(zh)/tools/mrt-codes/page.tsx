import type { Metadata } from "next";
import { MrtCodesView } from "@/components/mrt/MrtViews";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-12-02：捷運小工具（站號、月台、平行轉乘）。資料與出處在 lib/mrt/，頁面本體在 components/mrt/MrtViews.tsx（中英共用）。
export const metadata: Metadata = withShare({
  title: `捷運站號查詢：BL12、R10 是哪一站？台北＋高雄 — ${OWNER_NAME}`,
  description: "輸入 BL12、R10、O5 這樣的站號或站名，看是哪一站、哪條線、第幾站；臺北捷運與高雄捷運的站號編碼規則（字母取自路線色、高雄不補零）、路線色與轉乘站，附官方出處。",
  alternates: { canonical: "/tools/mrt-codes" },
});

export default function Page() {
  return <MrtCodesView />;
}
