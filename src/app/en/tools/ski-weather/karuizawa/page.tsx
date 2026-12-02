import { SkiResortPage } from "@/components/tools/SkiWeatherPage";
import { skiMetadata } from "@/lib/travel/ski-metadata";

// English version (2026-12-02): same page body as the Chinese one (locale="en").
export const metadata = skiMetadata("karuizawa", "en");

export default function Page() {
  return <SkiResortPage id="karuizawa" locale="en" />;
}
