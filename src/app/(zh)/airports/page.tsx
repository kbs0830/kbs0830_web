import type { Metadata } from "next";
import AirportsView from "@/features/airports/components/AirportsView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 機場即時時刻表（TODO D6，2026-11-22）：小港（KHH）跟福岡（FUK），最上面是高雄 ⇄ 福岡的直飛班機。
// 資料由伺服器 3 分鐘抓一次（features/airports/lib/airport-board.ts）。Cache Components：標題、說明、資料來源是 build 時畫好的外殼，
// 看板跟延誤統計在 <LiveBoards>（先 connection() 才讀「現在」），串流補進來。沒有 Markdown 版。
// 畫面在 features/airports/components/AirportsView.tsx（跟英文 /en/airports 共用，2026-12-02）。
// 只放機場公開的航班表，跟自家雷達無關（雷達不公開位置，這頁也不拿雷達資料來比對）。

export const metadata: Metadata = withShare(
  {
    // 2026-12-02 分工（總機確認）：「小港機場航班動態／起降時間／航班查詢」這組字交給專講小港的 /airports/khh（首屏＝接下來一小時），
    // 這頁是小港＋福岡兩座機場的完整看板與高雄 ⇄ 福岡直飛，標題鎖「機場時刻表」「福岡」「直飛」，兩頁不搶同一組字；canonical 各自指自己
    title: `高雄到福岡航班｜今天直飛班機時刻與高雄・福岡機場出發抵達看板 — ${OWNER_NAME}`,
    description: "高雄飛福岡、福岡飛高雄今天有哪些直飛航班：幾點起飛、幾點抵達、航班號與有沒有延誤；另有小港與福岡機場完整的出發、抵達看板（含登機門、取消）和小港近 30 天延誤統計。每 3 分鐘更新，資料來自機場公開航班表。",
    alternates: { canonical: "/airports" },
  },
  { ownImage: true },
);

export default function AirportsPage() {
  return <AirportsView />;
}
