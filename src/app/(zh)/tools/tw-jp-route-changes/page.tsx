import type { Metadata } from "next";
import Link from "next/link";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import RouteChangesView from "@/features/tw-jp-route-changes/components/RouteChangesView";
import { airportZh, routeChangesData, twAirportZh, describeEvent, TW_AIRPORTS } from "@/features/tw-jp-route-changes/lib/route-events";
import { mdOf } from "@/features/tw-jp-route-changes/lib/kinds";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-13 新工具「台日直飛航線變化」（12/10 工具盤點 N5，使用者選「先列進待辦」）。
// 資料：public/air-schedule/tw-jp-weekly.json（scripts/build-air-schedule.mjs 每週從 TDX 航空表定整理）→ scripts/lib/route-changes.js 算事件。
// 看的是「班表裡排好的未來變化」，不是歷史；目前只有一份快照，所以沒有「第一次發現日」。頁面是靜態外殼（資料隨部署更新），不打外部 API。
export const metadata: Metadata = withShare({
  title: `台日直飛航線變化：哪條航線哪週新開、停飛、加班、減班（桃園・高雄・松山） · Route changes — ${OWNER_NAME}`,
  description:
    "台灣飛日本直飛航線這一季的變化：哪家航空公司的哪條航線、從哪一週開始新開、停飛、加班或減班。桃園、高雄、松山、台中、台南 × 日本各機場，週長條圖加時間軸，可以篩機場與類型。資料是交通部 TDX 航空表定（未來班表，不是歷史紀錄）。",
  alternates: { canonical: "/tools/tw-jp-route-changes" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function Page() {
  const data = routeChangesData();
  const jpNames = Object.fromEntries(data.jpAirports.map((a) => [a, airportZh(a)]));
  const twNames = Object.fromEntries(data.twAirports.map((a) => [a, twAirportZh(a)]));
  const events = data.events.map((e) => ({ ...e, text: describeEvent(e), twName: twNames[e.tw], jpName: jpNames[e.jp] }));
  const noChange = TW_AIRPORTS.filter((a) => !data.twAirports.includes(a)).map(twAirportZh);
  const airportTo = Object.fromEntries(data.airportTo.map((x) => [x.airport, x.to]));

  return (
    <PageShell
      narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Route changes"
      title={<>台日直飛航線變化</>}
      intro="這一季台灣飛日本的直飛，哪條航線哪一週開始新開、停飛、加班、減班。看的是航空公司已經排進班表的未來班次，不是歷史。"
    >
      <ToolJsonLd href="/tools/tw-jp-route-changes" />
      <p className="text-xs text-(--muted) font-light">
        班表更新日：{data.tdxUpdated}（涵蓋 {mdOf(data.weeks[0])} 起共 {data.weeks.length} 週）
      </p>
      <RouteChangesView
        events={events}
        weeks={data.weeks}
        twAirports={data.twAirports}
        jpAirports={data.jpAirports}
        twNames={twNames}
        jpNames={jpNames}
        coverTo={data.coverTo}
        airportTo={airportTo}
        noChange={noChange}
      />
      <ToolFaq href="/tools/tw-jp-route-changes" />
      <ToolNote related={<RelatedPostsForTool href="/tools/tw-jp-route-changes" inFold />}>
        <p>
          班次來自交通部{" "}
          <a href="https://tdx.transportdata.tw/" target="_blank" rel="noopener noreferrer" className={link}>運輸資料流通服務平臺（TDX）</a>
          的航空國際航線班表，{data.tdxUpdated} 讀取，之後每週更新一次。一項變化＝「一家航空公司在一條航線（來回）」的班次改變；共掛班號只算一次、換班號不算變化；新的班次數要連續 2 週以上才算（單週加班不算）。
        </p>
        <p>
          班表是航空公司的計畫，可以臨時調整或取消，訂票前請以航空公司公告為準。想看某個機場現在每週幾班、有哪些班號，用{" "}
          <Link href="/tools/direct-flights-japan/khh" className={link}>從高雄飛日本有哪些直飛</Link>
          ；兩個機場之間飛多久、幾點到，用{" "}
          <Link href="/tools/airport-distance" className={link}>機場距離・抵達時間</Link>。
        </p>
      </ToolNote>
    </PageShell>
  );
}
