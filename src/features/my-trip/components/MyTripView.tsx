import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import PageShell from "@/shared/layout/PageShell";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import TripPlanner from "@/features/my-trip/components/TripPlanner";
import { KOYO, NORMALS, loadTripLive } from "@/features/my-trip/lib/live";

// 我的旅程（/tools/my-trip，2026-12-09）。頁首、問答、資料說明是 build 時畫好的外殼；表單＋六塊結論在 <Suspense> 裡串流
// （要讀即時的預報、匯率、地震，照 /radar 的 Shell＋Suspense＋await connection() 寫法；全部是站內既有快取，不新增外部呼叫）。

const HREF = "/tools/my-trip";

function Shell({ children }: { children: ReactNode }) {
  return (
    <PageShell
      narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · My Trip"
      title={<>我的日本旅程</>}
      intro="填日期與城市，一頁看那幾天的天氣穿著、日台連假、櫻花紅葉、匯率、地震與出發前準備；每一句點進去是原本的工具。"
    >
      <ToolJsonLd href={HREF} />
      {children}
      <ToolFaq href={HREF} />
      <ToolNote related={<RelatedPostsForTool href="/tools/my-trip" inFold />}>
        <p>
          你填的行程只存在這台瀏覽器（localStorage），分享連結只帶日期與城市。天氣：出發在 4 天內用 Open-Meteo 預報，其他用每月平均（日本氣象廳平年值或 Open-Meteo 近 10 年）；
          假日照祝日法計算、台灣連假照人事行政總處辦公日曆（目前收錄 2027 年）；櫻花是氣象廳開花、滿開平年日；匯率、地震與各工具頁共用同一份資料。每一塊的出處在點進去的工具頁。
        </p>
      </ToolNote>
    </PageShell>
  );
}

async function Planner() {
  await connection(); // 預報、匯率、地震是即時資料（Cache Components）
  const live = await loadTripLive();
  return <TripPlanner normals={NORMALS} koyo={KOYO} live={live} />;
}

export default function MyTripView() {
  return (
    <Shell>
      {/* 佔位高度＝表單＋六塊結論在手機上的大約高度，資料進來時下面的問答不會被推來推去 */}
      <Suspense fallback={<LoadingBlock label="整理你的旅程…" className="min-h-[1500px] sm:min-h-[1150px]" />}>
        <Planner />
      </Suspense>
    </Shell>
  );
}
