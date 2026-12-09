import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JapanMonthPageEn } from "@/features/japan-month/components/JapanMonthPageEn";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import { parseMonth } from "@/features/japan-month/lib/japan-month";
import { monthPathEn, monthSummaryEn, MONTHS } from "@/features/japan-month/lib/japan-month-en";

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
