import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IntercityBusPairView } from "@/components/tools/pages/IntercityBusView";
import { withShare } from "@/lib/site/share-meta";
import { PAIR_SLUGS, pairBySlug } from "@/lib/tools/intercity-bus";

export const ensureStatic = "navigation";

type Props = { params: Promise<{ pair: string }> };

export function generateStaticParams() {
  return PAIR_SLUGS.map((pair) => ({ pair }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = pairBySlug((await params).pair);
  if (!p) return {};
  const d = p.ab ?? p.ba;
  return withShare({
    title: `Highway Bus ${p.a.en} ⇄ ${p.b.en}: Schedule, Travel Time, Operators · Intercity Bus — PINGWEI LI`,
    description: `Scheduled highway coaches between ${p.a.en} and ${p.b.en}: ${d ? `about ${d.wd} departures on a weekday, ` : ""}busiest hours, travel time and an operator comparison, from the government's open timetable data.`,
    alternates: { canonical: `/en/tools/intercity-bus/${p.slug}` },
  });
}

export default async function Page({ params }: Props) {
  const p = pairBySlug((await params).pair);
  if (!p) notFound();
  return <IntercityBusPairView p={p} locale="en" />;
}
