import type { Metadata } from "next";
import { taiwanWeatherMetadata } from "@/lib/travel/taiwan-meta";
import { TaiwanCityPage } from "@/components/tools/TaiwanWeatherPages";

// 台中現在天氣與穿著（2026-12-08，日本からの旅行者向け）：頁面本體在 components/tools/TaiwanWeatherPages.tsx，中日文共用。
export const metadata: Metadata = taiwanWeatherMetadata("taichung", "ja");

export default function JapaneseTaichungWeatherPage() {
  return <TaiwanCityPage id="taichung" locale="ja" />;
}
