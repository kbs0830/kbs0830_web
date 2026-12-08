import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CityMonthPage from "@/components/tools/CityMonthPage";
import { withShare } from "@/lib/site/share-meta";
import { cityMonthInfoEn } from "@/lib/travel/climate-en";
import { MONTHS, parseMonth } from "@/lib/travel/fukuoka-climate";
import { OWNER_NAME } from "@/lib/site/site";

// Kagoshima weather by month, English version (2026-12-02): /en/tools/kagoshima-weather/3. 12 pages generated statically; a month outside 1–12 is a 404.
export const ensureStatic = "navigation";

type Props = { params: Promise<{ month: string }> };

export function generateStaticParams() {
  return MONTHS.map((m) => ({ month: String(m) }));
}

const info = async (params: Props["params"]) => {
  const m = parseMonth((await params).month);
  return m === null ? null : cityMonthInfoEn("kagoshima", m);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const i = await info(params);
  if (!i) return {};
  return withShare({
    title: `${i.title} — ${OWNER_NAME}`,
    description: i.description,
    alternates: { canonical: `/en/tools/kagoshima-weather/${i.month}` },
  });
}

export default async function EnglishKagoshimaMonthPage({ params }: Props) {
  const m = parseMonth((await params).month);
  if (m === null) notFound();
  return <CityMonthPage id="kagoshima" month={m} locale="en" />;
}
