import { SkiResortPage } from "@/components/tools/SkiWeatherPage";
import { skiMetadata } from "@/lib/travel/ski-metadata";

// 滑雪場天氣（2026-12-02）：頁面本體在 components/tools/SkiWeatherPage.tsx，metadata 在 lib/travel/ski-metadata.ts。
export const metadata = skiMetadata("karuizawa", "zh-Hant");

export default function Page() {
  return <SkiResortPage id="karuizawa" />;
}
