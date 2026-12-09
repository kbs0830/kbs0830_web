import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import { AirportCityHubView } from "@/features/airport-to-city/components/AirportToCityView";
import { OWNER_NAME } from "@/shared/site/site";

export const metadata: Metadata = withShare({
  title: `Japan Airport to City: Fukuoka, Narita, Haneda, Kansai, Chubu, New Chitose, Naha · Airport to City — ${OWNER_NAME}`,
  description: "How long from the airport to the city: Fukuoka to Hakata in 5 minutes, Narita to Tokyo, Haneda to Shinagawa, Kansai to Namba, Chubu to Nagoya, New Chitose to Sapporo, Naha to Kokusai-dori. Rough times and fares with official sources.",
  alternates: { canonical: "/en/tools/airport-to-city" },
});

export default function Page() {
  return <AirportCityHubView locale="en" />;
}
