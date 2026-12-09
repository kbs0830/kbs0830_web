import { pageCardImage } from "@/shared/site/og-card";
import { incidents } from "@/features/ops/lib/incidents";

// 英文版分享圖（2026-12-02）：字全英文
export const alt = "PINGWEI LI · Status";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const card = { eyebrow: "Status", title: "Site Status", description: "Uptime, deploys, auto-recovery and incident reports of a self-hosted site." };
  return pageCardImage({
    ...card,
    eyebrowEn: card.eyebrow,
    titleEn: card.title,
    descriptionEn: card.description,
    stats: [[String(incidents.length), "Incident reports", "Incident reports"]],
  });
}
