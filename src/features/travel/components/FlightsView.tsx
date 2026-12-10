import type { Route as AppRoute } from "next";
import Link from "next/link";
import DotList from "@/shared/ui/DotList";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import { BedIcon, CalendarClockIcon, GlobeIcon, PlaneDepartureIcon } from "@/shared/ui/icons";
import RouteMap from "@/features/travel/components/RouteMap";
import RadarStatus from "@/features/radar/components/RadarStatus";
import { AIRLINES, AIRPORTS, MOON_DISTANCE_KM, airportsByCountry, flightStats, routes, type Route } from "@/features/travel/lib/flights";
import { airlineName, airportName, countryName } from "@/features/travel/lib/travel-en";
import { AIRCRAFT_CHECKED, formatFlightCode } from "@/features/travel/lib/aircraft";
import { nf } from "@/shared/format";
import JsonLd from "@/shared/ui/JsonLd";
import { breadcrumbLd } from "@/shared/site/json-ld";
import { localeHref, type Locale } from "@/shared/i18n/config";

// /flights 跟 /en/flights 共用的畫面（2026-12-02）。metadata 在各自的 page.tsx。
// 個人資料只翻譯現有內容：一樣只有航班代碼＋起降機場，不記日期（flights.ts 開頭的隱私規則）。

const LINKS: [AppRoute, string, string][] = [
  ["/travel", "在地球上看 →", "See it on the globe →"],
  ["/airports", "小港・福岡機場時刻表 →", "Kaohsiung & Fukuoka airport timetables →"],
  ["/airports/khh", "小港機場航班動態 →", "Kaohsiung airport live flights →"],
];

const LINK_ICONS: Record<string, typeof GlobeIcon> = { "/travel": GlobeIcon, "/airports": CalendarClockIcon, "/airports/khh": PlaneDepartureIcon };

const TOP_ROUTES = 10; // 預設只列最常飛的前 10 條，其餘收在 <details>

function RouteList({ items, locale }: { items: Route[]; locale: Locale }) {
  return (
    <ul className="divide-y divide-(--border) border-y border-(--border)">
      {items.map((r) => (
        <li key={`${r.a}-${r.b}`} id={`${r.a}-${r.b}`.toLowerCase()} className="scroll-mt-24 py-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-[15px] sm:text-sm text-(--text) font-light">
            {airportName(r.a, locale)} ↔ {airportName(r.b, locale)}
          </span>
          <span className="text-xs text-(--muted) font-mono">
            {r.a}–{r.b} · {nf.format(r.km)} km{r.count > 1 ? ` · ×${r.count}` : ""}
          </span>
          <DotList items={r.codes.map(formatFlightCode)} className="basis-full text-xs text-(--muted) font-mono [--dot-gap:1em] sm:[--dot-gap:1.6em]" />
        </li>
      ))}
    </ul>
  );
}

export default function FlightsView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const stats = flightStats();
  const allRoutes = routes();
  const usRoutes = allRoutes.filter((r) => AIRPORTS[r.a].country === "美國" || AIRPORTS[r.b].country === "美國");

  return (
    <PageShell
      locale={locale}
      eyebrow="Flight Log"
      title={en ? "Flight Log" : <DotList items={["飛行紀錄", "Flight Log"]} />}
      intro={
        <>
          {en
            ? "An aviation fan's notebook: the routes, airports and airlines I have flown. Only flight codes and the airports of departure and arrival are recorded, never dates."
            : "航迷小筆記：搭過的航線、機場跟航空公司。只記航班代碼跟起降機場，不記日期。"}
          {/* 三個連結用「·」隔開、各自不斷行（2026-12-07 Gemini 截圖：原本黏成一串，手機還在詞中間斷行）；DotList 讓「·」換行時不掛在行尾 */}
          <span className="mt-2 block">
            <DotList
              items={LINKS.map(([href, zh, enText]) => {
                const Icon = LINK_ICONS[href];
                return (
                <Link key={href} href={localeHref(locale, href)} className="whitespace-nowrap text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                  {Icon ? <Icon size={14} className="inline-block align-[-2px] mr-1" /> : null}
                  {en ? enText : zh}
                </Link>
                );
              })}
            />
          </span>
        </>
      }
    >
      <JsonLd data={en ? breadcrumbLd([{ name: "Home", path: "/en" }, { name: "Flight Log", path: "/en/flights" }]) : breadcrumbLd([{ name: "首頁", path: "" }, { name: "飛行紀錄", path: "/flights" }])} />
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden mb-3">
        {[
          [nf.format(stats.flights), en ? "Flights" : "航班 · Flights"],
          [nf.format(stats.airports), en ? "Airports" : "機場 · Airports"],
          [nf.format(stats.airlines.length), en ? "Airlines" : "航空公司 · Airlines"],
          [`${nf.format(stats.km)} km`, en ? `about ${stats.earthLaps.toFixed(1)}× around the Earth` : `約繞地球 ${stats.earthLaps.toFixed(1)} 圈`],
        ].map(([value, label]) => (
          <div key={label} className="bg-(--bg) px-4 py-4 flex flex-col-reverse">
            <dt className="text-xs text-(--muted) font-mono tracking-wide">
              <DotList items={label.split(" · ")} />
            </dt>
            <dd className="text-xl font-light text-(--text) font-mono mb-1">{value}</dd>
          </div>
        ))}
      </dl>
      {/* 趣味換算（TODO B6）：地月平均距離 384,400 km */}
      <p className="text-xs text-(--muted) font-light mb-12">
        {en ? "Altogether that is about " : "加起來大約是地球到月球距離的 "}
        {Math.round(stats.moonShare * 100)}%
        {en ? " of the distance from the Earth to the Moon" : ""}
        {en
          ? stats.km < MOON_DISTANCE_KM ? `: another ${nf.format(MOON_DISTANCE_KM - stats.km)} km and I would be there.` : ", so I could already fly to the Moon."
          : stats.km < MOON_DISTANCE_KM ? `——再飛 ${nf.format(MOON_DISTANCE_KM - stats.km)} km 就到了。` : "，已經可以飛到月球了。"}
      </p>

      <section className="mb-12">
        <SectionHeading>{en ? "Route Map" : "航線圖 · Route Map"}</SectionHeading>
        <div className="border border-(--border) rounded-sm bg-(--surface) p-3 sm:p-5">
          <RouteMap locale={locale} />
        </div>
        {usRoutes.length > 0 && (
          <p className="text-xs text-(--muted) font-light mt-3">
            {en ? "Not drawn on the map: " : "圖上沒畫的："}
            {usRoutes.map((r) => `${airportName(r.a, locale)} ↔ ${airportName(r.b, locale)}`).join(en ? ", " : "、")}
            {en ? " (United States, too far)" : "（美國，距離太遠）"}
          </p>
        )}
      </section>

      <section className="mb-12">
        <SectionHeading>{en ? "Routes" : "航線 · Routes"}</SectionHeading>
        {/* 機型的說明統一寫一次（2026-12-01）：原本每個班號後面各掛「（通常）」，填到 36 個之後整頁都是這兩個字 */}
        <p className="text-xs text-(--muted) font-light leading-relaxed mb-4">
          {en
            ? `The aircraft type in brackets after a flight number is the type that flight number has recently been flying (checked against Flightradar24's last 7 days in ${AIRCRAFT_CHECKED.slice(0, 7)}), not necessarily the one I took. Flight numbers whose type changes often, or that are not flying now, are left unmarked.`
            : `班號後面括號裡是機型：那個班號最近實際在飛的機型（${AIRCRAFT_CHECKED.slice(0, 7).replace("-", " 年 ")} 月查 Flightradar24 近 7 天的紀錄），不一定是我搭的那一班。機型常換、或現在沒在飛的班號不標。`}
        </p>
        <RouteList items={allRoutes.slice(0, TOP_ROUTES)} locale={locale} />
        {allRoutes.length > TOP_ROUTES && (
          // 原生 <details>：零 JS、鍵盤可操作；::details-content 的展開動畫沿用 globals.css
          <details className="group">
            <summary className="cursor-pointer list-none py-3.5 text-xs text-(--muted) hover:text-(--accent) transition-colors font-mono">
              <span className="group-open:hidden">{en ? `+ ${allRoutes.length - TOP_ROUTES} more routes` : `＋ 其他 ${allRoutes.length - TOP_ROUTES} 條航線 · More`}</span>
              <span className="hidden group-open:inline">{en ? "− Less" : "－ 收起 · Less"}</span>
            </summary>
            <RouteList items={allRoutes.slice(TOP_ROUTES)} locale={locale} />
          </details>
        )}
      </section>

      {/* 自家雷達：2026-11-21 從最下面搬到最上面（使用者：「FR24 自架站點是一個特色」）；
          2026-12-07（U3）航線圖才是這頁的主角：雷達縮成一行即時狀態，放在航線列表之後，完整數字在 /radar */}
      <RadarStatus className="mb-12" />

      <section className="mb-12">
        <SectionHeading>{en ? "Airports" : "機場 · Airports"}</SectionHeading>
        <div className="space-y-4">
          {airportsByCountry().map(([country, codes]) => (
            <div key={country} className="grid grid-cols-[4.5rem_1fr] gap-3">
              <p className="text-xs text-(--muted) pt-0.5">{countryName(country, locale)}</p>
              <p className="text-[15px] sm:text-sm text-(--text) font-light leading-relaxed">
                {codes.map((c) => (
                  <span key={c} className="inline-block mr-3">
                    {airportName(c, locale)}
                    <span className="text-xs text-(--muted) font-mono ml-1">{c}</span>
                  </span>
                ))}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <SectionHeading>{en ? "Airlines" : "航空公司 · Airlines"}</SectionHeading>
        <ul className="grid sm:grid-cols-2 gap-x-8">
          {stats.airlines.map(([code, n]) => (
            <li key={code} className="flex items-baseline justify-between gap-3 py-2 border-b border-(--border)">
              <span className="text-[15px] sm:text-sm text-(--text) font-light">{airlineName(code, AIRLINES, locale)}</span>
              <span className="text-xs text-(--muted) font-mono shrink-0">{code} · {n}</span>
            </li>
          ))}
        </ul>
      </section>

      <Link href={localeHref(locale, "/hotels")} className="inline-block mt-12 py-3.5 -my-3.5 text-xs text-(--muted) hover:text-(--accent) transition-colors font-mono tracking-wide">
        <BedIcon size={14} className="inline-block align-[-2px] mr-1.5" />
        {en ? "Hotel Log →" : "住宿紀錄 · Hotel Log →"}
      </Link>
    </PageShell>
  );
}
