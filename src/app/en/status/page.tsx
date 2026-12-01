import type { Metadata } from "next";
import StatusView from "@/components/content/StatusView";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版 /en/status（2026-12-02）：畫面跟中文版共用 StatusView，事故報告英文在 lib/ops/incidents-en.ts。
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
