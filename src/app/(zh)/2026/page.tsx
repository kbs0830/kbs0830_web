import type { Metadata } from "next";
import YearView from "@/features/stats/components/YearView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 「kbs0830.com 的 2026」年度回顧（TODO B18，2026-11-28）：網站從第一個 commit 到現在，全部用網站自己記下來的數字。
// 畫面在 features/stats/components/YearView.tsx（跟英文 /en/2026 共用，2026-12-02）：讀即時資料的規則（Shell＋Suspense＋connection()）都在那裡。
export const metadata: Metadata = withShare(
  {
    title: `kbs0830.com 的 2026：年度回顧 — ${OWNER_NAME}`,
    description: "這個跑在家裡桌機上的網站，從第一個 commit 到現在：commit、部署、可用率、出過的事故、訪客與自家雷達的數字。",
    alternates: { canonical: "/2026" },
  },
  { ownImage: false },
);

export default function YearPage() {
  return <YearView />;
}
