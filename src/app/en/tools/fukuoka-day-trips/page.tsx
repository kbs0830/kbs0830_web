import type { Metadata } from "next";
import PageShell from "@/components/layout/PageShell";
import DayTripsBody from "@/components/tools/DayTripsBody";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02）：內容與中文版共用 lib/tools/japan-travel-guides.ts
export const metadata: Metadata = withShare({
  title: `Fukuoka Day Trips: How to Get to Dazaifu, Yanagawa, Mojiko and Itoshima — ${OWNER_NAME}`,
  description: "How to reach Dazaifu, Yanagawa, Mojiko and Itoshima from Hakata and Tenjin: routes, rough travel times and whether it is a half-day or full-day trip. Each card links to official sources and the page shows its update date.",
  alternates: { canonical: "/en/tools/fukuoka-day-trips" },
});

export default function EnglishFukuokaDayTripsPage() {
  return (
    <PageShell locale="en" narrow backHref={toolPath("en", "/tools")} backLabel={toolUiEn.backToTools} eyebrow="Tools · Fukuoka Day Trips" title={<>Fukuoka Day Trips</>} intro="Dazaifu, Yanagawa, Mojiko and Itoshima: how to get there from Hakata or Tenjin and roughly how long it takes. One card per place, one column on your phone.">
      <ToolJsonLd href="/tools/fukuoka-day-trips" locale="en" />
      <DayTripsBody locale="en" />
      <ToolFaq href="/tools/fukuoka-day-trips" locale="en" />
      <ToolNote locale="en">
        <p>Routes and times only cover what I read on official pages (Nishitetsu, Fukuoka City tourism, Dazaifu City). Fares and some leg times were not available, so no figures are given, only official lookup links. Timetables and fares change: confirm with the official lookups before you go.</p>
      </ToolNote>
    </PageShell>
  );
}
