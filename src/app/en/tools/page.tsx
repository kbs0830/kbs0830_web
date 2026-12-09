import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import ToolsOverview from "@/features/tool-catalog/components/ToolsOverview";
import { OWNER_NAME } from "@/shared/site/site";

// 英文工具總覽（2026-12-03 全站 UI/UX 健檢包 B；之前 /en/tools 307 到 /en#home-tools，英文沒有總覽頁）。
// 跟中文 /tools 同一個元件、同一套分組，只列有英文頁的工具（shared/i18n/config.ts 的 HAS_ENGLISH＋shared/registry/tool-en.ts）。
// hreflang 自動帶（HAS_ENGLISH 有 /tools）：中文 /tools、英文 /en/tools、日文 /ja/tools 互相指向。
export const metadata: Metadata = withShare({
  title: `Free Tools for Japan Trips and Taiwan Travel — ${OWNER_NAME}`,
  description:
    "Free online tools: compare Taiwan bank yen rates, Japan consumption tax and refunds, Japan weather and what to wear, Taiwan to Fukuoka flights, airport distances, Taiwan high-speed rail and railway crossings, and self-hosting checks. No sign-up, nothing you type is stored.",
  alternates: { canonical: "/en/tools" },
});

export default function EnglishToolsPage() {
  return <ToolsOverview locale="en" />;
}
