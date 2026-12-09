import { pageCardImage } from "@/shared/site/og-card";
import { flightStats } from "@/features/travel/lib/flights";
import { nf } from "@/shared/format";

// 英文版分享圖（2026-12-02）：字全英文；版面在 shared/site/og-card.tsx
export const alt = "PINGWEI LI · Flight Log";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const s = flightStats();
  const card = { eyebrow: "Flight Log", title: "Flight Log", description: "Routes, airports and airlines I have flown." };
  return pageCardImage({
    ...card,
    eyebrowEn: card.eyebrow,
    titleEn: card.title,
    descriptionEn: card.description,
    stats: [
      [nf.format(s.flights), "Flights", "Flights"],
      [nf.format(s.airports), "Airports", "Airports"],
      [nf.format(s.airlines.length), "Airlines", "Airlines"],
      [`${nf.format(s.km)} km`, `${s.earthLaps.toFixed(1)}× around Earth`, `${s.earthLaps.toFixed(1)}× around Earth`],
    ],
  });
}
