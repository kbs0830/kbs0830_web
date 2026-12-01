import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";
import ResumeView from "@/components/content/ResumeView";

// 內容在 components/content/ResumeView.tsx（2026-12-01 雙語版：中文、英文 /en/resume 共用）。
// public/resume.pdf 是部署時對這頁重印的快照（deploy.ps1 的 Update-ResumePdf）
export const metadata: Metadata = withShare({
  title: `履歷 · Resume — ${OWNER_NAME}`,
  description: "PINGWEI LI 履歷：教育背景、技能、作品集、證照。",
  alternates: { canonical: "/resume", types: { "text/markdown": "/resume.md" } },
});

export default function ResumePage() {
  return <ResumeView />;
}
