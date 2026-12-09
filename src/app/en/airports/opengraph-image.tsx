import { pageCardImage } from "@/shared/site/og-card";

// 英文版分享圖（2026-12-02）：字全英文；即時航班不放進圖裡（圖會停在 build 那一刻）
export const alt = "PINGWEI LI · Airport Boards";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const card = { eyebrow: "Airport Boards", title: "Kaohsiung ⇄ Fukuoka", description: "Live departures and arrivals at KHH and FUK, updated every 3 minutes." };
  return pageCardImage({ ...card, eyebrowEn: card.eyebrow, titleEn: card.title, descriptionEn: card.description });
}
