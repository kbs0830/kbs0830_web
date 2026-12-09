import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DirectFlightsJapanView from "@/features/direct-flights-japan/components/DirectFlightsJapanView";
import { withShare } from "@/shared/site/share-meta";
import { originSlugs, originSummary } from "@/features/direct-flights-japan/lib/direct-flights-japan";

// 「從 X 飛日本有哪些直飛」總表（2026-12-02）：每個台灣機場一頁，畫面在 DirectFlightsJapanView（中英文共用）
export const ensureStatic = "navigation";

type Props = { params: Promise<{ origin: string }> };

export function generateStaticParams() {
  return originSlugs().map((origin) => ({ origin }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = originSummary((await params).origin);
  if (!s) return {};
  return withShare({
    title: `${s.en.title} — PINGWEI LI`,
    description: s.en.description,
    alternates: { canonical: `/en/tools/direct-flights-japan/${s.slug}` },
  });
}

export default async function Page({ params }: Props) {
  const s = originSummary((await params).origin);
  if (!s) notFound();
  return <DirectFlightsJapanView s={s} locale="en" />;
}
