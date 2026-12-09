import { pageCardImage } from "@/shared/site/og-card";

// 英文版分享圖（2026-12-02）：字全英文；即時航班不放進圖裡（圖會停在 build 那一刻）
export const alt = "PINGWEI LI · KHH Flights";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const card = { eyebrow: "KHH Flights", title: "Kaohsiung Airport", description: "Departures, arrivals and delays in the next hour." };
  return pageCardImage({ ...card, eyebrowEn: card.eyebrow, titleEn: card.title, descriptionEn: card.description });
}
