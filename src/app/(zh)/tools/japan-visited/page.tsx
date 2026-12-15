import type { Metadata } from "next";
import VisitedView from "@/features/japan-visited/components/VisitedView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-15：日本 47 都道府縣踏破地圖（台灣人視角）。頁面本體在 features/japan-visited/components/VisitedView.tsx。
export const metadata: Metadata = withShare({
  title: `日本 47 都道府縣踏破地圖：你去過日本幾個縣？ · Japan Visited Map — ${OWNER_NAME}`,
  description:
    "點日本地圖標出住過、玩過、路過的縣，算踏破率、經縣值與制霸稱號（九州制霸、全國制霸），用觀光廳台灣人住宿統計看你走的是王道還是秘境，一鍵產生分享圖與分享連結。紀錄只存在你的瀏覽器。",
  alternates: { canonical: "/tools/japan-visited" },
});

export default function Page() {
  return <VisitedView />;
}
