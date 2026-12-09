import { pageCardImage } from "@/shared/site/og-card";

// 英文版這頁的分享圖（版面在 shared/site/og-card.tsx），字全部英文
export const alt = "PINGWEI LI · Now";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const card = { eyebrow: "Now", title: "What I'm doing now", description: "What I'm working on and learning at the moment." };
  return pageCardImage({ ...card, eyebrowEn: card.eyebrow, titleEn: card.title, descriptionEn: card.description });
}
