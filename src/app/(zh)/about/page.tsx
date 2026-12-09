import type { Metadata } from "next";
import AboutView from "@/features/about/components/AboutView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 畫面在 features/about/components/AboutView.tsx（跟英文 /en/about 共用，2026-12-07）
export const metadata: Metadata = withShare({
  title: `自己紹介：歷程、技能、開発活動、足跡 — ${OWNER_NAME}`,
  description: "PINGWEI LI 的完整自我介紹：在高雄念書、常往返福岡，做 AI × Web。學習歷程時間軸、技能、GitHub 開発活動、到訪過的國家與城市。",
  alternates: { canonical: "/about" },
});

export default function AboutPage() {
  return <AboutView />;
}
