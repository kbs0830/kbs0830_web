import type { Metadata } from "next";
import KhhFlightsView from "@/features/airports/components/KhhFlightsView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 高雄小港機場航班動態（流量待辦，2026-12-01，使用者：「我缺流量啊～」）。
// Search Console 11/01～11/28「小港機場航班動態」「小港機場飛機起降時間」「高雄小港機場航班查詢」都有曝光，但沒有一頁專門回答——
// /airports 是小港＋福岡兩座機場的看板，這頁只講小港，首屏就是「接下來一小時」誰出發、誰抵達、有沒有延誤。
// 資料全部重用：看板＝features/airports/lib/airport-board.ts（3 分鐘快取，機場掛了給上一次的）、常飛航點與準點率＝延誤記錄器的 data/airport-delays.json、
// 「現在高雄上空」＝自家雷達的公開摘要 summarize()（只有架數，沒有位置；雷達位置不能出現在頁面上）。不另外抓機場網站。
// Cache Components：標題、航廈交通、資料來源是 build 時的外殼；航班、雷達在 <Suspense> 裡（先 connection() 再讀「現在」）。
// 畫面在 features/airports/components/KhhFlightsView.tsx（跟英文 /en/airports/khh 共用，2026-12-02）。
// 航廈與交通只寫官網查得到的事實，每條附出處（2026-12-01 讀過 kia.gov.tw 的交通頁、設施服務頁）。

const PATH = "/airports/khh";

export const metadata: Metadata = withShare(
  {
    title: `小港機場即時航班｜航班動態、今日起降、航班查詢與延誤準點 — ${OWNER_NAME}`,
    description:
      "小港機場（高雄國際機場 KHH）今天的航班動態：接下來一小時的出發與抵達班機，到目前為止準點、延誤、取消幾班，機場現在的天氣白話與對起降的影響，可用航班號或目的地查今日全部航班。資料來自高雄國際航空站，每 3 分鐘更新。",
    alternates: { canonical: PATH },
  },
  { ownImage: true },
);

export default function KhhFlightsPage() {
  return <KhhFlightsView />;
}
