import Link from "next/link";
import DotList from "@/shared/ui/DotList";
import PageShell from "@/shared/layout/PageShell";
import { Tiles } from "@/shared/ui/StatCharts";
import TravelGlobe from "@/features/travel/components/TravelGlobe";
import { travelArcs, travelPlaces, travelStats } from "@/features/travel/lib/travel";
import { nf } from "@/shared/format";
import { localeHref, type Locale } from "@/shared/i18n/config";

// /travel 跟 /en/travel 共用的畫面（2026-12-02）。地球是 client（Canvas 2D），地點名稱依語言在伺服器端挑好再傳進去。

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function TravelView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const s = travelStats();
  return (
    <PageShell
      locale={locale}
      eyebrow="Travel"
      title={en ? "Travel globe" : <DotList items={["旅行地球", "Travel"]} />}
      intro={en ? "The routes I have flown and the cities I have stayed in, on one globe: lines are routes, and bigger dots mean more hotels. Only places are recorded, never dates." : "搭過的航線和住過的城市，放在同一顆地球上：線是航線，點越大住過越多間。只記地點，不記日期。"}
    >
      <Tiles
        items={[
          [nf.format(s.flights), en ? "Flights" : "航班 · Flights"],
          [`${nf.format(s.km)} km`, en ? "Total distance flown" : "總飛行距離"],
          [nf.format(s.hotels), en ? "Hotels stayed in" : "住過的飯店"],
          [`${s.places} / ${s.countries}`, en ? "Places / countries & regions" : "地點 / 國家地區"],
        ]}
      />
      <TravelGlobe places={travelPlaces(locale)} arcs={travelArcs(locale)} />
      <p className="text-xs text-(--muted) font-light mt-10 leading-relaxed">
        {en ? "Details: " : "明細："}
        <Link href={localeHref(locale, "/flights")} className={link}>
          {en ? "Flight Log" : "飛行紀錄"}
        </Link>
        {en ? " (routes, airports, airlines) · " : "（航線、機場、航空公司）· "}
        <Link href={localeHref(locale, "/hotels")} className={link}>
          {en ? "Hotel Log" : "住宿紀錄"}
        </Link>
        {en ? " (hotels, memberships)" : "（飯店、會籍）"}
      </p>
    </PageShell>
  );
}
