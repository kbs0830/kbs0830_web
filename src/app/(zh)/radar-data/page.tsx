import type { Metadata } from "next";
import RadarDataView from "@/features/radar-data/components/RadarDataView";
import { OWNER_NAME } from "@/shared/site/site";

// 雷達 CSV 下載（@nkust.edu.tw 的 Google 帳號專用）：noindex、不進 sitemap（理由寫在 sitemap-coverage.test.ts）
export const metadata: Metadata = {
  title: `雷達 CSV 下載 — ${OWNER_NAME}`,
  alternates: { canonical: "/radar-data" },
  robots: { index: false, follow: false },
};

export default function Page() {
  return <RadarDataView locale="zh-Hant" />;
}
