import type { Metadata } from "next";
import FlightNumberView from "@/features/flight-number/components/FlightNumberView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版（2026-12-10）：畫面與中文版共用（locale="en"），資料、查詢邏輯是同一份。
export const metadata: Metadata = withShare({
  title: `Flight Number Lookup: Taiwan–Japan Route, Scheduled Times and Today's Status — ${OWNER_NAME}`,
  description:
    "Type a flight number such as CI110, IT241 or BR101 to see the airline, the two airports, scheduled times in Taiwan and local time, which days it flies, how long it takes, and today's live status at Kaohsiung and Fukuoka airports. Covers Taiwan–Japan nonstop flights, codeshare numbers included.",
  alternates: { canonical: "/en/tools/flight-number" },
});

export default function EnglishFlightNumberPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  return <FlightNumberView locale="en" searchParams={searchParams} />;
}
