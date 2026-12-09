import type { Metadata } from "next";
import StatsView from "@/features/stats/components/StatsView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 訪客分析頁（2026-11-09 公開流量頁 → 同天使用者要「訪客分析的頁面」，升級成這頁）。
// 這個網站是自己桌機架的，流量本身就是作品的一部分。只有彙總數字：不記 IP、完整 UA、完整網址、cookie。
// 資料：
//   - 真人訪客（瀏覽、工作階段、頁面、來源、裝置、時段）：features/stats/lib/visit-detail.ts，VisitBeacon 回報（要執行 JS）
//   - 國家：features/stats/lib/site-stats.ts（同一個回報）
//   - Cloudflare：features/stats/lib/cloudflare-analytics.ts（含機器人、含快取命中）
//   - 到達主機的請求：scripts/lib/raw-traffic.js（Cloudflare 快取之後只剩沒命中的）
// 每次請求現讀資料檔，所以沒有 Markdown 版（那是 build 時預先產生的）。
// 畫面在 features/stats/components/StatsView.tsx（跟英文 /en/stats 共用，2026-12-02）。

export const metadata: Metadata = withShare({
  title: `訪客分析 · Analytics — ${OWNER_NAME}`,
  description: "這個自架網站的訪客：每天多少人、看哪些頁、從哪裡來、用什麼裝置，還有 Cloudflare 跟 AI 爬蟲的數字。",
  alternates: { canonical: "/stats" },
}, { ownImage: true });

export default function StatsPage() {
  return <StatsView />;
}
