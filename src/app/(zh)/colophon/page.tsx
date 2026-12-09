import type { Metadata } from "next";
import ColophonView from "@/features/ops/components/ColophonView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 本站構造（TODO A8，2026-11-21）：架構圖＋每個環節的說明卡，數字是現在的值。
// 內容在 features/ops/components/ColophonView.tsx（跟英文 /en/colophon 共用，2026-12-01）。
export const metadata: Metadata = withShare(
  {
    title: `本站構造 · Colophon — ${OWNER_NAME}`,
    description: "這個網站怎麼跑在家裡的桌機上：Cloudflare、Tunnel、自訂 server、雙槽部署、watchdog、備份，每個環節的即時數字。",
    alternates: { canonical: "/colophon" },
  },
  { ownImage: true },
);

export default function ColophonPage() {
  return <ColophonView />;
}
