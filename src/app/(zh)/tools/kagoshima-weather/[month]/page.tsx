import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CityMonthPage from "@/features/japan-weather/components/CityMonthPage";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import { cityMonthInfo, MONTHS, parseMonth } from "@/features/japan-weather/lib/fukuoka-climate";

// 鹿兒島每月天氣與穿著（流量待辦，2026-12-02）：/tools/kagoshima-weather/3，12 頁靜態產生，頁面本體在 features/japan-weather/components/CityMonthPage.tsx。
// 數字是日本氣象廳平年值（1991～2020），不是預報；月份不是 1～12 回 404。
export const ensureStatic = "navigation";

type Props = { params: Promise<{ month: string }> };

export function generateStaticParams() {
  return MONTHS.map((m) => ({ month: String(m) }));
}

const info = async (params: Props["params"]) => {
  const m = parseMonth((await params).month);
  return m === null ? null : cityMonthInfo("kagoshima", m);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const i = await info(params);
  if (!i) return {};
  return withShare({
    title: `${i.title} — ${OWNER_NAME}`,
    description: i.description,
    alternates: { canonical: `/tools/kagoshima-weather/${i.month}` },
  });
}

export default async function Page({ params }: Props) {
  const i = await info(params);
  if (!i) notFound();
  return <CityMonthPage id="kagoshima" month={i.month} />;
}
