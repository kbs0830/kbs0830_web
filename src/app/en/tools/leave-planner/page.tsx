import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import LeavePlanner from "@/features/leave-planner/components/LeavePlanner";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { TW_SOURCE_DATASET, TW_SOURCE_DGPA, TW_VERIFIED } from "@/features/leave-planner/lib/tw-calendar";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版（2026-12-10）：工具元件跟中文版共用，傳 locale="en"；資料與算法在 features/leave-planner/lib/
export const metadata: Metadata = withShare({
  title: `Taiwan 2027 Leave Planner: How Many Days Off for How Many Leave Days? Taiwan Holidays vs Japan Crowds — ${OWNER_NAME}`,
  description: "How long a break can 1 to 5 leave days buy in Taiwan? Using the official 2027 government office calendar (Lunar New Year, 228, Tomb Sweeping, Dragon Boat, Mid-Autumn, National Day, New Year), this finds the best stretches and marks whether Japan is in Golden Week, Obon, the New Year break or another holiday rush, with a Go, So-so or Avoid rating. Includes the rest of 2026; tap any date on the calendar for details.",
  alternates: { canonical: "/en/tools/leave-planner" },
});

export default function EnglishLeavePlannerPage() {
  return (
    <PageShell locale="en" narrow backHref={toolPath("en", "/tools")} backLabel={toolUiEn.backToTools} eyebrow="Tools · Leave Planner" title={<>Leave Planner: Taiwan Holidays &times; Japan Crowds</>} intro="How many days off can your leave buy? Pick a year and how many leave days you can take to see the longest stretches around Taiwan's public holidays, and whether Japan is on a long weekend then (higher fares and hotels, bigger crowds).">
      <ToolJsonLd href="/tools/leave-planner" locale="en" />
      <LeavePlanner locale="en" />
      <ToolFaq href="/tools/leave-planner" locale="en" />
      <ToolNote locale="en">
        <p>
          Taiwan&rsquo;s days off come from the government office calendar published by the Directorate-General of Personnel Administration (DGPA):{" "}
          <a href={TW_SOURCE_DGPA.url} className="text-(--accent) underline underline-offset-4" rel="noopener noreferrer">
            2027 (published 21 May 2026)
          </a>{" "}
          and 2026 (published 13 June 2025). The dates match the{" "}
          <a href={TW_SOURCE_DATASET.url} className="text-(--accent) underline underline-offset-4" rel="noopener noreferrer">
            open-data calendar dataset
          </a>{" "}
          day by day (checked {TW_VERIFIED}; the 2027 xlsx attached to the notice was also compared, with 121 days off in both). Neither 2026 nor 2027 has make-up workdays. The 2028 calendar is due by 30 June 2027, so this page only covers up to 31 December 2027. This is the calendar for government agencies; private employers follow the Labor Standards Act and may differ on make-up days and annual leave.
        </p>
        <p>
          Method: consecutive days off (weekends, public holidays, make-up days off) form blocks, and the workdays between neighbouring blocks are the leave days you would take. For each limit of N leave days the longest stretches are listed, one per holiday period. Only stretches that include at least one weekday public holiday are shown (otherwise &ldquo;5 leave days for 9 days off&rdquo; would appear everywhere). On the Japanese side the days off follow the holiday law plus Golden Week (Apr 29 to May 5), Obon (Aug 13-16) and the New Year break (Dec 29 to Jan 3, when government offices close), checked against the Cabinet Office&rsquo;s published dates. The rating counts Japanese crowds only; fares and hotels are already higher during Taiwan&rsquo;s own long weekends, and cherry blossoms, autumn leaves, school holidays and events are not counted.
        </p>
      </ToolNote>
    </PageShell>
  );
}
