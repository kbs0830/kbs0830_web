import { pageCardImage } from "@/shared/site/og-card";
import { readChangelog } from "@/features/ops/lib/changelog";

// 英文版分享圖（2026-12-02）：字全英文；版面在 shared/site/og-card.tsx
export const alt = "PINGWEI LI · Changelog";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const entries = readChangelog();
  const card = { eyebrow: "Changelog", title: "Changelog", description: "Every feature added to this site, generated from git." };
  return pageCardImage({
    ...card,
    eyebrowEn: card.eyebrow,
    titleEn: card.title,
    descriptionEn: card.description,
    stats: entries.length
      ? [
          [String(entries.length), "Features", "Features"],
          [entries[0].date, "Latest", "Latest"],
        ]
      : [],
  });
}
