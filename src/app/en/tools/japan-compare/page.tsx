import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import JapanCompare from "@/features/japan-compare/components/JapanCompare";
import { buildCompareCities } from "@/features/japan-compare/lib/data";
import { COMPARE_TEXT } from "@/features/japan-compare/lib/text";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { AIR_SCHEDULE_UPDATED, AIR_SCHEDULE_WINDOW_TO } from "@/features/airport-distance/lib/air-schedule";
import { toolPath } from "@/shared/registry/tool-en";
import { OWNER_NAME } from "@/shared/site/site";

// English version (2026-12-15): same tool component as the Chinese page with locale="en". Data is the same site data
// (climate normals, TDX schedule, Japan holidays, /api/jpy-rate); no new external API.
export const metadata: Metadata = withShare({
  title: `Where in Japan for Lunar New Year or 228? Compare Fukuoka, Sapporo and Osaka — ${OWNER_NAME}`,
  description: "Pick your dates (default: Lunar New Year 2027) and 2 to 3 Japanese cities, then compare that month's climate normals, rainy days, what to wear, scheduled direct flights from Taiwan's airports (Taoyuan, Kaohsiung, Songshan, Taichung), Japan's holiday crowds and the yen rate, with a downloadable comparison card. Climate figures are normals, not a forecast.",
  alternates: { canonical: "/en/tools/japan-compare" },
});

export default function EnglishJapanComparePage() {
  const t = COMPARE_TEXT.en;
  const cities = buildCompareCities("en");
  return (
    <PageShell locale="en" narrow backHref={toolPath("en", "/tools")} backLabel={t.backLabel} eyebrow={t.eyebrow} title={<>{t.title}</>} intro={t.intro}>
      <ToolJsonLd href="/tools/japan-compare" locale="en" />
      <JapanCompare cities={cities} scheduleUpdated={AIR_SCHEDULE_UPDATED} scheduleTo={AIR_SCHEDULE_WINDOW_TO} locale="en" />
      <ToolFaq href="/tools/japan-compare" locale="en" />
      <ToolNote locale="en">
        <p>
          The climate figures are normals. Sapporo, Okinawa, Kyoto, Nagoya, Hiroshima, Sendai, Kumamoto, Kagoshima, Hakodate and Kanazawa use the Japan Meteorological Agency&rsquo;s 30-year averages for 1991 to 2020; Fukuoka, Osaka and Tokyo use Open-Meteo historical weather (ERA5 reanalysis), the monthly average for 2015 to 2024, which can differ from station readings by a degree or two.
          They describe how a month usually is, not the forecast for the days you travel. Rainy days are days with 1 mm or more of rain. When a trip spans two months, the month of the middle day is used.
        </p>
        <p>
          Direct flights come from the international schedule published by Taiwan&rsquo;s Ministry of Transportation and Communications (TDX, updated {AIR_SCHEDULE_UPDATED}), converted to average departures per week and counting outbound flights from Taiwan only. A schedule is not a ticket, and Lunar New Year timetables and extra flights not yet published are missing.
          Japan&rsquo;s crowds use long weekends calculated from the national holiday law plus Golden Week, Obon, the New Year break and Silver Week, one set of dates nationwide; Taiwan&rsquo;s official long weekends come from the government office calendar of the Directorate-General of Personnel Administration. The exchange rate comes from the banks&rsquo; official board rates in this site&rsquo;s yen comparison and is a reference price.
        </p>
      </ToolNote>
    </PageShell>
  );
}
