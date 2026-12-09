import type { Metadata } from "next";
import { taiwanWeatherMetadata } from "@/features/taiwan-weather/lib/taiwan-meta";
import { TaiwanCityPage } from "@/features/taiwan-weather/components/TaiwanWeatherPages";

// 高雄現在天氣與穿著（2026-12-08，日本からの旅行者向け）：頁面本體在 features/taiwan-weather/components/TaiwanWeatherPages.tsx，中日文共用。
export const metadata: Metadata = taiwanWeatherMetadata("kaohsiung", "ja");

export default function JapaneseKaohsiungWeatherPage() {
  return <TaiwanCityPage id="kaohsiung" locale="ja" />;
}
