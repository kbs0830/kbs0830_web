import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import { notFound } from "next/navigation";
import { projects } from "@/features/projects/lib/projects";
import ProjectDetailView from "@/features/projects/components/ProjectDetailView";

// 英文作品頁 /en/projects/<slug>（2026-12-01 雙語版，待辦 A4）：內容跟中文版共用 features/projects/components/ProjectDetailView.tsx，
// 英文文字在 features/projects/lib/en/projects.ts。hreflang（⇄ /projects/<slug>）由 withShare 依 canonical 自動產生。
type ProjectPageProps = { params: Promise<{ slug: string }> };

// 跟中文版一樣整頁靜態：清單外的網址才會是真的 404（Cache Components 規則）
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((p) => p.slug === slug);
  if (!project) return {};

  // 分享圖是同資料夾的 opengraph-image.tsx（英文字）
  return withShare(
    {
      title: `${project.title} — PINGWEI LI`,
      description: project.description,
      alternates: { canonical: `/en/projects/${project.slug}`, types: { "text/markdown": `/en/projects/${project.slug}.md` } },
    },
    { ownImage: true },
  );
}

export default async function EnglishProjectPage({ params }: ProjectPageProps) {
  const { slug } = await params;
  const project = projects.find((p) => p.slug === slug);
  if (!project) notFound();
  return <ProjectDetailView project={project} locale="en" />;
}
