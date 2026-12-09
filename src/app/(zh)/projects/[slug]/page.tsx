import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import { notFound } from "next/navigation";
import { projects } from "@/features/projects/lib/projects";
import ProjectDetailView from "@/features/projects/components/ProjectDetailView";

type ProjectPageProps = { params: Promise<{ slug: string }> };

// 整頁一定要是靜態（Next 16.4，TODO C13）：清單外的網址會等整頁產生完才回應，notFound() 才會是真的 404（不加的話先串流外殼、狀態碼變 200）；
// 以後有人在這頁加了即時資料，build 會直接失敗
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((p) => p.slug === slug);
  if (!project) return {};

  // 分享圖是同資料夾的 opengraph-image.tsx（每個作品一張）
  return withShare(
    {
      title: `${project.titleZh} · ${project.title} — PINGWEI LI`,
      description: project.descriptionZh,
      alternates: { canonical: `/projects/${project.slug}`, types: { "text/markdown": `/projects/${project.slug}.md` } },
    },
    { ownImage: true },
  );
}

export default async function ProjectDetailPage({ params }: ProjectPageProps) {
  const { slug } = await params;
  const project = projects.find((p) => p.slug === slug);
  if (!project) notFound();
  // 內容在 features/projects/components/ProjectDetailView.tsx（2026-12-01 雙語版：中文、英文 /en/projects/<slug> 共用）
  return <ProjectDetailView project={project} />;
}
