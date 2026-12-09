import type { Metadata } from "next";
import RadarView from "@/features/radar/components/RadarView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 自家雷達頁（2026-11-21，使用者：「自家雷達 · My Radar 沒能給更好看的頁面嗎?」）。
// 畫面在 features/radar/components/RadarView.tsx（跟英文 /en/radar 共用，2026-12-02）。
// 資料：scripts/server.js 每 5 秒在區網讀雷達寫的 data/radar.json（scripts/lib/radar.js 的 detail()）。
// 跟 /stats 一樣每次請求現讀檔（Cache Components：頁首是外殼、數字串流進來）→ 沒有 Markdown 版（Markdown 是 build 時預先產生的，會是舊數字）。
// ⚠️ 隱私：接收器在使用者家。這一頁只放數字、航空公司、時段——不放座標、涵蓋範圍、最遠距離（座標只在 /radar/live 直播畫面，2026-11-29 使用者同意粗略位置公開），
//    也不寫離哪個機場多近（CLAUDE.md「自家 FR24 雷達」）。

export const metadata: Metadata = withShare({
  title: `自架 ADS-B 飛機雷達：樹莓派＋SDR 接收、分享給 Flightradar24 · My Radar — ${OWNER_NAME}`,
  description: "家裡自己架的 ADS-B 接收器（樹莓派＋SDR），即時顯示現在收到幾架飛機、一天的節奏、航空公司，資料同時分享給 Flightradar24。",
  alternates: { canonical: "/radar" },
}, { ownImage: true });

export default function RadarPage() {
  return <RadarView />;
}
