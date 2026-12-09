import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AirportRouteView from "@/features/airport-distance/components/AirportRouteView";
import { withShare } from "@/shared/site/share-meta";
import { allRouteSlugs, routeInfo } from "@/features/airport-distance/lib/popular-routes";

// 熱門航線的飛行距離頁（TODO V3，2026-11-27）：/tools/airport-distance/tpe-fuk。去程＋回程共 90 頁靜態產生（2026-12-02 標題改「桃園（台北）飛成田（東京）多久？約…」、補 FAQ／別名／日本地方機場），第一句就是答案；
// 畫面在 features/airport-distance/components/AirportRouteView.tsx（中英文頁共用，2026-12-02 英文版）。沒有的航線 404。
export const ensureStatic = "navigation";

type Props = { params: Promise<{ route: string }> };

export function generateStaticParams() {
  return allRouteSlugs().map((route) => ({ route }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = routeInfo((await params).route);
  if (!r) return {};
  return withShare({
    title: r.title,
    description: r.description,
    alternates: { canonical: `/tools/airport-distance/${r.slug}` },
  });
}

export default async function RoutePage({ params }: Props) {
  const r = routeInfo((await params).route);
  if (!r) notFound();
  return <AirportRouteView r={r} />;
}
