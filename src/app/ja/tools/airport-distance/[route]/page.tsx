import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AirportRouteJaView from "@/components/tools/pages/AirportRouteJaView";
import { withShare } from "@/lib/site/share-meta";
import { allRouteSlugs, routeInfo } from "@/lib/tools/popular-routes";
import { routeJa } from "@/lib/tools/popular-routes-ja";
import { OWNER_NAME } from "@/lib/site/site";

// 日本語版の熱門航線ページ（2026-12-02 日文版第一階段）：日本の空港 → 台湾の空港の35路線を静的に生成。台湾発の路線は日本語版なし（404）。
// 文案は lib/tools/popular-routes-ja.ts、数字は中文版と同じ routeInfo()。
export const ensureStatic = "navigation";

type Props = { params: Promise<{ route: string }> };

const inbound = (slug: string) => {
  const r = routeInfo(slug);
  return r?.inbound ? r : null;
};

export function generateStaticParams() {
  return allRouteSlugs().filter((s) => inbound(s)).map((route) => ({ route }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = inbound((await params).route);
  if (!r) return {};
  const ja = routeJa(r);
  return withShare({
    title: `${ja.title} · ${r.from.code} ${r.to.code} — ${OWNER_NAME}`,
    description: ja.description,
    alternates: { canonical: `/ja/tools/airport-distance/${r.slug}` },
  });
}

export default async function JapaneseRoutePage({ params }: Props) {
  const r = inbound((await params).route);
  if (!r) notFound();
  return <AirportRouteJaView r={r} />;
}
