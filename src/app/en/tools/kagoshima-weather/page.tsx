import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import CityWeatherPage from "@/features/japan-weather/components/CityWeatherPage";
import { OWNER_NAME } from "@/shared/site/site";

// English version (2026-12-02): the page body is the same CityWeatherPage as the Chinese and Japanese versions (locale="en").
export const metadata: Metadata = withShare({
  title: `Kagoshima Weather Now & What to Wear: Temperature, Next Days, Best Time to Visit — ${OWNER_NAME}`,
  description: "Kagoshima weather right now: the current and feels-like temperature, how much colder or warmer it is than Kaohsiung (Taiwan), the next few days' highs and lows with what to wear, sunrise and sunset, average temperatures and rainy days for every month, and the best time to visit.",
  alternates: { canonical: "/en/tools/kagoshima-weather" },
});

export default function EnglishKagoshimaWeatherPage() {
  return <CityWeatherPage id="kagoshima" locale="en" />;
}
