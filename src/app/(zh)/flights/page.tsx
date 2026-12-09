import type { Metadata } from "next";
import FlightsView from "@/features/travel/components/FlightsView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 畫面在 features/travel/components/FlightsView.tsx（跟英文 /en/flights 共用，2026-12-02）

export const metadata: Metadata = withShare({
  // 搜尋結果用的標題跟說明（TODO R3，2026-11-28）：具體的機場、航線比抽象描述容易被點；「不記日期」的說明留在頁面內
  title: `搭過的航線與機場紀錄：高雄、福岡、台北、東京 — ${OWNER_NAME}`,
  description: "個人航線紀錄：搭過的航線（高雄、福岡、台北、東京等）距離與次數、去過的機場與航空公司，附航線地圖和機型紀錄。",
  alternates: { canonical: "/flights", types: { "text/markdown": "/flights.md" } },
}, { ownImage: true });

export default function FlightsPage() {
  return <FlightsView />;
}
