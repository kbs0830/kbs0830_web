import { pageCardImage } from "@/shared/site/og-card";
import { hotelStats } from "@/features/travel/lib/hotels";

// 英文版分享圖（2026-12-02）：字全英文；版面在 shared/site/og-card.tsx
export const alt = "PINGWEI LI · Hotel Log";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const s = hotelStats();
  const card = { eyebrow: "Hotel Log", title: "Hotel Log", description: "Hotels, cities and hotel groups I have stayed with." };
  return pageCardImage({
    ...card,
    eyebrowEn: card.eyebrow,
    titleEn: card.title,
    descriptionEn: card.description,
    stats: [
      [String(s.hotels), "Hotels", "Hotels"],
      [String(s.cities), "Cities", "Cities"],
      [String(s.countries), "Countries", "Countries"],
    ],
  });
}
