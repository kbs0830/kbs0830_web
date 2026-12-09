import type { Metadata } from "next";
import { JapanMonthIndex } from "@/features/japan-month/components/JapanMonthPage";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 日本幾月去（2026-12-07）：索引頁，12 個月各一句結論；每月頁在 [month]/page.tsx
export const metadata: Metadata = withShare({
  title: `日本幾月去最好、1～12 月去哪裡穿什麼｜9 城氣溫、連假、直飛 — ${OWNER_NAME}`,
  description: "日本 1～12 月各一頁：想看雪、賞櫻、避暑、避開連假該挑哪個月？9 個城市的平均氣溫與穿著、這個月的活動、日本連假、從台灣直飛要多久（氣象廳平年值）。",
  alternates: { canonical: "/tools/japan-month" },
});

export default function Page() {
  return <JapanMonthIndex />;
}
