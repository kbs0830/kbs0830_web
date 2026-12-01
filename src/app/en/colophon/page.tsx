import type { Metadata } from "next";
import ColophonView from "@/components/content/ColophonView";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版「本站構造」/en/colophon（2026-12-01 雙語版第三階段）：畫面跟中文版共用 components/content/ColophonView.tsx，
// 英文字在 lib/content/en/colophon.ts。hreflang（⇄ /colophon）由 withShare 依 canonical 自動產生。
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
