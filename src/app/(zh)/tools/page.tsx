import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import ToolsOverview from "@/features/tool-catalog/components/ToolsOverview";
import { OWNER_NAME } from "@/shared/site/site";

// 小工具總覽（2026-11-24 起；2026-12-01 改版；2026-12-03 全站 UI/UX 健檢包 B：一套分類、拆掉三個總覽入口、最常用 3 個、「新」自動過期）。
// 頁面本體在 features/tool-catalog/components/ToolsOverview.tsx（跟英文版 /en/tools 共用）。
// - 分組：shared/registry/site-map.ts 的 TOOL_GROUPS（右上角選單、工具頁尾同一份）；一句話、排序：features/tool-catalog/lib/tools-overview.ts
// - 最常用排前面：features/tool-catalog/lib/tool-views.ts 讀 /stats 同一份 visits-detail.json 的近 30 天瀏覽數（build 時讀，每次部署重排；不要改回 "use cache"，原因見該檔）；資料不夠就照手動順序
export const metadata: Metadata = withShare({
  title: `小工具 · Tools — ${OWNER_NAME}`,
  description: "免費線上小工具：日幣換匯哪家銀行便宜、日本消費稅與退稅試算、日本天氣穿搭、台灣飛福岡班機、機場距離、高鐵台鐵交會、選舉地圖、AI 爬蟲與 CSP 檢查。不用登入、不存你輸入的東西。",
  alternates: { canonical: "/tools" },
}, { ownImage: true });

export default function ToolsPage() {
  return <ToolsOverview />;
}
