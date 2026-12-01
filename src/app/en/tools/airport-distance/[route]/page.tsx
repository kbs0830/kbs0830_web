import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AirportRouteView from "@/components/tools/pages/AirportRouteView";
import { withShare } from "@/lib/site/share-meta";
import { allRouteSlugs, routeInfo } from "@/lib/tools/popular-routes";

// 英文版的熱門航線頁（2026-12-02）：70 頁靜態產生，文案在 popular-routes.ts 的 r.en
export const ensureStatic = "navigation";

type Props = { params: Promise<{ route: string }> };

export function generateStaticParams() {
  return allRouteSlugs().map((route) => ({ route }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = routeInfo((await params).route);
  if (!r) return {};
  return withShare({
    title: `${r.en.title} · ${r.from.code} ${r.to.code} — PINGWEI LI`,
    description: r.en.description,
    alternates: { canonical: `/en/tools/airport-distance/${r.slug}` },
  });
}

export default async function RoutePage({ params }: Props) {
  const r = routeInfo((await params).route);
  if (!r) notFound();
  return <AirportRouteView r={r} locale="en" />;
}
