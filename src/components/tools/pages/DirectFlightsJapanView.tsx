import type { Route } from "next";
import Link from "next/link";
import Phrase from "@/components/ui/Phrase";
import JsonLd from "@/components/ui/JsonLd";
import PageShell from "@/components/layout/PageShell";
import ToolNote from "@/components/tools/ToolNote";
import SortableList, { type SortableItem } from "@/components/ui/SortableList";
import type { SortOption } from "@/components/ui/SortControl";
import ToolFaq from "@/components/tools/ToolFaq";
import { breadcrumbLd } from "@/lib/site/json-ld";
import { BOARD_PERIOD, BOARD_PERIOD_EN } from "@/lib/tools/route-flights";
import { ORIGINS } from "@/lib/tools/popular-routes";
import type { DirectRow, OriginSummary } from "@/lib/tools/direct-flights-japan";
import type { Locale } from "@/lib/i18n/config";
import { toolPath } from "@/lib/tools/tool-en";

// 「從 X 飛日本有哪些直飛」總表頁（2026-12-02）：/tools/direct-flights-japan/khh。手機優先：一列一個城市，整列可點（≥56px），不用表格。
// 數字與班次資料來自 lib/tools/direct-flights-japan.ts；沒有班次資料的城市放在下面，只給距離與時間。
const nf = new Intl.NumberFormat("en-US");
const sectionH = "mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";

function Row({ r, en, locale, direct }: { r: DirectRow; en: boolean; locale: Locale; direct: boolean }) {
  const airlines = (en ? r.airlinesEn : r.airlines).join(en ? ", " : "、");
  return (
    <>
      <Link
        href={toolPath(locale, `/tools/airport-distance/${r.slug}`) as Route}
        className="flex min-h-14 items-center justify-between gap-4 py-3 transition-colors hover:text-(--accent)"
      >
        <span className="min-w-0">
          <span className="block text-base text-(--text)">{en ? r.dest.labelEn : r.dest.label}</span>
          <span className="block text-xs font-light text-(--muted) leading-relaxed">
            {direct ? airlines : en ? `${nf.format(Math.round(r.km / 10) * 10)} km` : `${nf.format(Math.round(r.km / 10) * 10)} 公里`}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-mono text-sm text-(--text)">{(en ? r.timeEn : r.time).replace("約 ", "~").replace("about ", "~")}</span>
          <span className="block font-mono text-[11px] text-(--muted)">{direct ? `${r.codes.length} ${en ? "flights" : "個班號"}` : r.dest.code}</span>
        </span>
      </Link>
    </>
  );
}

// 排序（2026-12-02，使用者要求所有排名清單都能切換方向）：飛行時間跟距離同向，合成一個選項；預設近 → 遠
type SortKey = "km" | "flights";
const sortOptions = (en: boolean, direct: boolean): SortOption<SortKey>[] => [
  { key: "km", label: en ? "Distance / flight time" : "距離／飛行時間", asc: en ? "Short → long" : "短 → 長", desc: en ? "Long → short" : "長 → 短" },
  ...(direct ? [{ key: "flights" as const, label: en ? "Number of flights" : "班號數", asc: en ? "Fewest first" : "少 → 多", desc: en ? "Most first" : "多 → 少" }] : []),
];
const toItems = (rows: DirectRow[], en: boolean, locale: Locale, direct: boolean): SortableItem<SortKey>[] =>
  rows.map((r) => ({
    id: r.slug,
    values: { km: r.km, flights: r.codes.length },
    node: <Row r={r} en={en} locale={locale} direct={direct} />,
  }));

export default function DirectFlightsJapanView({ s, locale = "zh-Hant" }: { s: OriginSummary; locale?: Locale }) {
  const en = locale === "en";
  const o = s.origin;
  const path = `/tools/direct-flights-japan/${s.slug}`;
  const n = s.withFlights.length;
  return (
    <PageShell
      locale={locale}
      backHref={toolPath(locale, "/tools/airport-distance")}
      backLabel={en ? "Airport Distance" : "返回機場距離計算"}
      eyebrow={`Tools · ${o.code} → JP`}
      title={en ? s.en.h1 : <Phrase>{s.h1}</Phrase>}
    >
      <JsonLd
        data={breadcrumbLd([
          { name: en ? "Home" : "首頁", path: en ? "/en" : "" },
          { name: en ? "Tools" : "小工具", path: toolPath(locale, "/tools") },
          { name: en ? "Airport Distance" : "機場距離計算", path: toolPath(locale, "/tools/airport-distance") },
          { name: en ? `Flights from ${o.snEn} to Japan` : `${o.sn}飛日本`, path: toolPath(locale, path) },
        ])}
      />
      <p className="mb-6 text-sm font-light text-(--muted) leading-relaxed text-pretty">
        {en
          ? n > 0
            ? `${n} Japanese cit${n === 1 ? "y has" : "ies have"} direct flights on record from ${o.snEn}. Tap a city for flight numbers and distance.`
            : `Distance and rough flight time from ${o.snEn} to Japan. No direct-flight data on this site yet.`
          : n > 0
            ? `${o.sn}有直飛紀錄的日本城市共 ${n} 個，點城市看班號與距離。`
            : `${o.sn}飛日本各城市的距離與粗估時間。本站還沒有直飛班次資料。`}
      </p>

      {n > 0 && (
        <section className="mb-10">
          <h2 className={sectionH}>{en ? `Direct flights on record (${n})` : `有直飛紀錄 · ${n} 個城市`}</h2>
          <SortableList id="sort" locale={locale} options={sortOptions(en, true)} defaultSort={{ key: "km", dir: "asc" }} items={toItems(s.withFlights, en, locale, true)} />
          <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">
            {s.source === "board"
              ? en
                ? `Source: the Kaohsiung (Siaogang) Airport flight board (government open data), flight numbers that actually appeared between ${BOARD_PERIOD_EN}.`
                : `出處：高雄小港機場航班看板（政府開放資料），${BOARD_PERIOD}之間實際出現過的班號。`
              : en
                ? "Source: flight numbers in this site's own flight log. That only shows the route has been flown; it is not a full timetable, so other cities may also have direct flights."
                : "出處：本站飛行紀錄出現過的班號，只能說明有飛過，不是完整班表，所以可能還有其他直飛城市。"}
            {en ? " Schedules change by season; check the airline before booking." : "班表依季節調整，訂票前以航空公司為準。"}
          </p>
        </section>
      )}

      {n === 0 && (
        <p className="mb-8 border-l-2 border-(--border) pl-4 text-sm font-light text-(--muted) leading-relaxed">
          {en
            ? `This site has no direct-flight data departing ${o.snEn}, so it does not claim whether any exist or who flies them. Direct-flight lists are available for `
            : `本站沒有${o.sn}出發的直飛班次資料，所以不寫有沒有直飛、哪幾家。有資料的出發機場：`}
          {ORIGINS.filter((x) => x.code === "KHH" || x.code === "TPE").map((x, i) => (
            <span key={x.code}>
              {i > 0 && (en ? ", " : "、")}
              <Link href={toolPath(locale, `/tools/direct-flights-japan/${x.code.toLowerCase()}`)} className="inline-block py-2 text-(--accent) underline underline-offset-4 decoration-(--border)">
                {en ? x.labelEn : x.label}
              </Link>
            </span>
          ))}
          {en ? "." : "。"}
        </p>
      )}

      {s.others.length > 0 && (
        <section className="mb-10">
          <h2 className={sectionH}>{n > 0 ? (en ? "Other Japanese airports (distance and time only)" : "其他日本機場 · 只有距離與時間") : en ? "Japanese airports: distance and time" : "日本各機場 · 距離與時間"}</h2>
          <SortableList id="sort2" locale={locale} options={sortOptions(en, false)} defaultSort={{ key: "km", dir: "asc" }} items={toItems(s.others, en, locale, false)} />
          <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">
            {en ? "Listing here does not mean there is no direct flight; this site simply has no flight data for these routes." : "列在這裡不代表沒有直飛，只是本站沒有這些航線的班次資料。"}
          </p>
        </section>
      )}

      <section className="mb-4">
        <h2 className={sectionH}>{en ? "Other departure airports" : "其他出發機場 · Other airports"}</h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {ORIGINS.filter((x) => x.code !== o.code).map((x) => (
            <li key={x.code}>
              <Link href={toolPath(locale, `/tools/direct-flights-japan/${x.code.toLowerCase()}`)} className="inline-flex min-h-11 items-center text-sm font-light text-(--text) hover:text-(--accent) transition-colors">
                {en ? x.labelEn : x.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ToolFaq href="" locale={locale} items={en ? s.en.faq : s.faq} />

      <ToolNote locale={locale}>
        {en ? (
          <p>
            Distance is the great-circle distance between airport coordinates (OurAirports, public domain) and time is a rough estimate at 800 km/h plus 30 minutes. Airlines and flight numbers are listed only where a source exists (Kaohsiung Airport board, this site&apos;s flight log); nothing is filled in from memory. Hualien, Taitung, Penghu and Kinmen are not included because no scheduled international service to Japan was found.
          </p>
        ) : (
          <p>
            距離是機場座標的大圓距離（OurAirports，公共領域），時間用 800 km/h 加 30 分鐘粗估。航空公司與班號只放查得到出處的（高雄機場看板、本站飛行紀錄），不靠記憶補。花蓮、台東、澎湖、金門沒有查到飛日本的定期國際航線，所以沒有列入。
          </p>
        )}
      </ToolNote>
    </PageShell>
  );
}
