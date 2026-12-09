import { projects } from "@/features/projects/lib/projects";
import { ogCardImage } from "@/shared/site/og-card";
import { tagLabel } from "@/features/projects/lib/tag-en";

// 英文作品頁的分享圖（2026-12-01 雙語版）：版面跟中文版一樣（shared/site/og-card.tsx），字全部換英文
export const alt = "PINGWEI LI · Work"; // metadata 檔的 alt 要寫死的字串（Next 靜態分析）
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = projects.find((p) => p.slug === slug);
  const eyebrow = `Work · ${project?.isPersonal ? "Personal project" : "Course project"}`;
  return ogCardImage({
    eyebrow,
    eyebrowEn: eyebrow,
    title: project?.title ?? "Work",
    titleEn: project?.title ?? "Work",
    description: project?.highlight,
    descriptionEn: project?.highlight,
    tags: (project?.tags ?? []).slice(0, 4).map((t) => tagLabel(t, true)),
  });
}
