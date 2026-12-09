import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import MyTripView from "@/features/my-trip/components/MyTripView";

// 我的旅程（2026-12-09，使用者選「我的旅程整合頁」）：填出發日、回程日、城市，一頁串起天氣、假日、櫻花紅葉、匯率、地震、出發前準備。
// 為什麼放 /tools/my-trip 而不是 /trip：登記進 shared/registry/tool-registry.ts 就自動有選單、/tools、Ctrl+K、sitemap、llms.txt、Markdown 版、FAQ JSON-LD；
// /trip 要另外手動加 sitemap、頁名、選單，而且它本質就是「串起其他小工具」的工具頁。頁面本體在 features/my-trip/components/MyTripView.tsx。
export const metadata: Metadata = withShare({
  title: `我的日本旅程：填日期與城市，一頁看天氣、連假、櫻花、匯率、地震 — ${OWNER_NAME}`,
  description: "填出發日、回程日和要去的日本城市（福岡、東京、大阪、京都、札幌、沖繩等 13 城），一頁看完那幾天的天氣與穿著、日本與台灣連假人潮、櫻花紅葉季節、日幣匯率、最近地震，以及入境、行動電源、退稅、回台免稅的提醒。行程只存在你的瀏覽器。",
  alternates: { canonical: "/tools/my-trip" },
});

export default function Page() {
  return <MyTripView />;
}
