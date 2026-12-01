import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import MetarDecoder from "@/components/tools/MetarDecoder";
import MetarGuide from "@/components/tools/MetarGuide";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02）：解碼器、說明文件跟中文版共用，傳 locale="en"；解碼規則在 lib/tools/metar.ts
export const metadata: Metadata = withShare({
  title: `METAR Decoder: Read Airport Weather Reports in Plain English, with VFR/IFR Category — ${OWNER_NAME}`,
  description: "Paste an airport METAR weather report and get every field in plain English: wind direction and speed, visibility, cloud base, temperature and dew point, pressure and weather phenomena, plus the VFR/MVFR/IFR/LIFR flight category. Decoded in your browser; nothing is sent out.",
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
      title={<>METAR Decoder</>}
      intro="RCKH 281800Z 20004KT 9999 FEW020 23/15 Q1021… that is what an airport weather report looks like. Paste it in to see what every field means and how good the flying weather is, all at once."
    >
      <ToolJsonLd href="/tools/metar" locale="en" />
      <MetarDecoder locale="en" />
      <MetarGuide locale="en" />
      <ToolNote href="/tools/metar" locale="en">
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
      </ToolNote>
    </PageShell>
  );
}
