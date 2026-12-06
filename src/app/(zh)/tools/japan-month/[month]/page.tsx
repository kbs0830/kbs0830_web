import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JapanMonthPage } from "@/components/tools/JapanMonthPage";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";
import { MONTHS, monthPath, monthSummary, parseMonth } from "@/lib/travel/japan-month";

// 日本 X 月去哪裡、穿什麼（2026-12-07）：/tools/japan-month/3，12 頁靜態產生；月份不是 1～12 回 404
export const ensureStatic = "navigation";

type Props = { params: Promise<{ month: string }> };

export function generateStaticParams() {
  return MONTHS.map((m) => ({ month: String(m) }));
}

const info = async (params: Props["params"]) => {
  const m = parseMonth((await params).month);
  return m === null ? null : monthSummary(m);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await info(params);
  if (!s) return {};
  return withShare({
    title: `${s.title} — ${OWNER_NAME}`,
    description: s.description,
    alternates: { canonical: monthPath(s.month) },
  });
}

export default async function Page({ params }: Props) {
  const s = await info(params);
  if (!s) notFound();
  return <JapanMonthPage month={s.month} />;
}
