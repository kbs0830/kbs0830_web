import type { Metadata } from "next";
import NowView from "@/features/now/components/NowView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 畫面在 features/now/components/NowView.tsx（跟英文 /en/now 共用，2026-12-01）
export const metadata: Metadata = withShare({
  title: `近況 · 現在在做什麼、在學什麼 — ${OWNER_NAME}`,
  description: "PINGWEI LI 的近況：在學、在忙的事，最近寫的文章，在學的技術（WebGPU、React Three Fiber、本地端 ML 推論），不定期更新。",
  alternates: { canonical: "/now", types: { "text/markdown": "/now.md" } },
}, { ownImage: true });

export default function NowPage() {
  return <NowView />;
}
