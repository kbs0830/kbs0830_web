import type { Metadata } from "next";
import StaysView from "@/features/japan-stays/components/StaysView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-14：日本 47 都道府縣・台灣人住宿熱度地圖（觀光廳宿泊旅行統計調査）。頁面本體在 features/japan-stays/components/StaysView.tsx。
export const metadata: Metadata = withShare({
  title: `日本 47 都道府縣・台灣人住宿熱度地圖：台灣人去日本都住哪裡？ · Japan Stays Map — ${OWNER_NAME}`,
  description:
    "觀光廳宿泊旅行統計調査逐月整理：點日本 47 個都道府縣，看台灣人住宿人泊、占外國旅客比例、跟去年同月與 2019 年疫情前比較，附排行（高→低、低→高）與韓國、香港對照。2015 年起每月資料，誤差大的估計值另外標示。",
  alternates: { canonical: "/tools/japan-stays" },
});

export default function Page() {
  return <StaysView />;
}
