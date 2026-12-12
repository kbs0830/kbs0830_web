import type { Metadata } from "next";
import NowView from "@/features/now/components/NowView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 畫面在 features/now/components/NowView.tsx（跟英文 /en/now 共用，2026-12-01）
export const metadata: Metadata = withShare({
  title: `近況 · 現在在做什麼、在學什麼 — ${OWNER_NAME}`,
  description: "PINGWEI LI 最近在做的事：整理這個個人網站、學 WebGPU 與 React Three Fiber、研究在自己電腦上跑的 AI 推論，也列出最近寫的幾篇文章。想到就更新，不定期。",
  alternates: { canonical: "/now", types: { "text/markdown": "/now.md" } },
}, { ownImage: true });

export default function NowPage() {
  return <NowView />;
}
