import type { Metadata } from "next";
import PageShell from "@/shared/layout/PageShell";
import SnowFestivalBody from "@/features/sapporo-snow-festival/components/SnowFestivalBody";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版（2026-12-02）：內容與中文版共用 features/sapporo-snow-festival/lib/sapporo-snow-festival.ts
export const metadata: Metadata = withShare({
  title: `2027 Sapporo Snow Festival Dates & Lunar New Year: What to Wear in Hokkaido in February — ${OWNER_NAME}`,
  description: "The 2027 Sapporo Snow Festival runs Feb 4 to Feb 11 (official site) and overlaps all 7 days of Taiwan's Lunar New Year holiday (Feb 4 to Feb 10), while Japan has a normal week. Sapporo December to February weather, what to wear, sunrise and sunset, and how to get there from Taiwan. Checked December 2, 2026.",
  alternates: { canonical: "/en/tools/sapporo-snow-festival" },
});

export default function EnglishSnowFestivalPage() {
  return (
    <PageShell locale="en" narrow backHref={toolPath("en", "/tools")} backLabel={toolUiEn.backToTools} eyebrow="Tools · Sapporo Snow Festival 2027" title={<>Sapporo Snow Festival 2027 × Lunar New Year</>} intro="The festival runs Feb 4 to Feb 11 and Taiwan's Lunar New Year holiday Feb 4 to Feb 10, so they overlap completely. Dates, what to wear in Hokkaido from December to February, and how to get there from Taiwan, in one phone-sized column.">
      <ToolJsonLd href="/tools/sapporo-snow-festival" locale="en" />
      <SnowFestivalBody locale="en" />
      <ToolFaq href="/tools/sapporo-snow-festival" locale="en" />
      <ToolNote locale="en">
        <p>Festival dates only cover what the official Sapporo Snow Festival site shows. Its venue pages still carry 2026 details and say 2027 content is updated from mid-December, so sculptures, events and hours are not listed here. Lunar New Year dates follow the Taiwan DGPA 2027 calendar (cross-checked against media reports) and Japan&apos;s national holidays follow the Cabinet Office. Weather figures are JMA normals, not a forecast. If dates change, the official site wins.</p>
      </ToolNote>
    </PageShell>
  );
}
