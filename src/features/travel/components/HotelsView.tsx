import Link from "next/link";
import DotList from "@/shared/ui/DotList";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import HotelMap from "@/features/travel/components/HotelMap";
import { CITIES, GROUP_NAMES, HOTELS, MEMBERSHIPS, hotelStats, hotelsByPlace, membershipsByKind } from "@/features/travel/lib/hotels";
import { CITY_NAME_EN, HOTEL_NAME_EN, MEMBERSHIP_EN, MEMBERSHIP_KIND_EN, GROUP_NAME_EN, countryName } from "@/features/travel/lib/travel-en";
import { nf } from "@/shared/format";
import { localeHref, type Locale } from "@/shared/i18n/config";

// /hotels 跟 /en/hotels 共用的畫面（2026-12-02）。metadata 在各自的 page.tsx。
// 個人資料只翻譯現有內容：一樣只有飯店名稱＋城市，不記日期（hotels.ts 開頭的隱私規則）。
// 英文版：hotelsByPlace 回來的是中文名稱，這裡用名稱查回 HOTELS 的順序，再取 HOTEL_NAME_EN 同一個位置。
const hotelIndex = new Map(HOTELS.map(([name], i) => [name, i]));
const cityKeyByZh = new Map(Object.entries(CITIES).map(([key, c]) => [c.name, key]));

/** 飯店名稱 → 網址錨點：小寫、空白換成 -，中文保留 */
const hotelAnchor = (name: string) => name.toLowerCase().replace(/[\s/]+/g, "-");

export default function HotelsView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const hotelLabel = (zhName: string) => (en ? HOTEL_NAME_EN[hotelIndex.get(zhName)!] : zhName);
  const cityLabel = (zhCity: string) => (en ? CITY_NAME_EN[cityKeyByZh.get(zhCity)!] : zhCity);
  const stats = hotelStats();
  const places = hotelsByPlace();
  const memberships = membershipsByKind();
  const outside = places.filter(([country]) => country === "美國");
  const [topGroup, topCount] = stats.groups[0];

  return (
    <PageShell
      locale={locale}
      eyebrow="Hotel Log"
      title={en ? "Hotel Log" : <DotList items={["住宿紀錄", "Hotel Log"]} />}
      intro={
        <>
          {en
            ? "The same notebook as the flight log: the hotels, cities and hotel groups I have stayed with. Only names and cities are recorded, never dates. "
            : "跟飛行紀錄同一本筆記：住過的飯店、城市跟飯店集團。只記名稱跟城市，不記日期。"}{" "}
          <Link href={localeHref(locale, "/travel")} className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            {en ? "See it on the globe →" : "在地球上看 →"}
          </Link>
        </>
      }
    >
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden mb-12">
        {[
          [nf.format(stats.hotels), en ? "Hotels" : "飯店 · Hotels"],
          [nf.format(stats.cities), en ? "Cities" : "城市 · Cities"],
          [nf.format(stats.countries), en ? "Regions" : "地區 · Regions"],
          [`${topCount}`, en ? `Most stays · ${topGroup}` : `最常住 · ${topGroup}`],
        ].map(([value, label]) => (
          <div key={label} className="bg-(--bg) px-4 py-4 flex flex-col-reverse">
            <dt className="text-[11px] text-(--muted) font-mono tracking-wide">{label}</dt>
            <dd className="text-xl font-light text-(--text) font-mono mb-1">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="mb-12">
        <SectionHeading>{en ? "Map" : "城市地圖 · Map"}</SectionHeading>
        <div className="border border-(--border) rounded-sm bg-(--surface) p-3 sm:p-5">
          <HotelMap locale={locale} />
        </div>
        {outside.length > 0 && (
          <p className="text-xs text-(--muted) font-light mt-3">
            {en
              ? `Not drawn on the map: ${outside.flatMap(([, cities]) => cities.map(([c, h]) => `${cityLabel(c)} ${h.length} ${h.length === 1 ? "hotel" : "hotels"}`)).join(", ")} (United States, too far)`
              : `圖上沒畫的：${outside.flatMap(([, cities]) => cities.map(([c, h]) => `${c} ${h.length} 間`)).join("、")}（美國，距離太遠）`}
          </p>
        )}
      </section>

      {memberships.length > 0 && (
        <section className="mb-12">
          <SectionHeading>{en ? "Memberships" : "會籍 · Memberships"}</SectionHeading>
          <div className="space-y-6">
            {memberships.map(([kind, ms]) => (
              <div key={kind} className="grid sm:grid-cols-[5.5rem_1fr] gap-x-3 gap-y-1">
                <p className="text-xs text-(--muted) pt-2">{en ? MEMBERSHIP_KIND_EN[kind] : kind}</p>
                <ul className="divide-y divide-(--border) border-y border-(--border)">
                  {ms.map((m) => (
                    <li key={m.program} className="py-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      <span className="text-[15px] sm:text-sm text-(--text) font-light">{en ? MEMBERSHIP_EN[MEMBERSHIPS.indexOf(m)].program : m.program}</span>
                      {(en ? MEMBERSHIP_EN[MEMBERSHIPS.indexOf(m)].tier : m.tier) && <span className="text-[11px] text-(--accent) font-mono">{en ? MEMBERSHIP_EN[MEMBERSHIPS.indexOf(m)].tier : m.tier}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mb-12">
        <SectionHeading>{en ? "Hotels" : "飯店 · Hotels"}</SectionHeading>
        {en && (
          <p className="text-xs text-(--muted) font-light leading-relaxed mb-6">
            Hotel names are translated or romanized from the Chinese listing names, so they may differ slightly from the official English names.
          </p>
        )}
        <div className="space-y-10">
          {places.map(([country, cities]) => (
            <div key={country}>
              <p className="text-xs text-(--accent) font-mono tracking-[0.2em] mb-3">
                {countryName(country, locale)} · {cities.reduce((n, [, h]) => n + h.length, 0)}
              </p>
              <div className="space-y-4">
                {cities.map(([city, hotels]) => (
                  <div key={city} className="grid grid-cols-[4.5rem_1fr] gap-3">
                    <p className="text-xs text-(--muted) pt-0.5">
                      {cityLabel(city)}
                      <span className="font-mono ml-1">{hotels.length}</span>
                    </p>
                    <ul className="text-[15px] sm:text-sm text-(--text) font-light leading-relaxed">
                      {hotels.map((h) => (
                        <li key={h} id={`hotel-${hotelAnchor(h)}`} className="scroll-mt-24">{hotelLabel(h)}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-12">
        <SectionHeading>{en ? "Groups" : "飯店集團 · Groups"}</SectionHeading>
        <ul className="grid sm:grid-cols-2 gap-x-8">
          {stats.groups.map(([g, n]) => (
            <li key={g} className="flex items-baseline justify-between gap-3 py-2 border-b border-(--border)">
              <span className="text-[15px] sm:text-sm text-(--text) font-light">{en ? GROUP_NAME_EN[g] : GROUP_NAMES[g]}</span>
              <span className="text-[11px] text-(--muted) font-mono shrink-0">{n}</span>
            </li>
          ))}
        </ul>
      </section>

      <Link href={localeHref(locale, "/flights")} className="inline-block py-3.5 -my-3.5 text-xs text-(--muted) hover:text-(--accent) transition-colors font-mono tracking-wide">
        {en ? "Flight Log →" : "飛行紀錄 · Flight Log →"}
      </Link>
    </PageShell>
  );
}
