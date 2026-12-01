import type { Metadata } from "next";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import SquawkDecoder from "@/components/tools/SquawkDecoder";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02）：工具元件跟中文版共用，傳 locale="en"；資料與出處在 lib/tools/squawk.ts
export const metadata: Metadata = withShare({
  title: `What Is a Squawk Code? 7500 Hijack, 7600 Radio Failure, 7700 Emergency, 1200 VFR Explained — ${OWNER_NAME}`,
  description: "Enter the 4-digit squawk (transponder) code from an aircraft tracker and see what 7500, 7600, 7700, 1200 and 7000 mean and where they apply. It also explains why 8 and 9 can never appear (the codes are octal).",
  alternates: { canonical: "/en/tools/squawk" },
});

export default function EnglishSquawkPage() {
  return (
    <PageShell locale="en" narrow backHref={toolPath("en", "/tools")} backLabel={toolUiEn.backToTools} eyebrow="Tools · Squawk" title={<>Squawk Code Decoder</>} intro="What is that 4-digit number on a flight tracker? 7700 means an emergency. What about the others?">
      <ToolJsonLd href="/tools/squawk" locale="en" />
      <Suspense fallback={<div className="min-h-[742px] sm:min-h-[653px]" />}>
        <SquawkDecoder locale="en" />
      </Suspense>
      <ToolNote locale="en">
        <p>
          A squawk code is the 4-digit number an aircraft&rsquo;s transponder reports to secondary radar, which lets controllers tell aircraft apart on the screen. Each digit is 0–7 (octal), so there are 4,096 codes. Most of the time a controller assigns one for that flight only and it means nothing by itself; only a few codes have a fixed meaning.
        </p>
        <p>
          This page only lists codes I could source and that agree across sources: 7500, 7600 and 7700 are ICAO standards used worldwide; 1200 (visual flight in the US and Canada) and 7400 (a drone that has lost its control link, US) are American usage; 7000 is the usual visual-flight code in most European countries, but I could not find the original regulation, so it is marked &ldquo;common&rdquo;. Military and nationally defined codes are assigned by each country and have almost nothing in common, so anything I have not verified is left out. For the actual rules in a country, see its aeronautical information publication (AIP).
        </p>
      </ToolNote>
    </PageShell>
  );
}
