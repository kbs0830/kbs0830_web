import { pageCardImage } from "@/shared/site/og-card";

// 這頁的分享圖（版面在 shared/site/og-card.tsx）。即時航班不放進圖裡（圖會停在 build 那一刻）
export const alt = "PINGWEI LI · 高雄小港機場航班動態";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return pageCardImage({
    eyebrow: "小港機場航班動態 · KHH Flights",
    eyebrowEn: "KHH Flights",
    title: "高雄小港機場",
    titleEn: "Kaohsiung Airport",
    description: "接下來一小時的出發、抵達、延誤，每 3 分鐘更新。",
    descriptionEn: "Departures, arrivals and delays in the next hour.",
  });
}
