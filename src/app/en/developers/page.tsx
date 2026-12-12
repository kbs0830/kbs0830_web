import type { Metadata } from "next";
import DevelopersView from "@/features/developers/components/DevelopersView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 /en/developers（2026-12-01 雙語版第三階段）：畫面跟中文版共用 features/developers/components/DevelopersView.tsx，傳 locale="en"。
// hreflang（⇄ /developers）由 withShare 依 canonical 自動產生。
export const metadata: Metadata = withShare({
  title: `Developers · API & MCP — ${OWNER_NAME}`,
  description: "This site's public read-only JSON API (OpenAPI 3.1) and MCP server: projects, posts, current status, flight log and receiver statistics, plus travel tools such as Japan weather, JR Pass, yen rates and power bank rules, ready for AI assistants to query.",
  alternates: { canonical: "/en/developers", types: { "text/markdown": "/en/developers.md" } },
}, { ownImage: true });

export default function EnglishDevelopersPage() {
  return <DevelopersView locale="en" />;
}
