import type { Metadata } from "next";
import StatusView from "@/features/ops/components/StatusView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 維運狀態頁（TODO A4，2026-11-21）：這個網站跑在自家桌機上，可用率、部署、自動重啟、出過的事故都公開。
// 資料見 features/ops/lib/status.ts（只公開彙總，不放 log 原文）、事故報告在 features/ops/lib/incidents.ts。
// 每次請求現讀，所以跟 /stats 一樣沒有 Markdown 版。
// 畫面在 features/ops/components/StatusView.tsx（跟英文 /en/status 共用，2026-12-02）。

export const metadata: Metadata = withShare(
  {
    title: `維運狀態 · Status — ${OWNER_NAME}`,
    description: "自家桌機架的網站：90 天可用率、每次部署（含自動退回）、watchdog 自動重啟紀錄，跟出過的事故報告。",
    alternates: { canonical: "/status" },
  },
  { ownImage: true },
);

export default function StatusPage() {
  return <StatusView />;
}
