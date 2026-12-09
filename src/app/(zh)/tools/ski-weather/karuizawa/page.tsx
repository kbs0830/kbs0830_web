import { SkiResortPage } from "@/features/ski-weather/components/SkiWeatherPage";
import { skiMetadata } from "@/features/ski-weather/lib/ski-metadata";

// 滑雪場天氣（2026-12-02）：頁面本體在 features/ski-weather/components/SkiWeatherPage.tsx，metadata 在 features/ski-weather/lib/ski-metadata.ts。
export const metadata = skiMetadata("karuizawa", "zh-Hant");

export default function Page() {
  return <SkiResortPage id="karuizawa" />;
}
