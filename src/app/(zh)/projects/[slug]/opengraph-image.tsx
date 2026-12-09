import { projects } from "@/features/projects/lib/projects";
import { ogCardImage } from "@/shared/site/og-card";

// 每個作品自己的分享圖（TODO「每個作品專屬分享圖」，2026-11-09）：作品名＋一句話成果＋技術 tag。版面在 shared/site/og-card.tsx
export const alt = "PINGWEI LI · 製作物"; // metadata 檔的 alt 要寫死的字串（Next 靜態分析）
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = projects.find((p) => p.slug === slug);
  return ogCardImage({
    eyebrow: `製作物 · ${project?.isPersonal ? "個人專案" : "課程專題"}`,
    eyebrowEn: "Portfolio",
    title: project?.titleZh ?? "製作物",
    titleEn: project?.title ?? "Portfolio",
    description: project?.highlightZh,
    descriptionEn: project?.highlight,
    tags: (project?.tags ?? []).slice(0, 4),
  });
}
