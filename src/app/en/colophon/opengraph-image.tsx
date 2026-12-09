import { pageCardImage } from "@/shared/site/og-card";

// 英文版這頁的分享圖（版面在 shared/site/og-card.tsx），字全部英文。即時數字不放（圖是 build 時產生的）
export const alt = "PINGWEI LI · Colophon";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const card = { eyebrow: "Colophon", title: "How this site runs", description: "A site self-hosted on a home desktop, end to end." };
  return pageCardImage({ ...card, eyebrowEn: card.eyebrow, titleEn: card.title, descriptionEn: card.description });
}
