import type { Route } from "next";
import Link from "next/link";
import Phrase from "@/shared/ui/Phrase";
import JsonLd from "@/shared/ui/JsonLd";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import SortableList, { type SortableItem } from "@/shared/ui/SortableList";
import type { SortOption } from "@/shared/ui/SortControl";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import { breadcrumbLd } from "@/shared/site/json-ld";
import { AIR_SCHEDULE_UPDATED } from "@/features/airport-distance/lib/air-schedule";
import { ORIGINS } from "@/features/airport-distance/lib/popular-routes";
import type { DirectRow, OriginSummary } from "@/features/direct-flights-japan/lib/direct-flights-japan";
import type { Locale } from "@/shared/i18n/config";
import { toolPath } from "@/shared/registry/tool-en";

// 「從 X 飛日本有哪些直飛」總表頁（2026-12-02）：/tools/direct-flights-japan/khh。手機優先：一列一個城市，整列可點（≥56px），不用表格。
// 數字與班次資料來自 features/direct-flights-japan/lib/direct-flights-japan.ts；沒有班次資料的城市放在下面，只給距離與時間。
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
          <span className="block font-mono text-[11px] text-(--muted)">{direct ? `${r.weekly} ${en ? "flights/wk" : "班/週"}` : r.dest.code}</span>
        </span>
      </Link>
    </>
  );
}

// 排序（2026-12-02，使用者要求所有排名清單都能切換方向）：飛行時間跟距離同向，合成一個選項；預設近 → 遠
type SortKey = "km" | "flights";
const sortOptions = (en: boolean, direct: boolean): SortOption<SortKey>[] => [
  { key: "km", label: en ? "Distance / flight time" : "距離／飛行時間", asc: en ? "Short → long" : "短 → 長", desc: en ? "Long → short" : "長 → 短" },
  ...(direct ? [{ key: "flights" as const, label: en ? "Flights per week" : "每週班次", asc: en ? "Fewest first" : "少 → 多", desc: en ? "Most first" : "多 → 少" }] : []),
];
const toItems = (rows: DirectRow[], en: boolean, locale: Locale, direct: boolean): SortableItem<SortKey>[] =>
  rows.map((r) => ({
    id: r.slug,
    values: { km: r.km, flights: r.weekly },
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
            ? `${s.cities} Japanese cit${s.cities === 1 ? "y has" : "ies have"} scheduled direct flights from ${o.snEn}. Tap a city for flight numbers, weekly flights and distance.`
            : `Distance and rough flight time from ${o.snEn} to Japan. No direct-flight data on this site yet.`
          : n > 0
            ? `${o.name}（${o.code}）有直飛班次的日本城市共 ${s.cities} 個、每週約 ${s.weekly} 班，點城市看班號與距離。`
            : `${o.sn}飛日本各城市的距離與粗估時間。本站還沒有直飛班次資料。`}
      </p>

      {n > 0 && (
        <section className="mb-10">
          <h2 className={sectionH}>{en ? `Scheduled direct flights (${n} airports)` : `有直飛班次 · ${n} 個機場`}</h2>
          <SortableList id="sort" locale={locale} options={sortOptions(en, true)} defaultSort={{ key: "km", dir: "asc" }} items={toItems(s.withFlights, en, locale, true)} />
          <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">
            {en
              ? `Source: MOTC Transport Data eXchange (TDX) air timetable, updated ${AIR_SCHEDULE_UPDATED}; codeshare flights are counted once.`
              : `資料：交通部 TDX 航空表定，更新於 ${AIR_SCHEDULE_UPDATED}；共掛班次只算一次。`}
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
            Distance is the great-circle distance between airport coordinates (OurAirports, public domain) and time is a rough estimate at 800 km/h plus 30 minutes. Airlines, flight numbers and weekly flights come from the MOTC TDX air timetable (updated by script); nothing is filled in from memory. Hualien, Taitung, Penghu and Kinmen are not included because no scheduled international service to Japan was found.
          </p>
        ) : (
          <p>
            距離是機場座標的大圓距離（OurAirports，公共領域），時間用 800 km/h 加 30 分鐘粗估。航空公司、班號與每週班次來自交通部 TDX 航空表定（腳本定期更新），不靠記憶補。花蓮、台東、澎湖、金門沒有查到飛日本的定期國際航線，所以沒有列入。
          </p>
        )}
      </ToolNote>
    </PageShell>
  );
}
