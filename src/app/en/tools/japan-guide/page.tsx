import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import ToolHubPage from "@/features/tool-catalog/components/ToolHubPage";
import { TOOL_HUBS } from "@/features/tool-catalog/lib/tool-hubs";
import { OWNER_NAME } from "@/shared/site/site";

// 小工具整併第二輪（2026-12-03）：日本旅行指南總覽入口。成員頁網址照舊，內容在 features/tool-catalog/lib/tool-hubs.ts，頁面在 features/tool-catalog/components/ToolHubPage.tsx。
const hub = TOOL_HUBS["japan-guide"];

export const metadata: Metadata = withShare({
  title: `${hub.seoTitleEn} — ${OWNER_NAME}`,
  description: hub.seoDescEn,
  alternates: { canonical: "/en/tools/japan-guide" },
});

export default function EnglishJapanGuideToolPage() {
  return <ToolHubPage id="japan-guide" locale="en" />;
}
