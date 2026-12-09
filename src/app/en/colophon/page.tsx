import type { Metadata } from "next";
import ColophonView from "@/features/ops/components/ColophonView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版「本站構造」/en/colophon（2026-12-01 雙語版第三階段）：畫面跟中文版共用 features/ops/components/ColophonView.tsx，
// 英文字在 features/ops/lib/colophon-en.ts。hreflang（⇄ /colophon）由 withShare 依 canonical 自動產生。
export const metadata: Metadata = withShare(
  {
    title: `How this site runs · Colophon — ${OWNER_NAME}`,
    description: "A personal site self-hosted on a home desktop: Cloudflare, Tunnel, a custom server, two-slot deploys, a watchdog and backups, with live numbers.",
    alternates: { canonical: "/en/colophon" },
  },
  { ownImage: true },
);

export default function EnglishColophonPage() {
  return <ColophonView locale="en" />;
}
