import { SkiResortPage } from "@/features/ski-weather/components/SkiWeatherPage";
import { skiMetadata } from "@/features/ski-weather/lib/ski-metadata";

// English version (2026-12-02): same page body as the Chinese one (locale="en").
export const metadata = skiMetadata("niseko", "en");

export default function Page() {
  return <SkiResortPage id="niseko" locale="en" />;
}
