import type { Metadata } from "next";
import ProjectsView from "@/components/content/ProjectsView";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 畫面在 components/content/ProjectsView.tsx（跟英文 /en/projects 共用，2026-12-07）
export const metadata: Metadata = withShare({
  title: `製作物：個人專案與課程專題（AI、Web、Raspberry Pi 雷達） — ${OWNER_NAME}`,
  description: "PINGWEI LI 的全部作品：自架 FR24 雷達站、個人網站、瀏覽器端食物辨識、自走車與台灣選舉地圖，以及課堂上的資料分析、回測專題。可以用技術標籤篩選。",
  alternates: { canonical: "/projects" },
});

export default function ProjectsPage() {
  return <ProjectsView />;
}
