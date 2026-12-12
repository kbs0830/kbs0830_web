import { Suspense } from "react";
import TimeLegend from "@/features/airports/components/TimeLegend";
import DotList from "@/shared/ui/DotList";
import { connection } from "next/server";
import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import PlaceName, { placeKeepClass } from "@/shared/ui/PlaceName";
import Tabs from "@/shared/ui/Tabs";
import AutoRefresh from "@/shared/tool-kit/AutoRefresh";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import { getBoards, khhFuk, upcoming, type Flight } from "@/features/airports/lib/airport-board";
import { noteEn, placeEn, statusEn, zhPlaceToEn } from "@/features/airports/lib/airport-en";
import { summarizeDelays } from "@/features/airports/lib/airport-delays";
import { readDelays } from "@/features/airports/lib/airport-delay-recorder";
import { nf, zoneClock } from "@/shared/format";
import JsonLd from "@/shared/ui/JsonLd";
import { breadcrumbLd, webApplicationLd } from "@/shared/site/json-ld";
import { localeHref, type Locale } from "@/shared/i18n/config";

// /airports 跟 /en/airports 共用的畫面（2026-12-02）。metadata 在各自的 page.tsx。
// 看板資料是機場 API 給的中文／日文，英文版用 features/airports/lib/airport-en.ts 依 IATA 代碼與狀態換成英文，查不到的退回代碼。
// Cache Components：標題、說明、資料來源是 build 時畫好的外殼，看板跟延誤統計在 <LiveBoards>（先 connection() 才讀「現在」），串流補進來。

// 讀資料＋算「現在」放元件外面（元件裡呼叫 Date.now() 會被 React 的 purity 規則擋）
async function load() {
  const { khh, fuk } = await getBoards();
  const now = Date.now();
  return { khh, fuk, nowKhh: zoneClock(now, "Asia/Taipei"), nowFuk: zoneClock(now, "Asia/Tokyo"), delays: summarizeDelays(readDelays(), now) };
}

const tone = (f: Flight) =>
  f.kind === "cancelled" || f.kind === "delayed" ? "text-(--warn)" : f.kind === "active" ? "text-(--accent)" : f.kind === "done" ? "text-(--muted)" : "text-(--text)";

// stack：表格裡手機上把預計／實際時間換到第二行（2026-12-02 320px：兩個時間並排佔掉 102px，城市名被擠成「名古／屋」）
function Time({ f, stack = false }: { f: Flight; stack?: boolean }) {
  return (
    <span className="font-mono">
      <span className={f.changed ? "text-(--muted) line-through decoration-(--border)" : "text-(--text)"}>{f.sched}</span>
      {f.changed && <span className={`${stack ? "block sm:inline sm:ml-1.5" : "ml-1.5"} ${f.kind === "delayed" ? "text-(--warn)" : "text-(--text)"}`}>{f.changed}</span>}
    </span>
  );
}

function BoardTable({ flights, dir, empty, en }: { flights: Flight[]; dir: "dep" | "arr"; empty: string; en: boolean }) {
  if (!flights.length) return <p className="text-sm text-(--muted) font-light py-4">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm font-light">
        <thead>
          <tr className="text-[11px] text-(--muted) font-mono tracking-wide text-left border-b border-(--border)">
            <th className="py-2 pr-3 font-normal">{en ? "Time" : "時間"}</th>
            <th className="py-2 pr-3 font-normal">{en ? "Flight" : "航班"}</th>
            <th className="py-2 pr-3 font-normal">{en ? (dir === "dep" ? "To" : "From") : dir === "dep" ? "目的地" : "出發地"}</th>
            <th className="py-2 pr-3 font-normal">{en ? "Status" : "狀態"}</th>
            <th className="py-2 font-normal hidden sm:table-cell">{en ? "Gate" : "登機門"}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-(--border)">
          {flights.map((f) => (
            <tr key={`${f.code}-${f.sched}-${f.dir}`}>
              <td className="py-2.5 pr-3 whitespace-nowrap">
                <Time f={f} stack />
              </td>
              <td className="py-2.5 pr-3 whitespace-nowrap" title={(en ? [f.aircraft] : [f.airline, f.aircraft]).filter(Boolean).join(" · ")}>
                <span className="font-mono text-(--text)">{f.code}</span>
                {f.codeshares.length > 0 && <span className="hidden sm:block text-[11px] text-(--muted) font-mono">{f.codeshares.slice(0, 3).join(" ")}</span>}
              </td>
              {/* 目的地、狀態在手機上可以換行：機場 API 偶爾冒出沒對應到的長字串（2026-12-01「まもなく搭乗開始」），寧可折兩行也不要整張表左右捲 */}
              {/* 2026-12-02 320px「名古／屋」「札幌／新千／歲」：城市名 break-keep＋斜線後才折（PlaceName） */}
              <td className={`py-2.5 pr-3 text-(--text) sm:whitespace-nowrap ${placeKeepClass(en ? placeEn(f) : f.place)}`}>
                <PlaceName place={en ? placeEn(f) : f.place} />
                {!f.intl && <span className="hidden sm:inline ml-1.5 text-[11px] text-(--muted)">{en ? "Domestic" : "國內"}</span>}
              </td>
              {/* 對照過的中文狀態（2～5 個字）break-keep：360px 寬時「已起／飛」「登機／中」被拆成兩行；
                  沒對照到、原樣顯示的日文（有假名）照舊可以斷，不然整張表又會左右捲 */}
              <td className={`py-2.5 pr-3 sm:whitespace-nowrap ${!en && /[\u3040-\u30ff]/.test(f.status) ? "" : "break-keep"} ${tone(f)}`}>
                {en ? statusEn(f.status) : f.status}
                {(en ? noteEn(f.note) : f.note) && <span className="block text-[11px] text-(--muted)">{en ? noteEn(f.note) : f.note}</span>}
              </td>
              <td className="py-2.5 font-mono text-(--muted) hidden sm:table-cell">{f.gate ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Direct({ title, from, flights, en }: { title: string; from: string; flights: Flight[]; en: boolean }) {
  return (
    <div className="border border-(--border) rounded-sm p-5">
      <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-3">{title}</p>
      {flights.length === 0 ? (
        <p className="text-sm text-(--muted) font-light">{en ? "No direct flights today" : "今天沒有直飛班機"}</p>
      ) : (
        <ul className="space-y-2">
          <li aria-hidden className="text-[11px] text-(--muted) font-mono tracking-wide pb-1.5 border-b border-(--border)">
            {en ? "Time · flight · status" : "時間・班號・狀態"}
          </li>
          {flights.map((f) => (
            <li key={f.code + f.sched} className="flex items-baseline gap-3 text-sm font-light flex-wrap">
              <Time f={f} />
              <span className="font-mono text-(--text)" title={en ? undefined : f.airline}>
                {f.code}
              </span>
              <span className={tone(f)}>{en ? statusEn(f.status) : f.status}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[11px] text-(--muted) font-mono mt-3">{en ? `Departure times in ${from} local time` : `${from}當地時間起飛`}</p>
    </div>
  );
}

/** 即時的部分：看板、直飛、延誤統計（訪客打開時才讀） */
async function LiveBoards({ locale }: { locale: Locale }) {
  await connection();
  const en = locale === "en";
  const { khh, fuk, nowKhh, nowFuk, delays } = await load();
  const direct = khhFuk(khh?.value ?? null, fuk?.value ?? null);
  const board = (list: Flight[] | undefined, dir: "dep" | "arr", now: string) => upcoming((list ?? []).filter((f) => f.dir === dir), now);
  const placeOf = zhPlaceToEn(khh?.value ?? []);

  return (
    <>
      <TimeLegend locale={locale} className="mb-6 max-w-2xl" />
      <section className="mb-14">
        <SectionHeading en={en ? undefined : "KHH ⇄ FUK"}>{en ? "Kaohsiung ⇄ Fukuoka" : "高雄 ⇄ 福岡"}</SectionHeading>
        {khh || fuk ? (
          <div className="grid sm:grid-cols-2 gap-4">
            <Direct en={en} title={en ? "Kaohsiung → Fukuoka" : "小港 → 福岡"} from={en ? "Kaohsiung" : "高雄"} flights={direct.toFuk} />
            <Direct en={en} title={en ? "Fukuoka → Kaohsiung" : "福岡 → 小港"} from={en ? "Fukuoka" : "福岡"} flights={direct.toKhh} />
          </div>
        ) : (
          <p className="text-sm text-(--muted) font-light">{en ? "Flight data is unavailable right now. Please check back later." : "航班資料暫時讀不到，晚點再來看看。"}</p>
        )}
      </section>

      {khh && (
        <section className="mb-14">
          <SectionHeading en={en ? undefined : "Kaohsiung KHH"}>{en ? "Kaohsiung Airport (KHH)" : "小港機場"}</SectionHeading>
          <p className="text-sm font-light text-(--text) mb-3">
            {en ? "To see only the next hour, today's rhythm of takeoffs and landings, and transport: " : "只想看接下來一小時、今天的起降節奏和交通："}
            <Link href={localeHref(locale, "/airports/khh")} className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
              {en ? "Kaohsiung Airport flight status" : "小港機場航班動態"}
            </Link>
            {en ? "." : "。"}
          </p>
          <p className="text-xs text-(--muted) font-mono mb-4">
            {en ? `Now ${nowKhh} (Taiwan time) · Upcoming flights · Data as of ${zoneClock(khh.at, "Asia/Taipei")}` : `現在 ${nowKhh}（台灣時間）· 接下來的班機 · 資料 ${zoneClock(khh.at, "Asia/Taipei")}`}
            {khh.stale && (en ? " (the latest data is unavailable for now)" : "（暫時讀不到最新的）")}
          </p>
          <Tabs
            label={en ? "Kaohsiung Airport departures and arrivals" : "小港機場出發／抵達"}
            items={[
              { key: "khh-dep", label: en ? "Departures" : "出發", labelEn: "Departures", panel: <BoardTable en={en} dir="dep" flights={board(khh.value, "dep", nowKhh)} empty={en ? "All of today's departures have left" : "今天的出發班機都飛走了"} /> },
              { key: "khh-arr", label: en ? "Arrivals" : "抵達", labelEn: "Arrivals", panel: <BoardTable en={en} dir="arr" flights={board(khh.value, "arr", nowKhh)} empty={en ? "All of today's arrivals have landed" : "今天的抵達班機都到了"} /> },
            ]}
          />
        </section>
      )}

      {fuk && (
        <section className="mb-14">
          <SectionHeading en={en ? undefined : "Fukuoka FUK"}>{en ? "Fukuoka Airport (FUK)" : "福岡空港"}</SectionHeading>
          <p className="text-xs text-(--muted) font-mono mb-4">
            {en ? `Now ${nowFuk} (Japan time) · Upcoming flights · Data as of ${zoneClock(fuk.at, "Asia/Tokyo")}` : `現在 ${nowFuk}（日本時間）· 接下來的班機 · 資料 ${zoneClock(fuk.at, "Asia/Tokyo")}`}
            {fuk.stale && (en ? " (the latest data is unavailable for now)" : "（暫時讀不到最新的）")}
          </p>
          <Tabs
            label={en ? "Fukuoka Airport departures and arrivals" : "福岡空港出發／抵達"}
            items={[
              { key: "fuk-dep", label: en ? "Departures" : "出発", labelEn: "Departures", panel: <BoardTable en={en} dir="dep" flights={board(fuk.value, "dep", nowFuk)} empty={en ? "All of today's departures have left" : "今天的出發班機都飛走了"} /> },
              { key: "fuk-arr", label: en ? "Arrivals" : "到着", labelEn: "Arrivals", panel: <BoardTable en={en} dir="arr" flights={board(fuk.value, "arr", nowFuk)} empty={en ? "All of today's arrivals have landed" : "今天的抵達班機都到了"} /> },
            ]}
          />
        </section>
      )}

      {/* 小港延誤統計（決策表 J3，2026-11-25 開始記）：累積滿 7 天才顯示，資料太少的排名沒有意義 */}
      {delays.days >= 7 && delays.flights > 0 && (
        <section className="mb-14">
          <SectionHeading en={en ? undefined : "Delays"}>{en ? "Kaohsiung delay statistics (last 30 days)" : "小港延誤統計（近 30 天）"}</SectionHeading>
          <p className="text-sm font-light text-(--text) mb-6">
            {en ? `${delays.days} days, ${nf.format(delays.flights)} flights: on-time rate ` : `${delays.days} 天、${nf.format(delays.flights)} 班：準點率 `}
            <span className="font-mono text-(--accent)">{delays.onTimePct ?? "–"}%</span>
            {en ? " (up to 15 minutes late counts as on time)" : "（晚 15 分鐘以內算準點）"}
            {delays.cancelled > 0 && (en ? `, ${delays.cancelled} cancelled` : `，取消 ${delays.cancelled} 班`)}
          </p>
          {delays.worst.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm font-light">
                <thead>
                  <tr className="text-[11px] text-(--muted) font-mono tracking-wide text-left border-b border-(--border)">
                    <th className="py-2 pr-3 font-normal">{en ? "Flight" : "航班"}</th>
                    <th className="py-2 pr-3 font-normal">{en ? "Departure / arrival" : "出發／抵達"}</th>
                    <th className="py-2 pr-3 font-normal text-right">{en ? "Avg. late" : "平均晚"}</th>
                    <th className="py-2 font-normal text-right">{en ? "Times late" : "延誤次數"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-(--border)">
                  {delays.worst.map((w) => (
                    <tr key={`${w.code}-${w.dir}`}>
                      <td className="py-2.5 pr-3 font-mono text-(--text)">{w.code}</td>
                      <td className="py-2.5 pr-3 text-(--text)">
                        {en ? `${w.dir === "dep" ? "to" : "from"} ${placeOf(w.place)}` : `${w.dir === "dep" ? "往" : "從"} ${w.place}`}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-(--warn)">{w.avgDelay} {en ? "min" : "分"}</td>
                      <td className="py-2.5 text-right font-mono text-(--muted)">
                        {w.lateCount}／{w.n}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs text-(--muted) font-light">{en ? "The airport website only shows today's board; this is what this site recorded itself every 20 minutes, and the airport publishes no such data. Only flights with at least 5 trips are ranked." : "機場網站只給今天的看板，這是這個網站每 20 分鐘自己記下來的，官方沒有這份資料。至少飛過 5 次的航班才排。"}</p>
        </section>
      )}

    </>
  );
}

export default function AirportsView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      locale={locale}
      backHref={localeHref(locale, "/flights")}
      backLabel={en ? "Back to flight log" : "返回飛行紀錄"}
      eyebrow="Airport Boards"
      title={en ? "Airport Boards" : <DotList items={["機場時刻表", "Airport Boards"]} />}
      intro={en ? "Live flight boards for Kaohsiung and Fukuoka, the two airports I fly between most. Updated every 3 minutes, and it refreshes itself while open." : "小港和福岡的即時航班看板——我最常在這兩個機場之間跑。每 3 分鐘更新，開著會自己刷新。"}
    >
      <AutoRefresh everyMs={3 * 60_000} />
      <JsonLd
        data={
          en
            ? webApplicationLd({ name: "Kaohsiung & Fukuoka airport boards", description: "Today's departure and arrival boards for Kaohsiung and Fukuoka airports: gates, delays, cancellations and direct Kaohsiung ⇄ Fukuoka flights, updated every 3 minutes.", path: "/en/airports" })
            : webApplicationLd({ name: "高雄・福岡機場時刻表", description: "小港機場與福岡機場今天的出發、抵達看板：登機門、延誤、取消，高雄 ⇄ 福岡直飛班機，每 3 分鐘更新。", path: "/airports" })
        }
      />
      <JsonLd
        data={
          en
            ? breadcrumbLd([{ name: "Home", path: "/en" }, { name: "Flight Log", path: "/en/flights" }, { name: "Airport Boards", path: "/en/airports" }])
            : breadcrumbLd([{ name: "首頁", path: "" }, { name: "飛行紀錄", path: "/flights" }, { name: "機場時刻表", path: "/airports" }])
        }
      />

      <Suspense fallback={<LoadingBlock label={en ? "Loading flights…" : "讀取航班中…"} minHeight={900} />}>
        <LiveBoards locale={locale} />
      </Suspense>

      <section>
        <SectionHeading en={en ? undefined : "Data"}>{en ? "Data sources" : "資料來源"}</SectionHeading>
        <ul className="text-xs text-(--muted) font-light leading-relaxed space-y-1.5">
          <li>{en ? "Kaohsiung: open government data from Kaohsiung International Airport (live international and domestic flights)" : "小港：高雄國際航空站的政府開放資料（國際線、國內線即時航班）"}</li>
          <li>{en ? "Fukuoka: data from the flight pages of the Fukuoka Airport website; destinations are shown by IATA code or city name, and delay reasons given by the airports in Chinese or Japanese are not shown" : "福岡：福岡空港官網航班頁的資料；國內線城市名照官網的日文漢字"}</li>
          <li>{en ? "Each tab shows at most 30 flights" : "每個分頁最多 30 班"}</li>
        </ul>
        <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3">
          <Link href={localeHref(locale, "/airports/khh")} className="inline-block py-3 -my-3 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
            {en ? "Kaohsiung Airport flight status →" : "小港機場航班動態 · KHH Flights →"}
          </Link>
          <Link href={localeHref(locale, "/flights")} className="inline-block py-3 -my-3 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
            {en ? "Flights I have taken myself · Flight Log →" : "我自己搭過的航班 · Flight Log →"}
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
