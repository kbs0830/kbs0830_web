import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import SectionHeading from "@/components/ui/SectionHeading";
import PlaceName, { placeKeepClass } from "@/components/ui/PlaceName";
import BulletList from "@/components/ui/BulletList";
import DotList from "@/components/ui/DotList";
import JsonLd from "@/components/ui/JsonLd";
import LoadingBlock from "@/components/ui/LoadingBlock";
import { BarChart } from "@/components/ui/StatCharts";
import AutoRefresh from "@/components/live/AutoRefresh";
import { Ext, textLink } from "@/components/layout/PolicyPage";
import { getBoards, type Flight } from "@/lib/travel/airport-board";
import { summarizeDelays } from "@/lib/travel/airport-delays";
import { readDelays } from "@/lib/travel/airport-delay-recorder";
import { daySummary, hourly, nextHour, routeStats, type Soon } from "@/lib/travel/khh-flights";
import { data as aviation } from "@/lib/travel/aviation-stats";
import { dataFile } from "@/lib/data-file";
import { breadcrumbLd } from "@/lib/site/json-ld";
import { nf, twClock } from "@/lib/format";
import { OWNER_NAME, SITE_URL } from "@/lib/site/site";
import { summarize, readState } from "../../../../../scripts/lib/radar.js";

// 高雄小港機場航班動態（流量待辦，2026-12-01，使用者：「我缺流量啊～」）。
// Search Console 11/01～11/28「小港機場航班動態」「小港機場飛機起降時間」「高雄小港機場航班查詢」都有曝光，但沒有一頁專門回答——
// /airports 是小港＋福岡兩座機場的看板，這頁只講小港，首屏就是「接下來一小時」誰出發、誰抵達、有沒有延誤。
// 資料全部重用：看板＝lib/travel/airport-board.ts（3 分鐘快取，機場掛了給上一次的）、常飛航點與準點率＝延誤記錄器的 data/airport-delays.json、
// 「現在高雄上空」＝自家雷達的公開摘要 summarize()（只有架數，沒有位置；雷達位置不能出現在頁面上）。不另外抓機場網站。
// Cache Components：標題、航廈交通、資料來源是 build 時的外殼；航班、雷達在 <Suspense> 裡（先 connection() 再讀「現在」）。
// 航廈與交通只寫官網查得到的事實，每條附出處（2026-12-01 讀過 kia.gov.tw 的交通頁、設施服務頁）。

const PATH = "/airports/khh";
const KIA = "https://www.kia.gov.tw";

export const metadata: Metadata = withShare(
  {
    title: `高雄小港機場航班動態：今天起降時間、即時航班查詢（出發・抵達・延誤） — ${OWNER_NAME}`,
    description:
      "小港機場（高雄國際機場 KHH）航班動態即時查詢：接下來一小時的出發、抵達班機與延誤、取消，今天每小時起降班次、常飛航點、捷運與交通。資料來自高雄國際航空站，每 3 分鐘更新。",
    alternates: { canonical: PATH },
  },
  { ownImage: true },
);

// 結構化資料：這頁是「關於」高雄機場的網頁（WebPage about Airport），不是機場自己的官網，不直接把頁面標成 Airport。
// 座標、代碼取自 OurAirports（lib/live/radar-map/aviation.json 的 RCKH，公有領域）
const AIRPORT_LD = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "高雄小港機場航班動態",
  url: `${SITE_URL}${PATH}`,
  inLanguage: "zh-Hant",
  about: {
    "@type": "Airport",
    name: "高雄國際機場",
    alternateName: ["小港機場", "高雄小港機場", "Kaohsiung International Airport"],
    iataCode: "KHH",
    icaoCode: "RCKH",
    url: `${KIA}/`,
    geo: { "@type": "GeoCoordinates", latitude: 22.5771, longitude: 120.35 },
    address: { "@type": "PostalAddress", addressLocality: "高雄市小港區", addressCountry: "TW" },
  },
};

const radarFile = () => dataFile("RADAR_FILE", "radar.json");

// 讀資料＋算「現在」放元件外面（元件裡呼叫 Date.now() 會被 React 的 purity 規則擋）
async function load() {
  const { khh } = await getBoards();
  const now = Date.now();
  const flights = khh?.value ?? [];
  const store = readDelays();
  return { khh, flights, now, nowHm: twClock(now), delays: summarizeDelays(store, now), routes: routeStats(store, flights, now) };
}
const loadRadar = () => summarize(readState(radarFile()), Date.now()) as { configured: boolean; online?: boolean; aircraftNow?: number; today?: { unique: number } };

const tone = (f: Flight) =>
  f.kind === "cancelled" || f.kind === "delayed" ? "text-(--warn)" : f.kind === "active" ? "text-(--accent)" : f.kind === "done" ? "text-(--muted)" : "text-(--text)";

function Time({ f }: { f: Flight }) {
  return (
    <span className="font-mono">
      <span className={f.changed ? "text-(--muted) line-through decoration-(--border)" : "text-(--text)"}>{f.sched}</span>
      {f.changed && <span className={`block sm:inline sm:ml-1.5 ${f.kind === "delayed" ? "text-(--warn)" : "text-(--text)"}`}>{f.changed}</span>}
    </span>
  );
}

const SOON_NOTE: Record<Soon["mode"], string> = { hour: "接下來 1 小時", later: "1 小時內沒有，之後最近的", none: "" };

function SoonTable({ dir, soon }: { dir: Flight["dir"]; soon: Soon }) {
  const head = dir === "dep" ? "出發 · Departures" : "抵達 · Arrivals";
  return (
    <section aria-label={dir === "dep" ? "小港機場接下來出發的航班" : "小港機場接下來抵達的航班"}>
      <h2 className="text-xs tracking-[0.2em] text-(--accent) uppercase font-mono font-normal mb-1">{head}</h2>
      <p className="text-[11px] text-(--muted) font-mono mb-3">{SOON_NOTE[soon.mode]}</p>
      {soon.mode === "none" ? (
        <p className="text-sm text-(--muted) font-light py-3">今天的{dir === "dep" ? "出發班機都飛走了" : "抵達班機都到了"}</p>
      ) : (
        <table className="w-full text-sm font-light">
          <thead>
            <tr className="text-[11px] text-(--muted) font-mono tracking-wide text-left border-b border-(--border)">
              <th className="py-2 pr-3 font-normal">時間</th>
              <th className="py-2 pr-3 font-normal">航班</th>
              <th className="py-2 pr-3 font-normal">{dir === "dep" ? "目的地" : "出發地"}</th>
              <th className="py-2 font-normal">狀態</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--border)">
            {soon.flights.map((f) => (
              <tr key={`${f.code}-${f.sched}`}>
                <td className="py-2.5 pr-3 whitespace-nowrap">
                  <Time f={f} />
                </td>
                <td className="py-2.5 pr-3 whitespace-nowrap font-mono text-(--text)" title={[f.airline, f.aircraft].filter(Boolean).join(" · ")}>
                  {f.code}
                </td>
                <td className={`py-2.5 pr-3 text-(--text) ${placeKeepClass(f.place)}`}>
                  <PlaceName place={f.place} />
                  {!f.intl && <span className="hidden sm:inline ml-1.5 text-[11px] text-(--muted)">國內</span>}
                </td>
                <td className={`py-2.5 break-keep ${tone(f)}`}>
                  {f.status}
                  {f.note && <span className="block text-[11px] text-(--muted)">{f.note}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

const pad = (h: number) => String(h).padStart(2, "0");

/** 即時的部分：首屏的接下來一小時、今天的節奏、常飛航點、準點率 */
async function LiveFlights() {
  await connection();
  const { khh, flights, nowHm, delays, routes } = await load();
  if (!khh) {
    return (
      <p className="text-sm text-(--muted) font-light mb-14">
        小港機場的航班資料暫時讀不到，晚點再來看看；也可以直接看{" "}
        <Ext href={`${KIA}/FIDS.html`}>高雄國際航空站的即時航班</Ext>。
      </p>
    );
  }
  const s = daySummary(flights);
  const hours = hourly(flights);
  const busiest = hours.reduce((a, b) => (b.dep + b.arr > a.dep + a.arr ? b : a));
  const place = (f: Flight | null) => (f ? `${f.sched} ${f.code}（往${f.place}）` : "–");

  return (
    <>
      <p className="text-xs text-(--muted) font-mono mb-6">
        現在 {nowHm}（台灣時間）· 資料更新 {twClock(khh.at)}
        {khh.stale && <span className="text-(--warn)">（機場資料暫時讀不到最新的，這是 {twClock(khh.at)} 抓到的）</span>}
      </p>

      <div className="grid md:grid-cols-2 gap-x-10 gap-y-10 mb-8">
        <SoonTable dir="dep" soon={nextHour(flights, nowHm, "dep")} />
        <SoonTable dir="arr" soon={nextHour(flights, nowHm, "arr")} />
      </div>

      <p className="text-[15px] sm:text-sm font-light text-(--text) leading-relaxed mb-3">
        今天小港機場表定出發 <span className="font-mono">{s.dep}</span> 班、抵達 <span className="font-mono">{s.arr}</span> 班（國際線 {s.intl}、國內線 {s.dom}），
        {"目前延誤 "} <span className={`font-mono ${s.delayed ? "text-(--warn)" : ""}`}>{s.delayed}</span> 班、取消{" "}
        <span className={`font-mono ${s.cancelled ? "text-(--warn)" : ""}`}>{s.cancelled}</span> 班。第一班出發 {place(s.firstDep)}，最後一班 {place(s.lastDep)}。
      </p>
      <p className="mb-14">
        <Link href="/airports" className="inline-block py-3 -my-3 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
          今天全部航班（含登機門、福岡空港）→
        </Link>
      </p>

      <section className="mb-14">
        <SectionHeading as="h2" en="Today by hour">
          今天的起降節奏
        </SectionHeading>
        <p className="text-sm font-light text-(--text) mb-4">
          每小時幾班（依表定時間，出發＋抵達）。今天最忙的是 {pad(busiest.hour)}:00–{pad(busiest.hour)}:59，共 {busiest.dep + busiest.arr} 班。
        </p>
        <BarChart
          label={`小港機場今天每小時起降班次，最多 ${busiest.dep + busiest.arr} 班在 ${busiest.hour} 點`}
          bars={hours.map((h) => ({ key: String(h.hour), value: h.dep + h.arr, title: `${pad(h.hour)} 點：出發 ${h.dep}、抵達 ${h.arr}` }))}
          caption={["00", "06", "12", "18", "23"].map((t) => <span key={t}>{t}</span>)}
          height="h-28 sm:h-36"
        />
      </section>

      {routes.rows.length > 0 && (
        <section className="mb-14">
          <SectionHeading as="h2" en="Routes">
            常飛航點
          </SectionHeading>
          <p className="text-sm font-light text-(--text) mb-4">
            {routes.basis.kind === "days" ? `近 ${routes.basis.days} 天平均每天從小港出發幾班` : "今天從小港出發幾班"}，共 {routes.places} 個航點；前 {routes.rows.length} 名：
          </p>
          <ol className="grid sm:grid-cols-2 gap-x-10 border-t border-(--border)">
            {routes.rows.map((r, i) => (
              <li key={r.place} className="flex items-baseline gap-3 py-2.5 border-b border-(--border) text-sm font-light">
                <span className="w-5 text-[11px] text-(--muted) font-mono">{i + 1}</span>
                <span className="text-(--text)">{r.place}</span>
                {r.intl === false && <span className="text-[11px] text-(--muted)">國內</span>}
                <span className="ml-auto font-mono text-(--text)">{routes.basis.kind === "days" ? `每天 ${r.perDay} 班` : `${r.perDay} 班`}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-(--muted) font-light">機場網站只給今天的看板，平均是這個網站每 20 分鐘自己記下來算的；聯營（同一班不同代碼）不重複算。</p>
        </section>
      )}

      {delays.days >= 7 && delays.flights > 0 && (
        <section className="mb-14">
          <SectionHeading as="h2" en="On-time">
            準點率
          </SectionHeading>
          <p className="text-sm font-light text-(--text)">
            近 {delays.days} 天、{nf.format(delays.flights)} 班已結束的航班：準點率{" "}
            <span className="font-mono text-(--accent)">{delays.onTimePct ?? "–"}%</span>（晚 15 分鐘以內算準點）
            {delays.cancelled > 0 && `，取消 ${delays.cancelled} 班`}。哪幾班最常延誤，在{" "}
            <Link href="/airports" className={textLink}>
              機場時刻表的延誤統計
            </Link>
            。
          </p>
        </section>
      )}
    </>
  );
}

/** 現在高雄上空：自家雷達公開的「現在幾架」，沒有位置、沒有識別碼 */
async function RadarNow() {
  await connection();
  const r = loadRadar();
  if (!r.configured) return null;
  return (
    <p className="text-sm font-light text-(--text) mb-4">
      {r.online ? (
        <>
          這個網站自己架的 ADS-B 接收器，現在收到 <span className="font-mono text-(--accent)">{r.aircraftNow ?? 0}</span> 架飛機的訊號
          {r.today ? `，今天累計 ${nf.format(r.today.unique)} 架` : ""}。
        </>
      ) : (
        <>這個網站自己架的 ADS-B 接收器暫時離線。</>
      )}
    </p>
  );
}

function Source({ href, children }: { href: string; children: ReactNode }) {
  return (
    <span className="text-xs text-(--muted)">
      （<Ext href={href}>{children}</Ext>）
    </span>
  );
}

export default function KhhFlightsPage() {
  const caa = aviation.airports[aviation.caa.period]?.find((a) => a.name.includes("高雄"));
  const ym = `${aviation.caa.period.slice(0, 4)} 年 ${Number(aviation.caa.period.slice(5))} 月`;
  return (
    <PageShell
      backHref="/airports"
      backLabel="返回機場時刻表"
      eyebrow="Kaohsiung Airport · KHH"
      title={<DotList items={["小港機場航班動態", "KHH Flights"]} />}
      intro="高雄國際機場（小港機場，KHH／RCKH）今天的起降時間：接下來一小時有哪些班機出發、抵達，有沒有延誤或取消。資料來自高雄國際航空站的開放資料，每 3 分鐘更新，開著會自己刷新。"
    >
      <JsonLd data={AIRPORT_LD} />
      <JsonLd
        data={breadcrumbLd([
          { name: "首頁", path: "" },
          { name: "飛行紀錄", path: "/flights" },
          { name: "機場時刻表", path: "/airports" },
          { name: "小港機場航班動態", path: PATH },
        ])}
      />
      <AutoRefresh everyMs={3 * 60_000} />

      <Suspense fallback={<LoadingBlock label="讀取小港機場航班中…" minHeight={900} />}>
        <LiveFlights />
      </Suspense>

      <section className="mb-14">
        <SectionHeading as="h2" en="Above Kaohsiung">
          現在高雄上空
        </SectionHeading>
        <Suspense fallback={<p className="text-sm text-(--muted) font-light mb-4">讀取中…</p>}>
          <RadarNow />
        </Suspense>
        <Link href="/radar" className="inline-block py-3 -my-3 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
          自家雷達：現在幾架、今天的航空公司與機型 →
        </Link>
      </section>

      <section className="mb-14">
        <SectionHeading as="h2" en="Terminals & access">
          航廈與交通
        </SectionHeading>
        <BulletList
          items={[
            <>
              捷運紅線 R4「高雄國際機場站」：2 號出口通國內線航廈、6 號出口通國際線航廈。<Source href={`${KIA}/TRANS.html#mrt`}>高雄國際航空站・交通資訊</Source>
            </>,
            <>
              國內線、國際線是兩棟航廈，從國內航廈入口處的左手邊可以前往國際航廈；租車中心在兩棟之間。<Source href={`${KIA}/TRANS.html`}>交通資訊</Source>
            </>,
            <>
              計程車在兩棟航廈一樓的入境出口排班、跳表計費，國際線另加 50 元停留服務費。<Source href={`${KIA}/TRANS.html#taxi`}>交通資訊・計程車</Source>
            </>,
            <>
              公路客運：9117、9117A、9117B 往墾丁、枋寮，111 往臺南。<Source href={`${KIA}/TRANS.html#intercity`}>交通資訊・公路客運</Source>
            </>,
            <>
              停車場 3 座、24 小時開放，小型車前 30 分鐘免費。<Source href={`${KIA}/TRANS.html#parking`}>交通資訊・停車場</Source>
            </>,
            <>
              機場提醒旅客在起飛前 40 分鐘到達候機室。<Source href={`${KIA}/FACNSER.html#deparr`}>高雄國際航空站・設施服務</Source>
            </>,
          ]}
        />
      </section>

      <section className="mb-14">
        <SectionHeading as="h2" en="Airport facts">
          機場資料
        </SectionHeading>
        <BulletList
          items={[
            <>機場代碼：IATA KHH、ICAO RCKH；一條跑道 09／27，長約 3,150 公尺（10,335 呎）。<Source href="https://ourairports.com/airports/RCKH/">OurAirports</Source></>,
            ...(caa
              ? [
                  <>
                    {ym}：起降 {nf.format(caa.flights)} 架次、旅客 {nf.format(caa.total)} 人次（國際線 {nf.format(caa.intl)}、兩岸 {nf.format(caa.cross)}、國內線 {nf.format(caa.domestic)}）。
                    <Source href={aviation.caa.url}>交通部民用航空局</Source>
                  </>,
                ]
              : []),
          ]}
        />
        <p className="mt-4">
          <Link href="/tools/air-travel-stats" className="inline-block py-3 -my-3 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
            台日航空旅客統計：高雄機場跟其他機場比 →
          </Link>
        </p>
      </section>

      <section>
        <SectionHeading as="h2" en="Data">
          資料來源
        </SectionHeading>
        <ul className="text-xs text-(--muted) font-light leading-relaxed space-y-1.5">
          <li>
            航班：<Ext href={`${KIA}/FIDS.html`}>高雄國際航空站</Ext>的政府開放資料（國際線、國內線即時航班），伺服器每 3 分鐘抓一次；機場網站讀不到時顯示上一次的資料。
          </li>
          <li>時間都是台灣時間；表定時間被劃掉、旁邊的是預計／實際時間。延誤、取消以航空公司與機場公告為準。</li>
          <li>常飛航點、準點率：這個網站從 2026-11-25 起每 20 分鐘記一次小港的看板，官方沒有這份資料。</li>
        </ul>
        <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3">
          <Link href="/tools/taiwan-fukuoka" className="inline-block py-3 -my-3 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
            台灣 ⇄ 福岡直飛 →
          </Link>
          <Link href="/tools/airport-distance/khh-fuk" className="inline-block py-3 -my-3 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
            高雄飛福岡多遠、飛多久 →
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
