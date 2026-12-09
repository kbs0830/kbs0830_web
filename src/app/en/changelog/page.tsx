import type { Metadata } from "next";
import ChangelogView from "@/features/ops/components/ChangelogView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 /en/changelog（2026-12-02）：畫面跟中文版共用 ChangelogView；項目內容是 git 的 commit 訊息（中文，標 lang="zh-Hant"）。
export const metadata: Metadata = withShare(
  {
    title: `Changelog — ${OWNER_NAME}`,
    description: "Every feature added to this site, generated automatically from the git history and updated on each deployment. The entries are commit messages, written in Chinese.",
    alternates: { canonical: "/en/changelog" },
  },
  { ownImage: true },
);

export default function EnglishChangelogPage() {
  return <ChangelogView locale="en" />;
}
