import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";
import ResumeView from "@/components/content/ResumeView";

// 英文履歷 /en/resume（2026-12-01 雙語版，待辦 A4）：內容跟中文版共用 components/content/ResumeView.tsx
export const metadata: Metadata = withShare({
  title: `Résumé — ${OWNER_NAME}`,
  description: "PINGWEI LI's résumé: education, skills, selected projects and certifications.",
  alternates: { canonical: "/en/resume", types: { "text/markdown": "/en/resume.md" } },
});

export default function EnglishResumePage() {
  return <ResumeView locale="en" />;
}
