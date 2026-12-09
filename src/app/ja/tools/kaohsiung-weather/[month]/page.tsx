import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TaiwanMonthPage } from "@/features/taiwan-weather/components/TaiwanWeatherPages";
import { MONTHS, parseMonth } from "@/features/japan-weather/lib/fukuoka-climate";
import { taiwanMonthMetadata } from "@/features/taiwan-weather/lib/taiwan-meta";

// 高雄每月天氣與穿著（2026-12-08）：12 頁靜態產生，數字是交通部中央氣象署 1991～2020 年平年值，不是預報；月份不是 1～12 回 404。
export const ensureStatic = "navigation";

type Props = { params: Promise<{ month: string }> };

export function generateStaticParams() {
  return MONTHS.map((m) => ({ month: String(m) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = parseMonth((await params).month);
  return m === null ? {} : taiwanMonthMetadata("kaohsiung", m, "ja");
}

export default async function JapaneseKaohsiungWeatherMonthPage({ params }: Props) {
  const m = parseMonth((await params).month);
  if (m === null) notFound();
  return <TaiwanMonthPage id="kaohsiung" month={m} locale="ja" />;
}
