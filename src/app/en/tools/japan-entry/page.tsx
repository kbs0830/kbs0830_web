import type { Metadata } from "next";
import PageShell from "@/shared/layout/PageShell";
import JapanEntryBody from "@/features/travel-guides/components/JapanEntryBody";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版（2026-12-02）：內容與中文版共用 features/travel-guides/lib/japan-travel-guides.ts
export const metadata: Metadata = withShare({
  title: `Japan Entry Guide: Visit Japan Web Checklist, Duty-Free Allowance — ${OWNER_NAME}`,
  description: "A checklist before entering Japan: Visit Japan Web registration, customs declaration, duty-free allowances for alcohol, tobacco, perfume and cash, and items you cannot bring. Every item links to an official source and the page shows its update date.",
  alternates: { canonical: "/en/tools/japan-entry" },
});

export default function EnglishJapanEntryPage() {
  return (
    <PageShell locale="en" narrow backHref={toolPath("en", "/tools")} backLabel={toolUiEn.backToTools} eyebrow="Tools · Japan Entry Guide" title={<>Japan Entry Guide</>} intro="What to register before you fly, how much you can bring without declaring, and what you cannot bring. Every item links to an official Japanese source; tick items off and your progress stays on your phone.">
      <ToolJsonLd href="/tools/japan-entry" locale="en" />
      <JapanEntryBody locale="en" />
      <ToolFaq href="/tools/japan-entry" locale="en" />
      <ToolNote locale="en">
        <p>This page only collects what I read on official Japanese pages (Digital Agency, Japan Customs). What I could not read, such as the field-by-field screens, QR steps, and the current status of visas and the JESTA electronic travel authorization, is left out: follow the latest notices from the Immigration Services Agency and the Ministry of Foreign Affairs. Rules change, so check the official pages again before you fly.</p>
      </ToolNote>
    </PageShell>
  );
}
