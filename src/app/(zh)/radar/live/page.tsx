import type { Metadata } from "next";
import RadarLiveScreen from "@/features/radar/components/RadarLiveScreen";
import { OWNER_NAME } from "@/shared/site/site";
import WidgetBoundary from "@/shared/ui/WidgetBoundary";

// 直播畫面（OBS 瀏覽器來源，建議 1920×1080，網址 https://kbs0830.com/radar/live）。
// 不包 PageShell（沒有導覽列）、不進 sitemap、noindex；資料與隱私規則見 RadarLiveScreen.tsx、scripts/lib/radar-live.js
export const metadata: Metadata = {
  title: `即時飛機雷達 · Live Radar — ${OWNER_NAME}`,
  description: "高雄的家用 ADS-B 接收器即時直播畫面：現在收到幾架飛機、各航班的資訊，以及今天累積的統計。給直播（OBS）用的全螢幕頁。",
  robots: { index: false, follow: false },
};

export default function RadarLivePage() {
  return <WidgetBoundary><RadarLiveScreen /></WidgetBoundary>;
}
