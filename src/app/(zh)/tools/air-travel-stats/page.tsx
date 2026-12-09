import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import AirTravelStatsView from "@/features/air-travel-stats/components/AirTravelStatsView";
import { OWNER_NAME } from "@/shared/site/site";
import { data } from "@/features/air-travel-stats/lib/aviation-stats";

// 2026-11-30：台日航空旅客統計。兩份官方統計並排：民航局各機場營運量（台灣機場旅客）＋日本政府観光局 JNTO（訪日台灣旅客）。
// 資料在 src/features/air-travel-stats/data/aviation-stats.json，由 scripts/build-aviation-stats.py 每月重跑一次（民航局只給最新月份，所以月資料會越累積越長）。
// 頁面是純靜態：沒有 client JS、沒有請求時才打的外部 API。

export const metadata: Metadata = withShare({
  title: `台日航空旅客統計：訪日台灣旅客、台灣機場國際線旅客的疫後復甦 · Air Travel Stats — ${OWNER_NAME}`,
  description: `台灣人去日本有多瘋？用民航局與日本政府観光局（JNTO）的官方統計，看 2016 年起台灣各機場的國際線旅客，和 2003 年起每月的訪日台灣旅客，疫情後各自回到哪裡。資料更新到 ${data.jnto.through.slice(0, 4)} 年 ${Number(data.jnto.through.slice(5))} 月。`,
  alternates: { canonical: "/tools/air-travel-stats" },
});

export default function Page() {
  return <AirTravelStatsView />;
}
