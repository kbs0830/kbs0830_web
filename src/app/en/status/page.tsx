import type { Metadata } from "next";
import StatusView from "@/features/ops/components/StatusView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 /en/status（2026-12-02）：畫面跟中文版共用 StatusView，事故報告英文在 features/ops/lib/incidents-en.ts。
export const metadata: Metadata = withShare(
  {
    title: `Status — ${OWNER_NAME}`,
    description: "A website run on a home desktop: 90-day availability, every deployment (including automatic rollbacks), the watchdog's automatic restarts, and the incident reports of what has gone wrong.",
    alternates: { canonical: "/en/status" },
  },
  { ownImage: true },
);

export default function EnglishStatusPage() {
  return <StatusView locale="en" />;
}
