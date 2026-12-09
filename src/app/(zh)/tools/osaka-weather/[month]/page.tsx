import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CityMonthPage from "@/features/japan-weather/components/CityMonthPage";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import { cityMonthInfo, MONTHS, parseMonth } from "@/features/japan-weather/lib/fukuoka-climate";

// 大阪每月天氣與穿搭（流量待辦，2026-12-02）：/tools/osaka-weather/3，12 頁靜態產生，頁面本體在 features/japan-weather/components/CityMonthPage.tsx。
// 數字是 Open-Meteo 近 10 年平均，不是預報；月份不是 1～12 回 404。
export const ensureStatic = "navigation";

type Props = { params: Promise<{ month: string }> };

export function generateStaticParams() {
  return MONTHS.map((m) => ({ month: String(m) }));
}

const info = async (params: Props["params"]) => {
  const m = parseMonth((await params).month);
  return m === null ? null : cityMonthInfo("osaka", m);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const i = await info(params);
  if (!i) return {};
  return withShare({
    title: `${i.title} — ${OWNER_NAME}`,
    description: i.description,
    alternates: { canonical: `/tools/osaka-weather/${i.month}` },
  });
}

export default async function Page({ params }: Props) {
  const i = await info(params);
  if (!i) notFound();
  return <CityMonthPage id="osaka" month={i.month} />;
}
