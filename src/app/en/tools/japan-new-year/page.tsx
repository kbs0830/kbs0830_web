import type { Metadata } from "next";
import PageShell from "@/shared/layout/PageShell";
import JapanNewYearBody from "@/features/japan-new-year/components/JapanNewYearBody";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版（2026-12-02）：內容與中文版共用 features/japan-new-year/lib/japan-new-year.ts
export const metadata: Metadata = withShare({
  title: `Japan New Year Holidays 2026–27: Shops, Trains, Banks, Hatsumode (29 Dec–3 Jan) — ${OWNER_NAME}`,
  description: "What is open in Japan from 29 Dec to 3 Jan: government offices, banks, post offices, trains, stores and shrine visits. A one-line summary and a day-by-type timeline, law and official notices with sources, and clear flags for what is not announced yet.",
  alternates: { canonical: "/en/tools/japan-new-year" },
});

export default function EnglishJapanNewYearPage() {
  return (
    <PageShell locale="en" narrow backHref={toolPath("en", "/tools")} backLabel={toolUiEn.backToTools} eyebrow="Tools · Japan New Year" title={<>Japan New Year Holidays</>} intro="Is anything open in Japan between 29 Dec and 3 Jan? How do trains run, and when do banks and post offices close? One table shows which places close on which day; tap a day for details and official sources.">
      <ToolJsonLd href="/tools/japan-new-year" locale="en" />
      <JapanNewYearBody locale="en" />
      <ToolFaq href="/tools/japan-new-year" locale="en" />
      <ToolNote locale="en">
        <p>This page only states what I read in the law text and on official pages: government and bank holidays come from the laws, and Dazaifu Tenmangu and Fukuoka City Subway come from their own notices. Items tagged &quot;last year&apos;s notice&quot; describe 2025–26 and are only a reference; items tagged &quot;check official&quot; are ones where I could not read this year&apos;s notice, and I did not fill the gap with guesses. Railways, post offices and stores usually publish in mid-December, so check the official pages again before you go.</p>
      </ToolNote>
    </PageShell>
  );
}
