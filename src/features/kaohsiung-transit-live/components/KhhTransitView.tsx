import type { ReactNode } from "react";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import Phrase from "@/shared/ui/Phrase";
import Eyebrow from "@/shared/ui/Eyebrow";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { tdxSavingNote } from "@/shared/tdx/saving";
import MethodNote from "@/shared/transport/MethodNote";
import LineChip from "@/features/mrt/components/LineChip";
import BikeStateBar from "@/features/kaohsiung-transit-live/components/BikeStateBar";
import BikeRanking from "@/features/kaohsiung-transit-live/components/BikeRanking";
import NearMe from "@/features/kaohsiung-transit-live/components/NearMe";
import MetroLineStrip from "@/features/kaohsiung-transit-live/components/MetroLineStrip";
import { loadBikes, loadLrt, loadMetro } from "@/features/kaohsiung-transit-live/lib/kaohsiung-live";
import { TDX_SOURCE } from "@/shared/tdx/attribution";
import { bikeHeadline, rankByRent, SPOT_GROUPS, spotStatuses, summarizeBikes, STATE_LABEL, type SpotGroup, type SpotStatus } from "@/features/kaohsiung-transit-live/lib/khh-bike";
import { lineOverviews, metroHeadline, minutesAgo, type MetroSnapshot, type MetroStationRow } from "@/features/kaohsiung-transit-live/lib/khh-metro";
import { twClock } from "@/shared/format";

// 高雄捷運即時到站概況＋YouBike 即時（2026-12-06）。放法：一頁（不拆 /tools/mrt）——
//   · /tools/mrt 是站號、月台的靜態查詢頁（建置時就產生），塞進即時資料會讓它變成每次請求都算；
//   · 兩種資料的使用情境是同一個：出門前看「高雄現在怎麼移動」；熱門地點直接把捷運站號跟旁邊的 YouBike 放在一起。
// Cache Components：外殼先出，內容在 <Suspense> 裡 await connection() 後讀記憶體快取（照 /radar）。TDX 用量見 features/kaohsiung-transit-live/lib/kaohsiung-live.ts。
// 載入與「幾分鐘前」的 Date.now() 放在元件外的函式（React purity 規則）。
const HREF = "/tools/kaohsiung-transit-live";
const link = "underline underline-offset-2 hover:text-(--accent)";
const h2 = "mt-14 mb-1 font-serif text-xl font-light text-(--text)";

async function loadAll() {
  const [bikes, metro, lrt] = await Promise.all([loadBikes(), loadMetro(), loadLrt()]);
  return { bikes, metro, lrt, now: Date.now() };
}

/** 「更新於 HH:MM，約 N 分鐘前」＋來源暫時連不上的說明 */
function Stamp({ at, now, stale, label }: { at: number; now: number; stale: boolean; label: string }) {
  const ago = minutesAgo(at, now);
  return (
    <p className="mt-1 text-xs font-light text-(--muted)">
      {label}更新於 <b className="font-mono font-normal text-(--text)">{twClock(at)}</b>，約 {ago === 0 ? "不到 1" : ago} 分鐘前
      {tdxSavingNote(false) && <span className="ml-2">（{tdxSavingNote(false)}）</span>}
      {stale && <span className="ml-2 text-(--text)">（資料來源暫時連不上，這是上一次抓到的）</span>}
    </p>
  );
}

function Unavailable({ what }: { what: string }) {
  return <p className="mt-3 text-sm font-light text-(--muted)">{what}的即時資料暫時讀不到，晚點再來看看。</p>;
}

function SpotCard({ s, metro }: { s: SpotStatus; metro: MetroStationRow | undefined }) {
  return (
    <li className="py-4">
      <div className="flex items-baseline justify-between gap-4">
        <h4 className="min-w-0 text-sm font-normal text-(--text)">{s.spot.name}</h4>
        <span className="shrink-0 font-mono text-sm text-(--text) tabular-nums">{s.hasData ? <>{s.rent}<span className="text-xs text-(--muted)"> 輛可借</span></> : <span className="text-xs text-(--muted)">查不到站</span>}</span>
      </div>
      <p className="mt-1 text-xs font-light leading-relaxed text-(--muted) text-pretty">{s.spot.reason}</p>
      {metro && (
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs font-light text-(--muted)">
          <LineChip system={metro.system} code={metro.code} />
          <span>{metro.platform}</span>
          {metro.dirs.some((d) => d.mins.length > 0) && <span>捷運下一班：{metro.dirs.filter((d) => d.mins.length > 0).map((d) => `${d.dir} ${d.mins[0] === 0 ? "進站" : `約 ${d.mins[0]} 分`}`).join("、")}</span>}
        </p>
      )}
      {s.stations.length > 0 && (
        <details className="mt-1">
          <summary className="min-h-11 cursor-pointer list-none py-2.5 text-xs font-light text-(--muted) [&::-webkit-details-marker]:hidden hover:text-(--accent)">這一帶 {s.stations.length} 個站 ＋</summary>
          <ul className="space-y-1 pb-1 text-xs font-light text-(--muted)">
            {s.stations.map((x) => (
              <li key={x.id} className="flex items-baseline justify-between gap-4">
                <span className="min-w-0 [overflow-wrap:anywhere]">{x.name}</span>
                <span className="shrink-0 font-mono tabular-nums">{x.state === "has" || x.state === "full" ? `${x.rent} 輛・${STATE_LABEL[x.state]}` : STATE_LABEL[x.state]}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

async function LiveContent() {
  await connection(); // 即時資料：沒有這行 build 時會跑一次就凍結
  const { bikes, metro, lrt, now } = await loadAll();

  const bikeSum = bikes ? summarizeBikes(bikes.value.rows) : null;
  const lines = metro ? lineOverviews(metro.value) : [];
  const lrtLines = lrt ? lineOverviews(lrt.value) : [];
  const metroByCode = new Map<string, MetroStationRow>((metro?.value.stations ?? []).map((s) => [s.code, s]));
  const spots = bikes ? spotStatuses(bikes.value.rows) : [];
  const groups: SpotGroup[] = ["campus", "metro", "sight"];
  const strips = (snap: MetroSnapshot | undefined, ov: typeof lines): ReactNode =>
    snap &&
    ov.map((o) => <MetroLineStrip key={`${o.system}:${o.line}`} overview={o} stations={snap.stations.filter((s) => s.system === o.system && s.line === o.line)} />);

  return (
    <>
      <p className="text-base font-light leading-relaxed text-(--text) text-pretty" data-testid="khh-summary">
        {bikeSum ? bikeHeadline(bikeSum) : "YouBike 的即時資料暫時讀不到。"}
        {metro ? ` 捷運方面，${metroHeadline(lines)}` : " 捷運的到站資料暫時讀不到。"}
      </p>

      <h2 className={h2}>YouBike 高雄 · Kaohsiung YouBike</h2>
      {bikes && bikeSum ? (
        <>
          <Stamp at={bikes.value.updatedAt} now={now} stale={bikes.stale} label="YouBike " />
          <BikeStateBar s={bikeSum} />

          <h3 className="mt-10 mb-1 text-sm font-normal text-(--text)">熱門地點附近</h3>
          <p className="text-xs font-light text-(--muted)">高科大各校區、主要捷運站、駁二等地點，每一項寫了為什麼列它。燕巢、楠梓校區附近沒有以校名命名的站，所以沒有列。</p>
          {groups.map((g) => (
            <section key={g} className="mt-5">
              <h4 className="font-mono text-xs tracking-wide text-(--muted)">{SPOT_GROUPS[g]}</h4>
              <ul className="divide-y divide-(--border) border-y border-(--border)">
                {spots.filter((s) => s.spot.group === g).map((s) => (
                  <SpotCard key={s.spot.key} s={s} metro={s.spot.metro ? metroByCode.get(s.spot.metro) : undefined} />
                ))}
              </ul>
            </section>
          ))}

          <h3 className="mt-10 mb-3 text-sm font-normal text-(--text)">全市可借排行</h3>
          <BikeRanking desc={rankByRent(bikes.value.rows, true)} asc={rankByRent(bikes.value.rows, false)} emptyCount={bikeSum.empty} />

          <h3 className="mt-10 mb-3 text-sm font-normal text-(--text)">離我最近</h3>
          <NearMe />
        </>
      ) : (
        <Unavailable what="YouBike" />
      )}

      <h2 className={h2}>高雄捷運與輕軌 · KRTC &amp; Circular LRT</h2>
      {metro ? (
        <>
          <Stamp at={metro.value.updatedAt} now={now} stale={metro.stale} label="捷運" />
          <p className="mt-1 text-xs font-light text-(--muted)">只做概況：額度只夠每 5 分鐘抓一次，所以「幾分鐘後到」是更新那一刻的數字，不會自己倒數。站號與月台型式跟 <Link href="/tools/mrt" className={link}>捷運站號・月台</Link> 那頁是同一份資料。</p>
          <div className="mt-6">{strips(metro.value, lines)}</div>
        </>
      ) : (
        <Unavailable what="高雄捷運" />
      )}
      {lrt && lrtLines.length > 0 && (
        <div className="mt-8">
          <Stamp at={lrt.value.updatedAt} now={now} stale={lrt.stale} label="輕軌" />
          <div className="mt-4">{strips(lrt.value, lrtLines)}</div>
        </div>
      )}
    </>
  );
}

export default function KhhTransitView() {
  return (
    <PageShell backHref="/tools" backLabel="返回小工具">
      <header className="mt-4 mb-8 lg:mt-8 lg:mb-10">
        <Eyebrow className="mb-2">Tools · Kaohsiung live</Eyebrow>
        <h1 className="font-serif text-3xl font-light text-(--text) sm:text-4xl">
          <Phrase>高雄捷運到站・YouBike 即時</Phrase>
        </h1>
        <p className="mt-2 max-w-2xl text-sm font-light leading-relaxed text-(--muted)">出門前看一眼：現在哪裡還有 YouBike、捷運各線有沒有車、高科大跟駁二附近的站況。</p>
        <p className="mt-2 text-xs font-light leading-relaxed text-(--muted)">
          YouBike 約每 3 分鐘、捷運約每 5 分鐘更新・{TDX_SOURCE.zh}
        </p>
      </header>
      <ToolJsonLd href={HREF} />
      <Suspense fallback={<LoadingBlock minHeight={640} />}>
        <LiveContent />
      </Suspense>
      <ToolFaq href={HREF} />
      <ToolNote href={HREF}>
        <MethodNote summary="資料怎麼來・怎麼算的・限制">
          <p>
            {TDX_SOURCE.zh}：捷運到站（LiveBoard KRTC／KLRT）、YouBike 可借可還；授權為{" "}
            <a href={TDX_SOURCE.license} target="_blank" rel="noopener noreferrer" className={link}>政府資料開放授權條款第 1 版</a>。站名與座標在建置時抓成檔案，執行時不再向 TDX 查。
          </p>
          <p>「有車」＝營運中且可借 ≥ 1；「沒車了」＝營運中但可借 0；暫停營運的站不算沒車，也不進排行。捷運只列「5 分鐘內有車進站」的站數與逐站下一班（來源每站每方向通常只給下一班，所以不估班距）；收班後來源沒有資料就直接寫讀不到。</p>
          <p>位置只在按了「離我最近」之後才會詢問，座標只在你的瀏覽器裡比對，不會傳到伺服器。</p>
        </MethodNote>
      </ToolNote>
    </PageShell>
  );
}
