import type { Metadata } from "next";
import FlightNumberView from "@/features/flight-number/components/FlightNumberView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 班號查詢（2026-12-10；後台待辦「【GSC】班號搜尋」：it241、br1169、it720、ci103 vs ci127 這類搜尋字，意圖明確但沒有專門回答的頁）。
// 畫面與資料來源都在 features/flight-number/（中英共用）。讀 searchParams（?q=）→ 頁首是外殼、查詢結果串流進來（Cache Components）；
// 不開「每班一頁」（400 頁薄內容的 SEO 風險）。canonical 不帶 ?q=：每個班號的結果是同一頁的不同狀態。
export const metadata: Metadata = withShare({
  title: `班號查詢：CI110、IT241、BR101 是哪一班？航線、起降時間、週幾飛與今天狀態 · Flight Number — ${OWNER_NAME}`,
  description:
    "輸入航班號碼，查這班是哪家航空公司、飛哪兩個機場、表定幾點起降（台灣時間與當地時間）、週幾飛、飛多久，以及小港、福岡機場今天的即時狀態與近 28 天準點紀錄。涵蓋台灣飛日本直飛班表，共掛班號也查得到。",
  alternates: { canonical: "/tools/flight-number" },
});

export default function FlightNumberPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  return <FlightNumberView searchParams={searchParams} />;
}
