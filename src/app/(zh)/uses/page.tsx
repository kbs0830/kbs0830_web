import type { Metadata } from "next";
import UsesView from "@/features/uses/components/UsesView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 畫面在 features/uses/components/UsesView.tsx（跟英文 /en/uses 共用，2026-12-01）
export const metadata: Metadata = withShare({
  title: `開発環境 · 我用的工具（RTX 3070、Claude Code） — ${OWNER_NAME}`,
  description: "PINGWEI LI 的開発環境與工具清單：桌機（i7-12700＋RTX 3070，也是這個網站的主機）、筆電、Claude Code、自架網站用到的軟體。",
  alternates: { canonical: "/uses", types: { "text/markdown": "/uses.md" } },
}, { ownImage: true });

export default function UsesPage() {
  return <UsesView />;
}
