import type { Metadata } from "next";
import AboutView from "@/features/about/components/AboutView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 /en/about（2026-12-07）：畫面跟中文版共用 features/about/components/AboutView.tsx，傳 locale="en"。
export const metadata: Metadata = withShare({
  title: `About: timeline, skills, activity and footprint — ${OWNER_NAME}`,
  description: "About PINGWEI LI: studying in Kaohsiung, often in Fukuoka, building at the line between AI and the web. Timeline, skills, GitHub activity and the countries and cities visited.",
  alternates: { canonical: "/en/about" },
});

export default function EnglishAboutPage() {
  return <AboutView locale="en" />;
}
