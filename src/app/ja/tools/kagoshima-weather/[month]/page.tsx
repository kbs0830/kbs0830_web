import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CityMonthPage from "@/features/japan-weather/components/CityMonthPage";
import { withShare } from "@/shared/site/share-meta";
import { cityMonthInfoJa } from "@/features/japan-weather/lib/climate-ja";
import { MONTHS, parseMonth } from "@/features/japan-weather/lib/fukuoka-climate";
import { OWNER_NAME } from "@/shared/site/site";

// 鹿児島の月別の天気と服装・日本語版（2026-12-02）：/ja/tools/kagoshima-weather/3。12ページを静的に生成。数字は気象庁の平年値（1991〜2020年）。月が 1〜12 以外なら 404。
export const ensureStatic = "navigation";

type Props = { params: Promise<{ month: string }> };

export function generateStaticParams() {
  return MONTHS.map((m) => ({ month: String(m) }));
}

const info = async (params: Props["params"]) => {
  const m = parseMonth((await params).month);
  return m === null ? null : cityMonthInfoJa("kagoshima", m);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const i = await info(params);
  if (!i) return {};
  return withShare({
    title: `${i.title} — ${OWNER_NAME}`,
    description: i.description,
    alternates: { canonical: `/ja/tools/kagoshima-weather/${i.month}` },
  });
}

export default async function JapaneseKagoshimaWeatherMonthPage({ params }: Props) {
  const m = parseMonth((await params).month);
  if (m === null) notFound();
  return <CityMonthPage id="kagoshima" month={m} locale="ja" />;
}
