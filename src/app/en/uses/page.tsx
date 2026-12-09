import type { Metadata } from "next";
import UsesView from "@/features/uses/components/UsesView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 /en/uses（2026-12-01 雙語版第三階段）：畫面跟中文版共用 features/uses/components/UsesView.tsx，傳 locale="en"。
// hreflang（⇄ /uses）由 withShare 依 canonical 自動產生。
export const metadata: Metadata = withShare({
  title: `Uses · Hardware, software and tools — ${OWNER_NAME}`,
  description: "What PINGWEI LI uses: a desktop (i7-12700 + RTX 3070) that also hosts this site, an ARM64 laptop, Claude Code and the software behind a self-hosted site.",
  alternates: { canonical: "/en/uses", types: { "text/markdown": "/en/uses.md" } },
}, { ownImage: true });

export default function EnglishUsesPage() {
  return <UsesView locale="en" />;
}
