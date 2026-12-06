import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import MetarDecoder from "@/components/tools/MetarDecoder";
import CollapsePanel from "@/components/ui/CollapsePanel";
import MetarGuide from "@/components/tools/MetarGuide";
import MoreTools from "@/components/tools/MoreTools";
import ToolFaq from "@/components/tools/ToolFaq";
import { RelatedPostsForTool } from "@/components/content/RelatedLinks";
import SquawkPanel from "@/components/tools/panels/SquawkPanel";
import Tabs from "@/components/ui/Tabs";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { OWNER_NAME } from "@/lib/site/site";
import WidgetBoundary from "@/components/ui/WidgetBoundary";

// 英文版（2026-12-02）：解碼器、說明文件跟中文版共用，傳 locale="en"；解碼規則在 lib/tools/metar.ts
export const metadata: Metadata = withShare({
  title: `METAR Decoder & Squawk Codes: Read Airport Weather and Radar Codes in Plain English — ${OWNER_NAME}`,
  description: "Paste an airport METAR weather report and get every field in plain English: wind direction and speed, visibility, cloud base, temperature and dew point, pressure and weather phenomena, plus the VFR/MVFR/IFR/LIFR flight category. Decoded in your browser; nothing is sent out. Also decodes squawk codes: 7500 hijack, 7600 radio failure, 7700 emergency, 1200 VFR.",
  alternates: { canonical: "/en/tools/metar" },
});

export default function EnglishMetarPage() {
  return (
    <PageShell
      locale="en"
      narrow
      backHref={toolPath("en", "/tools")}
      backLabel={toolUiEn.backToTools}
      eyebrow="Tools · METAR"
      title={<>METAR & Squawk Decoder</>}
      intro="RCKH 281800Z 20004KT 9999 FEW020 23/15 Q1021… that is what an airport weather report looks like. Paste it in to see what every field means and how good the flying weather is, all at once. The 4-digit squawk code on a flight tracker is in the Squawk tab."
    >
      <ToolJsonLd href="/tools/metar" locale="en" />
      <Tabs
        syncHash
        label="Aviation basics"
        items={[
          {
            key: "metar",
            label: "METAR decoder",
            labelEn: "METAR decoder",
            panel: (
              <>
                <WidgetBoundary><MetarDecoder locale="en" /></WidgetBoundary>
                <CollapsePanel className="mt-12" title="How to read a METAR" hint="Fields, flight categories, abbreviations and FAQ">
  <MetarGuide locale="en" />
                </CollapsePanel>
                <div className="mt-16 pt-6 border-t border-(--border) text-xs text-(--muted) font-light leading-relaxed space-y-2">
        <p>
          A METAR is an airport&rsquo;s routine weather report (usually every half hour), written the same way worldwide: wind, visibility, weather, clouds, temperature and dew point, pressure.
          I run a receiver that picks up aircraft signals, so I often wonder &ldquo;which way is the wind blowing today, and which direction will the runway be used?&rdquo;. That is why I built this.
        </p>
        <p>
          Decoding happens entirely in your browser by matching rules: no network, no AI, so the result always lines up with the report, and fields it cannot read are marked as such rather than guessed.
          The flight category uses the common thresholds (visibility 1/3/5 miles, ceiling 500/1,000/3,000 ft). This is only a reading aid and <strong>must not be used for flight decisions</strong>.
        </p>
        <p>
          &ldquo;Load&rdquo; asks this site&rsquo;s server to fetch public data from the NOAA Aviation Weather Center (aviationweather.gov), at most once every 5 minutes, and only for the airports in the list; once the raw report arrives it is decoded in your browser as well.
        </p>
                </div>
              </>
            ),
          },
          { key: "squawk", label: "Squawk codes", labelEn: "Squawk codes", panel: <SquawkPanel locale="en" /> },
        ]}
      />
      <ToolFaq href="/tools/metar" locale="en" />
      <RelatedPostsForTool href="/tools/metar" locale="en" />
      <MoreTools />
    </PageShell>
  );
}
