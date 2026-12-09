import type { Metadata } from "next";
import StatsView from "@/features/stats/components/StatsView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 /en/stats（2026-12-02）：畫面跟中文版共用 StatsView。只有彙總數字，不記 IP、完整 UA、完整網址、cookie。
export const metadata: Metadata = withShare({
  title: `Visitor analytics — ${OWNER_NAME}`,
  description: "The visitors of this self-hosted site: how many each day, which pages they read, where they come from and on what devices, plus Cloudflare and AI crawler numbers.",
  alternates: { canonical: "/en/stats" },
}, { ownImage: true });

export default function EnglishStatsPage() {
  return <StatsView locale="en" />;
}
