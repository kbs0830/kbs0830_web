import { pageCardImage } from "@/shared/site/og-card";

// 英文版分享圖（2026-12-02）：字全英文
export const alt = "PINGWEI LI · Analytics";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const card = { eyebrow: "Analytics", title: "Site Analytics", description: "Traffic of this self-hosted site, including AI crawlers." };
  return pageCardImage({ ...card, eyebrowEn: card.eyebrow, titleEn: card.title, descriptionEn: card.description });
}
