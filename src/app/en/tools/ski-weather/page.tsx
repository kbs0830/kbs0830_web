import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import { SkiOverviewPage } from "@/features/ski-weather/components/SkiWeatherPage";
import { OWNER_NAME } from "@/shared/site/site";

// English version (2026-12-02): same page body as the Chinese one (locale="en").
export const metadata: Metadata = withShare({
  title: `Japan Ski Resort Weather: Niseko, Hakuba, Zao, Karuizawa Temperature & Snowfall — ${OWNER_NAME}`,
  description: "Mountain temperature right now and the next 3 days' snowfall for Niseko, Hakuba, Zao and Karuizawa, plus what to wear skiing, the season for each resort, the Zao snow monsters and how to get there from Taiwan. Open-Meteo data, refreshed about once an hour.",
  alternates: { canonical: "/en/tools/ski-weather" },
});

export default function EnglishSkiWeatherPage() {
  return <SkiOverviewPage locale="en" />;
}
