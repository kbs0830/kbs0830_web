import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import FlightPosterView from "@/features/flight-poster/components/FlightPosterView";
import { OWNER_NAME } from "@/shared/site/site";

// 飛行紀錄海報產生器（TODO E8，2026-11-29）：免費工具帶流量，作品集接住流量。全部在瀏覽器裡跑，航線不上傳。
export const metadata: Metadata = withShare({
  title: `飛行紀錄海報產生器：貼上航線，畫成一張航線地圖 · Flight Poster — ${OWNER_NAME}`,
  description: "貼上你搭過的航線（機場三碼），在瀏覽器裡畫成一張簡潔的航線海報，下載 PNG 或 SVG。不用註冊、資料不上傳。",
  alternates: { canonical: "/tools/flight-poster" },
});

export default function Page() {
  return <FlightPosterView />;
}
