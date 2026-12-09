import { pageCardImage } from "@/shared/site/og-card";
import { travelStats } from "@/features/travel/lib/travel";
import { nf } from "@/shared/format";

// 英文版分享圖（2026-12-02）：字全英文；版面在 shared/site/og-card.tsx
export const alt = "PINGWEI LI · Travel globe";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const s = travelStats();
  const card = { eyebrow: "Travel", title: "Travel globe", description: "Flights and stays on one globe." };
  return pageCardImage({
    ...card,
    eyebrowEn: card.eyebrow,
    titleEn: card.title,
    descriptionEn: card.description,
    stats: [
      [nf.format(s.flights), "Flights", "Flights"],
      [nf.format(s.hotels), "Hotels", "Hotels"],
      [String(s.places), "Places", "Places"],
      [String(s.countries), "Countries", "Countries"],
    ],
  });
}
