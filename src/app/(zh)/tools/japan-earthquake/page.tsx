import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import QuakeView from "@/features/japan-earthquake/components/QuakeView";

// 日本地震即時・旅客版（2026-12-08，新工具挑題第 3 名：每次大地震「日本地震」在台灣都爆量搜尋，新聞站只報哪裡地震，這頁多做旅客角度）。
// 頁面本體在 features/japan-earthquake/components/QuakeView.tsx；資料 features/japan-earthquake/lib/（氣象廳 list.json，伺服器最快 3 分鐘抓一次）。
export const metadata: Metadata = withShare({
  title: `日本地震即時：最新震度、震央與對旅客的意思 · 電車會停嗎 — ${OWNER_NAME}`,
  description: "日本氣象廳最新的有感地震：時間（台灣／日本時間）、震央、規模、最大震度與震央地圖。每個震度在室內是什麼感覺、新幹線與電車會不會停、收到緊急地震速報與海嘯警報該怎麼做，全部附官方出處。",
  alternates: { canonical: "/tools/japan-earthquake" },
});

export default function Page() {
  return <QuakeView />;
}
