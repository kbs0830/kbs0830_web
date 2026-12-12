import type { Route } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import { TodaySummary, WeatherFallback, WeatherNow } from "@/features/airports/components/KhhToday";
import TimeLegend, { FlightColHead } from "@/features/airports/components/TimeLegend";
import KhhFlightSearch, { type SearchRow } from "@/features/airports/components/KhhFlightSearch";
import SortableList from "@/shared/ui/SortableList";
import type { SortOption } from "@/shared/ui/SortControl";
import Tabs from "@/shared/ui/Tabs";
import SectionHeading from "@/shared/ui/SectionHeading";
import PlaceName, { placeKeepClass } from "@/shared/ui/PlaceName";
import BulletList from "@/shared/ui/BulletList";
import DotList from "@/shared/ui/DotList";
import JsonLd from "@/shared/ui/JsonLd";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import { BarChart } from "@/shared/ui/StatCharts";
import AutoRefresh from "@/shared/tool-kit/AutoRefresh";
import { Ext, textLink } from "@/features/policies/components/PolicyPage";
import { getBoards, type Flight } from "@/features/airports/lib/airport-board";
import { noteEn, placeEn, statusEn, zhPlaceToEn } from "@/features/airports/lib/airport-en";
import { summarizeDelays } from "@/features/airports/lib/airport-delays";
import { readDelays } from "@/features/airports/lib/airport-delay-recorder";
import { khhFaq } from "@/features/airports/lib/khh-faq";
import { daySummary, hourly, nextHour, routeStats, type Soon } from "@/features/airports/lib/khh-flights";
import { data as aviation } from "@/features/air-travel-stats/lib/aviation-stats";
import { dataFile } from "@/shared/server/data-file";
import { breadcrumbLd } from "@/shared/site/json-ld";
import { nf, twClock } from "@/shared/format";
import { SITE_URL } from "@/shared/site/site";
import { localeHref, type Locale } from "@/shared/i18n/config";
import { summarize, readState } from "@scripts/lib/radar.js";

// /airports/khh 跟 /en/airports/khh 共用的畫面（2026-12-02）。metadata 在各自的 page.tsx。
// 說明（流量待辦的來源、資料重用方式、Cache Components 的切法）見 (zh)/airports/khh/page.tsx 的原註解，這裡不重複。
// 英文版：看板用 features/airports/lib/airport-en.ts 依 IATA 代碼換英文；機場官網的交通資訊只有中文，英文版寫成翻譯後的重點並附官網連結（連結頁是中文／英文官網）。

const PATH = "/airports/khh";
const KIA = "https://www.kia.gov.tw";


// 結構化資料：這頁是「關於」高雄機場的網頁（WebPage about Airport），不是機場自己的官網，不直接把頁面標成 Airport。
// 座標、代碼取自 OurAirports（features/radar/data/radar-map/aviation.json 的 RCKH，公有領域）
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

function Time({ f, big = false }: { f: Flight; big?: boolean }) {
  return (
    <span className="font-mono">
      <span className={`${big ? "text-lg leading-6" : ""} ${f.changed ? "text-(--muted) line-through decoration-(--border)" : "text-(--text)"}`}>{f.sched}</span>
      {f.changed && <span className={`block ${big ? "text-sm" : "sm:inline sm:ml-1.5"} ${f.kind === "delayed" ? "text-(--warn)" : "text-(--text)"}`}>{f.changed}</span>}
    </span>
  );
}

const SOON_NOTE: Record<Soon["mode"], string> = { hour: "接下來 1 小時", later: "1 小時內沒有，之後最近的", none: "" };
const SOON_NOTE_EN: Record<Soon["mode"], string> = { hour: "Next hour", later: "None within an hour; the nearest after that", none: "" };

// 排序（2026-12-02，使用者要求所有排名清單都能切換方向）
const SOON_SORT = (en: boolean): SortOption<"time">[] => [{ key: "time", label: en ? "Scheduled time" : "表定時間", asc: en ? "Earliest first" : "早 → 晚", desc: en ? "Latest first" : "晚 → 早" }];
type RouteSort = "perDay";
const ROUTE_SORT = (en: boolean): SortOption<RouteSort>[] => [{ key: "perDay", label: en ? "Flights per day" : "班數", asc: en ? "Fewest first" : "少 → 多", desc: en ? "Most first" : "多 → 少" }];

function SoonTable({ dir, soon, en }: { dir: Flight["dir"]; soon: Soon; en: boolean }) {
  const head = en ? (dir === "dep" ? "Departures" : "Arrivals") : dir === "dep" ? "出發 · Departures" : "抵達 · Arrivals";
  return (
    <section aria-label={en ? (dir === "dep" ? "Upcoming departures at Kaohsiung Airport" : "Upcoming arrivals at Kaohsiung Airport") : dir === "dep" ? "小港機場接下來出發的航班" : "小港機場接下來抵達的航班"}>
      <h2 className="sr-only">{head}</h2>
      <p className="text-[11px] text-(--muted) font-mono mb-3">{(en ? SOON_NOTE_EN : SOON_NOTE)[soon.mode]}</p>
      {soon.mode === "none" ? (
        <p className="text-sm text-(--muted) font-light py-3">{en ? (dir === "dep" ? "All of today's departures have left" : "All of today's arrivals have landed") : `今天的${dir === "dep" ? "出發班機都飛走了" : "抵達班機都到了"}`}</p>
      ) : (
        <SortableList
          id={`sort-${dir}`}
          locale={en ? "en" : "zh-Hant"}
          options={SOON_SORT(en)}
          colHead={<FlightColHead en={en} />}
          defaultSort={{ key: "time", dir: "asc" }}
          className="divide-y divide-(--border) border-b border-(--border)"
          itemClassName="grid grid-cols-[4.25rem_1fr] gap-x-3 py-3 min-h-14"
          items={soon.flights.map((f) => ({
            id: `${f.code}-${f.sched}`,
            values: { time: f.sched },
            node: (
              <>
                <Time f={f} big />
                <div className="min-w-0">
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="font-mono text-sm text-(--text)" title={(en ? [f.aircraft] : [f.airline, f.aircraft]).filter(Boolean).join(" · ")}>
                      {f.code}
                    </span>
                    <span className={`text-sm break-keep text-right ${tone(f)}`}>{en ? statusEn(f.status) : f.status}</span>
                  </p>
                  <p className={`text-[15px] font-light text-(--text) ${placeKeepClass(en ? placeEn(f) : f.place)}`}>
                    <PlaceName place={en ? placeEn(f) : f.place} />
                    {!f.intl && <span className="ml-1.5 text-[11px] text-(--muted)">{en ? "Domestic" : "國內"}</span>}
                  </p>
                  {(en ? noteEn(f.note) : f.note) && <p className="text-[11px] text-(--muted)">{en ? noteEn(f.note) : f.note}</p>}
                </div>
              </>
            ),
          }))}
        />
      )}
    </section>
  );
}


/** 搜尋表的列：換好中／英文，hay＝可搜尋字串（航班號含聯營、航點中英文與代碼、航空公司） */
const searchRows = (flights: Flight[], en: boolean): SearchRow[] =>
  flights
    .toSorted((a, b) => a.sched.localeCompare(b.sched))
    .map((f) => ({
      key: `${f.dir}-${f.code}-${f.sched}`,
      dir: f.dir,
      code: f.code,
      airline: f.airline,
      place: en ? placeEn(f) : f.place,
      intl: f.intl,
      sched: f.sched,
      changed: f.changed,
      status: en ? statusEn(f.status) : f.status,
      note: en ? noteEn(f.note) : f.note,
      kind: f.kind,
      hay: [f.code, ...f.codeshares, f.place, f.placeCode, placeEn(f), f.airline].join(" ").toLowerCase().replace(/[\s\-_/]/g, ""),
    }));

const pad = (h: number) => String(h).padStart(2, "0");

/** 即時的部分：首屏的接下來一小時、今天的節奏、常飛航點、準點率 */
async function LiveFlights({ locale }: { locale: Locale }) {
  await connection();
  const en = locale === "en";
  const { khh, flights, nowHm, delays, routes } = await load();
  if (!khh) {
    return (
      <p className="text-sm text-(--muted) font-light mb-14">
        {en ? "Kaohsiung Airport's flight data is unavailable right now; please check back later, or see the " : "小港機場的航班資料暫時讀不到，晚點再來看看；也可以直接看 "}
        <Ext href={`${KIA}/FIDS.html`}>{en ? "live flights on the Kaohsiung International Airport site (in Chinese)" : "高雄國際航空站的即時航班"}</Ext>
        {en ? "." : "。"}
      </p>
    );
  }
  const s = daySummary(flights);
  const hours = hourly(flights);
  const busiest = hours.reduce((a, b) => (b.dep + b.arr > a.dep + a.arr ? b : a));
  const place = (f: Flight | null) => (f ? (en ? `${f.sched} ${f.code} (to ${placeEn(f)})` : `${f.sched} ${f.code}（往${f.place}）`) : "–");
  const placeOf = zhPlaceToEn(flights);

  return (
    <>
      <p className="text-xs text-(--muted) font-mono mb-6">
        {en ? `Now ${nowHm} (Taiwan time) · Data updated ${twClock(khh.at)}` : `現在 ${nowHm}（台灣時間）· 資料更新 ${twClock(khh.at)}`}
        {khh.stale && <span className="text-(--warn)">{en ? ` (the airport data could not be refreshed; this was fetched at ${twClock(khh.at)})` : `（機場資料暫時讀不到最新的，這是 ${twClock(khh.at)} 抓到的）`}</span>}
      </p>

      <TodaySummary flights={flights} at={khh.at} locale={locale} />
      <Suspense fallback={<WeatherFallback locale={locale} />}>
        <WeatherNow locale={locale} />
      </Suspense>

      <TimeLegend locale={locale} className="mb-4 max-w-2xl" />
      <div className="mb-8 max-w-2xl">
        <Tabs
          label={en ? "Kaohsiung Airport departures and arrivals, next hour" : "小港機場接下來一小時的出發與抵達"}
          items={[
            { key: "dep", label: en ? "Departures" : "出發", labelEn: "Departures", panel: <SoonTable en={en} dir="dep" soon={nextHour(flights, nowHm, "dep")} /> },
            { key: "arr", label: en ? "Arrivals" : "抵達", labelEn: "Arrivals", panel: <SoonTable en={en} dir="arr" soon={nextHour(flights, nowHm, "arr")} /> },
          ]}
        />
      </div>

      <p className="text-[15px] sm:text-sm font-light text-(--text) leading-relaxed mb-3">
        {en ? "Today Kaohsiung Airport has " : "今天小港機場表定出發 "}
        <span className="font-mono">{s.dep}</span>
        {en ? " scheduled departures and " : " 班、抵達 "}
        <span className="font-mono">{s.arr}</span>
        {en ? ` arrivals (${s.intl} international, ${s.dom} domestic). First departure ${place(s.firstDep)}, last departure ${place(s.lastDep)}.` : ` 班（國際線 ${s.intl}、國內線 ${s.dom}）。第一班出發 ${place(s.firstDep)}，最後一班 ${place(s.lastDep)}。`}
      </p>
      <p className="mb-14">
        <Link href={localeHref(locale, "/airports")} className="inline-block py-3 -my-3 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
          {en ? "All of today's flights (with gates, and Fukuoka Airport) →" : "今天全部航班（含登機門、福岡空港）→"}
        </Link>
      </p>

      <section className="mb-14" id="search">
        <SectionHeading as="h2" en={en ? undefined : "Search"}>
          {en ? "All of today's flights" : "今天全部航班・查航班號或目的地"}
        </SectionHeading>
        <KhhFlightSearch en={en} rows={searchRows(flights, en)} />
      </section>

      <section className="mb-14">
        <SectionHeading as="h2" en={en ? undefined : "Today by hour"}>
          {en ? "Today's rhythm of takeoffs and landings" : "今天的起降節奏"}
        </SectionHeading>
        <p className="text-sm font-light text-(--text) mb-4">
          {en
            ? `Flights per hour (by scheduled time, departures plus arrivals). Today's busiest hour is ${pad(busiest.hour)}:00–${pad(busiest.hour)}:59, with ${busiest.dep + busiest.arr} flights.`
            : `每小時幾班（依表定時間，出發＋抵達）。今天最忙的是 ${pad(busiest.hour)}:00–${pad(busiest.hour)}:59，共 ${busiest.dep + busiest.arr} 班。`}
        </p>
        <BarChart
          label={en ? `Flights per hour at Kaohsiung Airport today, with a peak of ${busiest.dep + busiest.arr} at ${pad(busiest.hour)}:00` : `小港機場今天每小時起降班次，最多 ${busiest.dep + busiest.arr} 班在 ${busiest.hour} 點`}
          bars={hours.map((h) => ({ key: String(h.hour), value: h.dep + h.arr, title: en ? `${pad(h.hour)}:00: ${h.dep} departures, ${h.arr} arrivals` : `${pad(h.hour)} 點：出發 ${h.dep}、抵達 ${h.arr}` }))}
          caption={["00", "06", "12", "18", "23"].map((t) => <span key={t}>{t}</span>)}
          height="h-28 sm:h-36"
          valueLabels
        />
      </section>

      {routes.rows.length > 0 && (
        <section className="mb-14">
          <SectionHeading as="h2" en={en ? undefined : "Routes"}>
            {en ? "Most frequent destinations" : "常飛航點"}
          </SectionHeading>
          <p className="text-sm font-light text-(--text) mb-4">
            {en
              ? `${routes.basis.kind === "days" ? `Average departures per day from Kaohsiung over the last ${routes.basis.days} days` : "Departures from Kaohsiung today"}, ${routes.places} destinations in all; the top ${routes.rows.length}:`
              : `${routes.basis.kind === "days" ? `近 ${routes.basis.days} 天平均每天從小港出發幾班` : "今天從小港出發幾班"}，共 ${routes.places} 個航點；前 ${routes.rows.length} 名：`}
          </p>
          <SortableList
            ordered
            id="sortroutes"
            locale={en ? "en" : "zh-Hant"}
            options={ROUTE_SORT(en)}
            defaultSort={{ key: "perDay", dir: "desc" }}
            className="grid sm:grid-cols-2 gap-x-10 border-t border-(--border)"
            itemClassName="flex items-baseline gap-3 py-2.5 border-b border-(--border) text-sm font-light"
            items={routes.rows.map((r, i) => ({
              id: r.place,
              values: { perDay: r.perDay },
              node: (
                <>
                  <span className="w-5 text-[11px] text-(--muted) font-mono">{i + 1}</span>
                  <span className="text-(--text)">{en ? placeOf(r.place) : r.place}</span>
                  {r.intl === false && <span className="text-[11px] text-(--muted)">{en ? "Domestic" : "國內"}</span>}
                  <span className="ml-auto font-mono text-(--text)">{en ? (routes.basis.kind === "days" ? `${r.perDay} / day` : `${r.perDay} flights`) : routes.basis.kind === "days" ? `每天 ${r.perDay} 班` : `${r.perDay} 班`}</span>
                </>
              ),
            }))}
          />
          <p className="mt-3 text-xs text-(--muted) font-light">{en ? "The airport website only shows today's board; the averages are calculated from what this site recorded itself every 20 minutes; codeshares (the same flight under different codes) are not counted twice." : "機場網站只給今天的看板，平均是這個網站每 20 分鐘自己記下來算的；聯營（同一班不同代碼）不重複算。"}</p>
        </section>
      )}

      {delays.days >= 7 && delays.flights > 0 && (
        <section className="mb-14">
          <SectionHeading as="h2" en={en ? undefined : "On-time"}>
            {en ? "On-time rate" : "準點率"}
          </SectionHeading>
          <p className="text-sm font-light text-(--text)">
            {en ? `Over the last ${delays.days} days, ${nf.format(delays.flights)} completed flights: on-time rate ` : `近 ${delays.days} 天、${nf.format(delays.flights)} 班已結束的航班：準點率 `}
            <span className="font-mono text-(--accent)">{delays.onTimePct ?? "–"}%</span>
            {en ? " (up to 15 minutes late counts as on time)" : "（晚 15 分鐘以內算準點）"}
            {delays.cancelled > 0 && (en ? `, ${delays.cancelled} cancelled` : `，取消 ${delays.cancelled} 班`)}
            {en ? ". Which flights are delayed most often is in the " : "。哪幾班最常延誤，在 "}
            <Link href={localeHref(locale, "/airports")} className={textLink}>
              {en ? "delay statistics on the airport boards page" : "機場時刻表的延誤統計"}
            </Link>
            {en ? "." : "。"}
          </p>
        </section>
      )}
    </>
  );
}

/** 現在高雄上空：自家雷達公開的「現在幾架」，沒有位置、沒有識別碼 */
async function RadarNow({ en }: { en: boolean }) {
  await connection();
  const r = loadRadar();
  if (!r.configured) return null;
  return (
    <p className="text-sm font-light text-(--text) mb-4">
      {r.online ? (
        <>
          {en ? "This site's own ADS-B receiver is picking up signals from " : "這個網站自己架的 ADS-B 接收器，現在收到 "}
          <span className="font-mono text-(--accent)">{r.aircraftNow ?? 0}</span>
          {en ? " aircraft right now" : " 架飛機的訊號"}
          {r.today ? (en ? `, ${nf.format(r.today.unique)} so far today` : `，今天累計 ${nf.format(r.today.unique)} 架`) : ""}
          {en ? "." : "。"}
        </>
      ) : (
        <>{en ? "This site's own ADS-B receiver is offline for now." : "這個網站自己架的 ADS-B 接收器暫時離線。"}</>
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

export default function KhhFlightsView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const caa = aviation.airports[aviation.caa.period]?.find((a) => a.name.includes("高雄"));
  const ym = en ? `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][Number(aviation.caa.period.slice(5)) - 1]} ${aviation.caa.period.slice(0, 4)}` : `${aviation.caa.period.slice(0, 4)} 年 ${Number(aviation.caa.period.slice(5))} 月`;
  return (
    <PageShell
      locale={locale}
      backHref={localeHref(locale, "/airports")}
      backLabel={en ? "Back to airport boards" : "返回機場時刻表"}
      eyebrow="Kaohsiung Airport · KHH"
      title={en ? "Kaohsiung Airport (KHH) flight status" : <DotList items={["小港機場航班動態", "KHH Flights"]} />}
      intro={
        en
          ? "Kaohsiung International Airport (KHH / RCKH) today: how many flights were on time, delayed or cancelled so far, the next hour of departures and arrivals, and whether the weather may affect them. Updated every 3 minutes."
          : "高雄國際機場（小港機場，KHH／RCKH）今天準點、延誤、取消各幾班，接下來一小時的出發與抵達，以及現在的天氣會不會影響起降。每 3 分鐘更新。"
      }
    >
      <JsonLd data={en ? { ...AIRPORT_LD, name: "Kaohsiung Airport (KHH) flight status", url: `${SITE_URL}/en${PATH}`, inLanguage: "en", about: { ...AIRPORT_LD.about, address: { "@type": "PostalAddress", addressLocality: "Xiaogang District, Kaohsiung", addressCountry: "TW" } } } : AIRPORT_LD} />
      <JsonLd
        data={
          en
            ? breadcrumbLd([
                { name: "Home", path: "/en" },
                { name: "Flight Log", path: "/en/flights" },
                { name: "Airport Boards", path: "/en/airports" },
                { name: "Kaohsiung Airport flight status", path: `/en${PATH}` },
              ])
            : breadcrumbLd([
                { name: "首頁", path: "" },
                { name: "飛行紀錄", path: "/flights" },
                { name: "機場時刻表", path: "/airports" },
                { name: "小港機場航班動態", path: PATH },
              ])
        }
      />
      <AutoRefresh everyMs={3 * 60_000} />

      <Suspense fallback={<LoadingBlock label={en ? "Loading Kaohsiung Airport flights…" : "讀取小港機場航班中…"} minHeight={900} />}>
        <LiveFlights locale={locale} />
      </Suspense>

      <section className="mb-14">
        <SectionHeading as="h2" en={en ? undefined : "Above Kaohsiung"}>
          {en ? "Above Kaohsiung now" : "現在高雄上空"}
        </SectionHeading>
        <Suspense fallback={<p className="text-sm text-(--muted) font-light mb-4">{en ? "Loading…" : "讀取中…"}</p>}>
          <RadarNow en={en} />
        </Suspense>
        <Link href={localeHref(locale, "/radar")} className="inline-block py-3 -my-3 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
          {en ? "Home radar: aircraft now, today's airlines and aircraft types →" : "自家雷達：現在幾架、今天的航空公司與機型 →"}
        </Link>
      </section>

      <section className="mb-14">
        <SectionHeading as="h2" en={en ? undefined : "Terminals & access"}>
          {en ? "Terminals & access" : "航廈與交通"}
        </SectionHeading>
        <BulletList
          items={
            en
              ? [
                  <>
                    Kaohsiung MRT Red Line R4, Kaohsiung International Airport Station: Exit 2 leads to the domestic terminal and Exit 6 to the international terminal. <Source href={`${KIA}/TRANS.html#mrt`}>Kaohsiung International Airport, transport (in Chinese)</Source>
                  </>,
                  <>
                    The domestic and international terminals are two separate buildings; from the left of the domestic terminal entrance you can walk to the international terminal, and the car rental center is between the two. <Source href={`${KIA}/TRANS.html`}>Transport (in Chinese)</Source>
                  </>,
                  <>
                    Taxis queue at the arrivals exits on the first floor of both terminals and charge by meter, with a 50 NT$ service fee added for the international terminal. <Source href={`${KIA}/TRANS.html#taxi`}>Transport, taxis (in Chinese)</Source>
                  </>,
                  <>
                    Intercity buses: 9117, 9117A and 9117B to Kenting and Fangliao, and 111 to Tainan. <Source href={`${KIA}/TRANS.html#intercity`}>Transport, intercity buses (in Chinese)</Source>
                  </>,
                  <>
                    Three car parks, open 24 hours; the first 30 minutes are free for small cars. <Source href={`${KIA}/TRANS.html#parking`}>Transport, car parks (in Chinese)</Source>
                  </>,
                  <>
                    The airport asks passengers to arrive at the boarding area 40 minutes before departure. <Source href={`${KIA}/FACNSER.html#deparr`}>Kaohsiung International Airport, facilities and services (in Chinese)</Source>
                  </>,
                ]
              : [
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
                ]
          }
        />
      </section>

      <section className="mb-14">
        <SectionHeading as="h2" en={en ? undefined : "Airport facts"}>
          {en ? "Airport facts" : "機場資料"}
        </SectionHeading>
        <BulletList
          items={[
            en ? (
              <>Airport codes: IATA KHH, ICAO RCKH; one runway, 09/27, about 3,150 m (10,335 ft) long. <Source href="https://ourairports.com/airports/RCKH/">OurAirports</Source></>
            ) : (
              <>機場代碼：IATA KHH、ICAO RCKH；一條跑道 09／27，長約 3,150 公尺（10,335 呎）。<Source href="https://ourairports.com/airports/RCKH/">OurAirports</Source></>
            ),
            ...(caa
              ? [
                  en ? (
                    <>
                      {ym}: {nf.format(caa.flights)} takeoffs and landings, {nf.format(caa.total)} passengers ({nf.format(caa.intl)} international, {nf.format(caa.cross)} cross-strait, {nf.format(caa.domestic)} domestic).
                      <Source href={aviation.caa.url}>Civil Aeronautics Administration, Taiwan (in Chinese)</Source>
                    </>
                  ) : (
                    <>
                      {ym}：起降 {nf.format(caa.flights)} 架次、旅客 {nf.format(caa.total)} 人次（國際線 {nf.format(caa.intl)}、兩岸 {nf.format(caa.cross)}、國內線 {nf.format(caa.domestic)}）。
                      <Source href={aviation.caa.url}>交通部民用航空局</Source>
                    </>
                  ),
                ]
              : []),
          ]}
        />
        <p className="mt-4">
          <Link href={localeHref(locale, "/tools/air-travel-stats")} className="inline-block py-3 -my-3 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
            {en ? "Taiwan–Japan air passenger statistics: Kaohsiung compared with other airports (in Chinese) →" : "台日航空旅客統計：高雄機場跟其他機場比 →"}
          </Link>
        </p>
      </section>

      <section>
        <SectionHeading as="h2" en={en ? undefined : "Data"}>
          {en ? "Data sources" : "資料來源"}
        </SectionHeading>
        <ul className="text-xs text-(--muted) font-light leading-relaxed space-y-1.5">
          <li>
            {en ? "Flights: open government data from " : "航班："}
            <Ext href={`${KIA}/FIDS.html`}>{en ? "Kaohsiung International Airport" : "高雄國際航空站"}</Ext>
            {en
              ? " (live international and domestic flights), fetched by the server every 3 minutes; when the airport site cannot be read, the last data is shown."
              : "的政府開放資料（國際線、國內線即時航班），伺服器每 3 分鐘抓一次；機場網站讀不到時顯示上一次的資料。"}
          </li>
          <li>{en ? "All times are Taiwan time. Delays and cancellations are as announced by the airline and the airport." : "時間都是台灣時間。延誤、取消以航空公司與機場公告為準。"}</li>
          <li>{en ? "Frequent destinations and on-time rate: since 2026-11-25 this site has recorded the Kaohsiung board every 20 minutes; the airport publishes no such data." : "常飛航點、準點率：這個網站從 2026-11-25 起每 20 分鐘記一次小港的看板，官方沒有這份資料。"}</li>
        </ul>
        <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3">
          <Link href={localeHref(locale, "/tools/taiwan-fukuoka")} className="inline-block py-3 -my-3 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
            {en ? "Taiwan ⇄ Fukuoka direct flights (in Chinese) →" : "台灣 ⇄ 福岡直飛 →"}
          </Link>
          <Link href={localeHref(locale, "/tools/airport-distance/khh-fuk" as Route)} className="inline-block py-3 -my-3 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
            {en ? "How far and how long from Kaohsiung to Fukuoka (in Chinese) →" : "高雄飛福岡多遠、飛多久 →"}
          </Link>
        </div>
      </section>
      <ToolFaq href="/airports/khh" locale={locale} items={khhFaq(locale)} />
    </PageShell>
  );
}
