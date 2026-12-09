import type { Route } from "next";
import Link from "next/link";
import { Suspense } from "react";
import PageShell from "@/shared/layout/PageShell";
import AirportDistance from "@/features/airport-distance/components/AirportDistance";
import FlightTimeCalc from "@/features/airport-distance/components/FlightTimeCalc";
import AdvancedDetails from "@/shared/tool-kit/AdvancedDetails";
import ArrivalQuick from "@/features/airport-distance/components/ArrivalQuick";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { AIRPORTS } from "@/features/travel/lib/flights";
import { destinationsOf, DESTINATIONS, ORIGINS, routeInfo, routeSlug } from "@/features/airport-distance/lib/popular-routes";
import { hm } from "@/features/airport-distance/lib/flight-calc";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）
// 機場距離／航程（TODO J5，2026-11-24）。我飛過的機場用中文名（features/travel/lib/flights.ts），其他用 OurAirports 的英文城市名（英文版全部用 OurAirports 的英文名）
// 2026-11-30 併進「航班時差換算」（使用者選了「航班時間合成一個」）：兩個都在算飛多久、幾點到。計算機放在 #arrival，
// 網址參數加 t 前綴（tfrom、tdep…），不跟上面機場代碼的 from／to 打架；/tools/flight-time 由 app/tools/flight-time/route.ts 轉過來（舊參數改成 t*）
const zhNames = Object.fromEntries(Object.entries(AIRPORTS).map(([code, a]) => [code, a.name]));
// 「幾點到」快速換算用的機場清單：台灣 5 個＋日本 17 個（跟熱門航線頁同一份），台灣 UTC+8、日本 UTC+9
const quickAirports = [...ORIGINS.map((o) => ({ ...o, utc: 8 as const })), ...DESTINATIONS.map((d) => ({ ...d, utc: 9 as const }))].map(({ code, label, labelEn, lat, lon, utc }) => ({ code, label, labelEn, lat, lon, utc }));
const nf = new Intl.NumberFormat("en-US");
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function AirportDistanceView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Airport Distance"
      title={en ? "Airport Distance & Arrival Time" : <>機場距離・抵達時間</>}
      intro={
        en
          ? "Enter two 3-letter airport codes to get the great-circle distance (the shortest path over the Earth's surface) and a rough flight time; below, convert local times to work out when you land. The page URL remembers your route."
          : "輸入兩個三碼機場代碼，算出兩地的大圓距離（地球表面最短的路線）跟大概要飛多久；下面再用當地時間換算幾點到。網址會記住你查的航線。"
      }
    >
      <ToolJsonLd href="/tools/airport-distance" locale={locale} />
      <Suspense fallback={<div className="min-h-[400px] sm:min-h-[280px]" />}>
        <AirportDistance zh={en ? {} : zhNames} locale={locale} />
      </Suspense>
      {/* 幾點到（2026-12-02）：搜「台灣 10 點起飛 日本幾點到」的人第一眼就要看到答案 */}
      <section id="arrive-quick" className="mt-16 scroll-mt-24">
        <h2 className="mb-2 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{en ? "What time do I land?" : "幾點到 · What time do I land?"}</h2>
        <p className="mb-6 text-sm font-light text-(--muted) leading-relaxed">
          {en
            ? "Pick the airports and the local departure time, and get the local arrival time (time difference and next-day flag included). Flight time is estimated; the airline's timetable is what counts."
            : "選出發與目的地機場、輸入起飛時間，直接看抵達當地幾點（含時差、有沒有跨日）。飛行時間是估算，實際以航空公司時刻表為準。"}
        </p>
        <Suspense fallback={<div className="min-h-[300px]" />}>
          <ArrivalQuick airports={quickAirports} locale={locale} />
        </Suspense>
      </section>
      {/* 抵達時間（原 /tools/flight-time）：預設收起（包 E，2026-12-03），網址帶 t* 參數或 #arrival 時自動展開 */}
      <AdvancedDetails id="arrival" title={en ? "Arrival time" : "抵達時間 · Arrival time"} hint={en ? "Advanced: work out arrival time or real flight length from two local times" : "進階：用起降當地時間反推實際飛多久"}>
        <p className="mb-6 text-sm font-light text-(--muted) leading-relaxed">
          {en
            ? "Times on a ticket are all local times: add the flight time to the local departure time to see when and on which day you land, or enter both times to work out how long the flight really was."
            : "機票上的時間都是當地時間：起飛當地時間加上飛行時間，換算降落地幾點到、隔不隔天；或輸入起降時間，反推實際飛了多久。"}
        </p>
        <Suspense fallback={<div className="min-h-[360px]" />}>
          <FlightTimeCalc prefix="t" locale={locale} />
        </Suspense>
      </AdvancedDetails>
      {/* 台灣各機場 → 日本總表（2026-12-02 流量第二輪）：接「台灣到東京距離」「台灣飛大阪要多久」這種泛指台灣的搜尋。
          手機一個目的地一張卡、卡裡一個機場一列（不用寬表格），每列連到那條航線頁；數字跟航線頁同一份 routeInfo() */}
      <section id="taiwan-to-japan" className="mt-16 scroll-mt-24">
        <h2 className="mb-2 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{en ? "Taiwan to Japan: distance & flight time" : "台灣飛日本多久・距離 · Taiwan to Japan"}</h2>
        <p className="mb-6 text-sm font-light text-(--muted) leading-relaxed">
          {en
            ? "Straight-line distance and a rough flight time from every Taiwan airport to the seven most popular Japanese airports. Tap a row for that route."
            : "台灣各機場飛日本 7 個熱門機場的直線距離與粗估飛行時間，點一列看那條航線。「台灣到東京」可能是成田或羽田，兩個都列出來。"}
        </p>
        <ul className="grid gap-4 sm:grid-cols-2">
          {DESTINATIONS.filter((d) => !d.only).map((d) => (
            <li key={d.code} className="rounded-sm border border-(--border) px-4 py-3">
              <p className="text-sm font-normal text-(--text)">
                {en ? d.labelEn : d.label} <span className="font-mono text-xs text-(--muted)">{d.code}</span>
              </p>
              <ul className="mt-1 divide-y divide-(--border)">
                {ORIGINS.map((o) => {
                  const r = routeInfo(routeSlug(o.code, d.code))!;
                  return (
                    <li key={o.code}>
                      <Link
                        href={toolPath(locale, `/tools/airport-distance/${r.slug}`) as Route}
                        className="flex min-h-11 items-baseline justify-between gap-3 py-2.5 text-sm font-light text-(--text) hover:text-(--accent) transition-colors"
                      >
                        <span>{en ? o.labelEn : o.label}</span>
                        <span className="shrink-0 font-mono text-xs text-(--muted)">
                          {nf.format(Math.round(r.km / 10) * 10)} km · {en ? hm(r.hours, "en") : hm(r.hours)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      </section>
      {/* 熱門航線（TODO V3）：每條一頁，第一句就是答案；主工具頁列出來讓人（跟 Google）找得到 */}
      <section className="mt-16">
        <h2 className="mb-4 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{en ? "Popular routes" : "熱門航線 · Popular routes"}</h2>
        <div className="space-y-4">
          {ORIGINS.map((o) => (
            <div key={o.code}>
              <p className="text-sm font-light text-(--text) mb-1">{en ? `${o.labelEn} →` : `${o.label} →`}</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-0.5">
                {destinationsOf(o).map((d) => (
                  <li key={d.code}>
                    <Link
                      href={toolPath(locale, `/tools/airport-distance/${routeSlug(o.code, d.code)}`) as Route}
                      className="inline-block py-1.5 text-sm font-light text-(--muted) hover:text-(--accent) transition-colors"
                    >
                      {en ? d.labelEn : d.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      {/* 從台灣各機場直飛日本總表（2026-12-02） */}
      <section className="mt-16">
        <h2 className="mb-2 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{en ? "Direct flights to Japan" : "直飛日本有哪些 · Direct flights"}</h2>
        <ul className="flex flex-wrap gap-x-5 gap-y-0.5">
          {ORIGINS.map((o) => (
            <li key={o.code}>
              <Link href={toolPath(locale, `/tools/direct-flights-japan/${o.code.toLowerCase()}`) as Route} className="inline-block py-1.5 text-sm font-light text-(--text) hover:text-(--accent) transition-colors">
                {en ? `From ${o.labelEn}` : `${o.label}直飛日本`}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <ToolFaq href="/tools/airport-distance" locale={locale} />
      <ToolNote locale={locale}>
        {en ? (
          <>
            <p>
              Airport coordinates come from OurAirports (public-domain open data) and include only large and medium airports with scheduled service. Distance is a spherical approximation;
              flight time is a rough estimate at 800 km/h plus 30 minutes for takeoff and landing, and real flights differ quite a bit with wind and routing (flying east is usually faster).
            </p>
            <p>
              Arrival times use the browser&apos;s built-in IANA time zone data, so daylight saving in the US, Europe and Australia is applied by date; Taiwan, Japan and Korea have none.
            </p>
            <p>
              The routes I have flown myself are drawn on{" "}
              <Link href="/flights" className={link}>
                my flight log
              </Link>{" "}
              (in Chinese).
            </p>
          </>
        ) : (
          <>
            <p>
              機場座標來自 OurAirports（公共領域的開放資料），只收有定期航班的大、中型機場。距離是球面近似；
              飛行時間用 800 km/h 加 30 分鐘起降粗估，實際會因為風向、航路差不少（往東飛通常比較快）。
            </p>
            <p>
              抵達時間的時區用瀏覽器內建的 IANA 時區資料，美國、歐洲、澳洲的夏令時間會依日期自動換算；台灣、日本、韓國沒有夏令時間。
            </p>
            <p>
              我自己搭過的航線畫在{" "}
              <Link href="/flights" className={link}>
                飛行紀錄
              </Link>
              。
            </p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
