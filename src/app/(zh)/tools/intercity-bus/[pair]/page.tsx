import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IntercityBusPairView } from "@/components/tools/pages/IntercityBusView";
import { withShare } from "@/lib/site/share-meta";
import { PAIR_SLUGS, pairBySlug } from "@/lib/tools/intercity-bus";

// 國道客運每個城市對一頁（2026-12-02）：靜態產生，不存在的網址要 404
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
    title: `${p.a.zh}到${p.b.zh}國道客運：班次、時間、業者 · Intercity Bus — PINGWEI LI`,
    description: `${p.a.zh}⇄${p.b.zh}的國道客運表定班次：${d ? `平日約 ${d.wd} 班、` : ""}幾點最密、行車時間與各家業者比較，政府公路客運開放資料。`,
    alternates: { canonical: `/tools/intercity-bus/${p.slug}` },
  });
}

export default async function Page({ params }: Props) {
  const p = pairBySlug((await params).pair);
  if (!p) notFound();
  return <IntercityBusPairView p={p} />;
}
