import { pageCardImage } from "@/shared/site/og-card";

// 英文版這頁的分享圖（版面在 shared/site/og-card.tsx），字全部英文
export const alt = "PINGWEI LI · Uses";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const card = { eyebrow: "Uses", title: "What I use", description: "Hardware, software and tools I use every day." };
  return pageCardImage({ ...card, eyebrowEn: card.eyebrow, titleEn: card.title, descriptionEn: card.description });
}
