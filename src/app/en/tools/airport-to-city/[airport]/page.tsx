import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AirportCityView } from "@/features/airport-to-city/components/AirportToCityView";
import { withShare } from "@/shared/site/share-meta";
import { AIRPORT_SLUGS, airportBySlug } from "@/features/airport-to-city/lib/airport-city";

// 機場到市區每機場一頁（2026-12-02）：7 頁靜態產生，不存在的網址要 404
export const ensureStatic = "navigation";

type Props = { params: Promise<{ airport: string }> };

export function generateStaticParams() {
  return AIRPORT_SLUGS.map((airport) => ({ airport }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = airportBySlug((await params).airport);
  if (!a) return {};
  return withShare({
    title: `${a.title.en} · ${a.code} — PINGWEI LI`,
    description: a.answer.en.split(". ")[0] + ".",
    alternates: { canonical: `/en/tools/airport-to-city/${a.slug}` },
  });
}

export default async function AirportPage({ params }: Props) {
  const a = airportBySlug((await params).airport);
  if (!a) notFound();
  return <AirportCityView a={a} locale="en" />;
}
