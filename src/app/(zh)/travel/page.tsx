import type { Metadata } from "next";
import TravelView from "@/features/travel/components/TravelView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 旅行地球（TODO A5，2026-11-21）：飛行紀錄＋住宿紀錄放在同一顆地球上。/flights、/hotels 照舊（明細在那兩頁）。
// 地球是 client（Canvas 2D），資料 build 時就算好傳進去；靜態頁，有 Markdown 版。
export const metadata: Metadata = withShare(
  {
    title: `旅行地球 · Travel — ${OWNER_NAME}`,
    description: "搭過的航線跟住過的城市，畫在同一顆可以轉的地球上。只記機場跟城市，不記日期。",
    alternates: { canonical: "/travel", types: { "text/markdown": "/travel.md" } },
  },
  { ownImage: true },
);

export default function TravelPage() {
  return <TravelView />;
}
