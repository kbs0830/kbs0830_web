import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JapanMonthPageEn } from "@/components/tools/JapanMonthPageEn";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";
import { parseMonth } from "@/lib/travel/japan-month";
import { monthPathEn, monthSummaryEn, MONTHS } from "@/lib/travel/japan-month-en";

// Japan in <month>, English (2026-12-09): /en/tools/japan-month/3. 12 pages generated statically; a month outside 1–12 is a 404.
export const ensureStatic = "navigation";

type Props = { params: Promise<{ month: string }> };

export function generateStaticParams() {
  return MONTHS.map((m) => ({ month: String(m) }));
}

const info = async (params: Props["params"]) => {
  const m = parseMonth((await params).month);
  return m === null ? null : monthSummaryEn(m);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await info(params);
  if (!s) return {};
  return withShare({
    title: `${s.title} — ${OWNER_NAME}`,
    description: s.description,
    alternates: { canonical: monthPathEn(s.month) },
  });
}

export default async function EnglishJapanMonthPage({ params }: Props) {
  const s = await info(params);
  if (!s) notFound();
  return <JapanMonthPageEn month={s.month} />;
}
