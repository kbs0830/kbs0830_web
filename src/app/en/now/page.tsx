import type { Metadata } from "next";
import NowView from "@/features/now/components/NowView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 /en/now（2026-12-01 雙語版第三階段）：畫面跟中文版共用 features/now/components/NowView.tsx，傳 locale="en"。
// hreflang（⇄ /now）由 withShare 依 canonical 自動產生。
export const metadata: Metadata = withShare({
  title: `Now · What I'm doing and learning — ${OWNER_NAME}`,
  description: "What PINGWEI LI is up to lately: tidying this personal site, learning WebGPU and React Three Fiber, trying on-device AI inference, plus the latest posts.",
  alternates: { canonical: "/en/now", types: { "text/markdown": "/en/now.md" } },
}, { ownImage: true });

export default function EnglishNowPage() {
  return <NowView locale="en" />;
}
