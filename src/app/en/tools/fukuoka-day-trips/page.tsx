import type { Metadata } from "next";
import PageShell from "@/shared/layout/PageShell";
import DayTripsBody from "@/features/travel-guides/components/DayTripsBody";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版（2026-12-02）：內容與中文版共用 features/travel-guides/lib/japan-travel-guides.ts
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
