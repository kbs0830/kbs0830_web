import Link from "next/link";
import { AIRPORT_NOTE, DAY_TRIPS, GUIDE_UPDATED } from "@/lib/tools/japan-travel-guides";
import { toolPath } from "@/lib/tools/tool-en";
import type { Locale } from "@/lib/i18n/config";

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const h2 = "text-sm font-normal text-(--text) tracking-wide";

export default function DayTripsBody({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const related = [
    { href: "/tools/japan-entry", zh: "日本入境懶人包", en: "Japan entry guide" },
    { href: "/tools/fukuoka-weather", zh: "福岡天氣", en: "Fukuoka weather" },
    { href: "/tools/taiwan-fukuoka", zh: "台灣 ⇄ 福岡航班", en: "Taiwan ⇄ Fukuoka flights" },
    { href: "/tools/jpy", zh: "日幣換匯比價", en: "Yen exchange comparison" },
    { href: "/tools/japan-tax#refund", zh: "日本退稅試算", en: "Tax-free refund calculator" },
    { href: "/tools/airport-distance", zh: "機場距離", en: "Airport distance" },
  ].filter((r) => !en || r.href !== "/tools/fukuoka-weather");
  return (
    <>
      <p className="text-xs text-(--muted) font-light">{en ? `Data updated: ${GUIDE_UPDATED}` : `資料更新日：${GUIDE_UPDATED}`}</p>
      <p className="mt-2 text-xs text-(--muted) font-light leading-relaxed text-pretty">
        {en ? "Times come from official pages. Fares are not listed on the pages I read, so no figures are given: follow the links to look up current fares. " : "時間取自官方頁面。票價在我讀到的官方頁面都沒有列，所以不寫數字：請點連結查最新票價。"}
        {en ? AIRPORT_NOTE.en : AIRPORT_NOTE.zh}
      </p>
      <ul className="mt-6 grid gap-4">
        {DAY_TRIPS.map((t) => (
          <li key={t.id} id={t.id} className="border border-(--border) rounded-sm bg-(--surface) px-4 py-4 scroll-mt-20">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-normal text-(--text)">{en ? t.nameEn : t.name}</h2>
              <span className="shrink-0 text-xs text-(--muted) font-light">{en ? t.stayEn : t.stay}</span>
            </div>
            <p className="mt-1 text-xs text-(--muted) font-mono">{en ? t.fromEn : t.from}</p>
            <p className="mt-3 text-sm text-(--text) font-light leading-relaxed text-pretty">{en ? t.howEn : t.how}</p>
            <p className="mt-2 text-xs text-(--muted) font-light leading-relaxed text-pretty">{en ? t.unknownEn : t.unknown}</p>
            <p className="mt-2 text-xs text-(--muted) font-light">
              {en ? "Official: " : "官方來源："}
              {t.src.map((s, k) => (
                <span key={s.url}>
                  {k > 0 && (en ? ", " : "、")}
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className={`${link} inline-block py-3`}>{en ? s.labelEn : s.label}</a>
                </span>
              ))}
            </p>
          </li>
        ))}
      </ul>
      <section aria-labelledby="trip-related" className="mt-12">
        <h2 id="trip-related" className={h2}>{en ? "Related tools" : "相關工具"}</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {related.map((r) => (
            <li key={r.href}>
              <Link href={toolPath(locale, r.href)} className="flex min-h-11 items-center border border-(--border) rounded-sm bg-(--surface) px-4 text-sm font-light hover:border-(--accent) transition-colors">
                {en ? r.en : r.zh}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
