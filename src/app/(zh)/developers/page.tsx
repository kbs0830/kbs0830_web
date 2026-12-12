import type { Metadata } from "next";
import DevelopersView from "@/features/developers/components/DevelopersView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 開發者頁（TODO A9＋A10，2026-11-21）：公開 JSON API（/api/v1）跟 MCP 伺服器（/mcp）的說明。靜態頁，有 Markdown 版。
// 畫面在 features/developers/components/DevelopersView.tsx（跟英文 /en/developers 共用，2026-12-01）
export const metadata: Metadata = withShare({
  title: `開發者 · API & MCP — ${OWNER_NAME}`,
  description: "這個網站的公開唯讀 JSON API（OpenAPI 3.1）跟 MCP 伺服器：作品、文章、現況、飛行紀錄、雷達統計，加上日本天氣、JR Pass、日幣、行動電源等旅行小工具，AI 助理可以直接查。",
  alternates: { canonical: "/developers", types: { "text/markdown": "/developers.md" } },
}, { ownImage: true });

export default function DevelopersPage() {
  return <DevelopersView />;
}
