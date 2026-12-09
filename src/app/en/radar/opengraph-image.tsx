import { pageCardImage } from "@/shared/site/og-card";

// 英文版分享圖（2026-12-02）：字全英文，沒有任何位置資訊
export const alt = "PINGWEI LI · My Radar";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const card = { eyebrow: "My Radar", title: "My ADS-B Radar", description: "A self-built receiver showing how many aircraft are in range right now." };
  return pageCardImage({ ...card, eyebrowEn: card.eyebrow, titleEn: card.title, descriptionEn: card.description });
}
