import type { Metadata } from "next";
import AccidentsView, { ACCIDENT_FIRST as first, ACCIDENT_LAST as last } from "@/features/kaohsiung-accidents/components/AccidentsView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-11-30：高雄交通事故地圖。警政署 A1／A2 逐案資料（107～114 年）彙整成高雄市的熱點、時段、肇因（scripts/build-kaohsiung-accidents.py）。
// 2026-12-02 雙語版：頁面本體搬到 features/kaohsiung-accidents/components/AccidentsView.tsx（中英共用，傳 locale），這裡只剩 metadata。
// 只呈現統計：不做「誰的錯」「哪裡最危險」的結論（沒有車流量，只能說事故多）。
export const metadata: Metadata = withShare({
  title: `高雄交通事故地圖：A1・A2 事故熱點、時段、肇因統計（${first}–${last}） · Kaohsiung Traffic Accidents — ${OWNER_NAME}`,
  description: `高雄市 ${first}–${last} 年的交通事故：死亡（A1）與受傷（A2）事故的熱點地圖與排行、一天與一週的時段、警方初判肇因、涉入車種。資料是警政署的逐案開放資料，已排除座標填錯的事故。`,
  alternates: { canonical: "/tools/kaohsiung-accidents" },
});

export default function Page() {
  return <AccidentsView />;
}
