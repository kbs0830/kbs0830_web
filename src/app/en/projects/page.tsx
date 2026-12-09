import type { Metadata } from "next";
import ProjectsView from "@/features/projects/components/ProjectsView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 /en/projects（2026-12-07）：畫面跟中文版共用 features/projects/components/ProjectsView.tsx，傳 locale="en"。hreflang 由 withShare 依 canonical 自動產生。
export const metadata: Metadata = withShare({
  title: `Projects: personal builds and coursework (AI, web, Raspberry Pi radar) — ${OWNER_NAME}`,
  description: "Everything PINGWEI LI has built: a self-hosted FR24 radar station, this website, in-browser food detection, an obstacle-avoiding robot, a Taiwan election map, plus coursework in data analysis and backtesting. Filter by technology.",
  alternates: { canonical: "/en/projects" },
});

export default function EnglishProjectsPage() {
  return <ProjectsView locale="en" />;
}
