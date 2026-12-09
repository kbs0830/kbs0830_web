import type { Metadata } from "next";
import ChangelogView from "@/features/ops/components/ChangelogView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 網站更新紀錄（TODO B1，2026-11-21）：build 時從 git 的 feat commit 產生，說明見 features/ops/lib/changelog.ts。
// 頁尾「最後更新」連過來。靜態頁：每次部署重新 build 就會更新。畫面在 features/ops/components/ChangelogView.tsx（跟英文 /en/changelog 共用，2026-12-02）。
export const metadata: Metadata = withShare(
  {
    title: `更新紀錄 · Changelog — ${OWNER_NAME}`,
    description: "這個網站加過哪些功能：從 git 紀錄自動產生，每次部署更新。",
    alternates: { canonical: "/changelog", types: { "text/markdown": "/changelog.md" } },
  },
  { ownImage: true },
);

export default function ChangelogPage() {
  return <ChangelogView />;
}
