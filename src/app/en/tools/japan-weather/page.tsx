import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import JapanWeatherPage from "@/features/japan-weather/components/JapanWeatherPage";
import { OWNER_NAME } from "@/shared/site/site";

// English version (2026-12-02): same page body as the Chinese one (locale="en").
export const metadata: Metadata = withShare({
  title: `Japan Weather Now: What to Wear in Fukuoka, Osaka, Tokyo, Sapporo, Okinawa & More — ${OWNER_NAME}`,
  description: "Temperature right now in Fukuoka, Osaka, Tokyo, Sapporo, Okinawa, Kyoto, Nagoya, Hiroshima, Sendai, Kumamoto, Kagoshima, Hakodate, Kanazawa, Okayama, Yonago, Miyazaki, Saga, Takamatsu, Matsuyama and Niigata, how it compares with Kaohsiung, the next few days' highs and lows with what to wear, a today-in-20-cities table and month-by-month outfits. Written for travelers from Taiwan.",
  alternates: { canonical: "/en/tools/japan-weather" },
});

export default function EnglishJapanWeatherPage() {
  return <JapanWeatherPage locale="en" />;
}
