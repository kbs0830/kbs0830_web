import Link from "next/link";
import SortableList from "@/shared/ui/SortableList";
import type { SortOption } from "@/shared/ui/SortControl";
import { AIRPORT_NOTE, DAY_TRIPS, GUIDE_UPDATED } from "@/features/travel-guides/lib/japan-travel-guides";
import { toolPath } from "@/shared/registry/tool-en";
import type { Locale } from "@/shared/i18n/config";

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
// 三欄摘要（2026-12-03，UX 健檢包 C）：交通・單程時間・花費。數字只用資料檔 how 欄裡官方頁面寫的分鐘數（min＝官方寫的最短分鐘，用來排序）；
// 官方頁面沒列票價，所以花費欄老實寫「官方沒列」，不編數字。
const SUMMARY: Record<string, { mode: [string, string]; time: [string, string]; min: number }> = {
  dazaifu: { mode: ["西鐵電車（二日市換車）", "Nishitetsu train (change at Futsukaichi)"], time: ["13 分到二日市，另加換乘", "13 min to Futsukaichi, plus the change"], min: 13 },
  yanagawa: { mode: ["西鐵特急", "Nishitetsu limited express"], time: ["約 45 分", "About 45 min"], min: 45 },
  mojiko: { mode: ["新幹線＋轉乘", "Shinkansen plus a transfer"], time: ["新幹線約 15 分，另加轉乘", "Shinkansen about 15 min, plus the transfer"], min: 15 },
  itoshima: { mode: ["昭和巴士直達", "Showa Bus direct"], time: ["天神約 50～60 分", "50–60 min from Tenjin"], min: 50 },
};
type TripSort = "rec" | "time";
const sortOpts = (en: boolean): SortOption<TripSort>[] => [
  { key: "rec", label: en ? "Suggested order" : "預設順序", asc: en ? "Default" : "預設在前", desc: en ? "Reversed" : "反過來" },
  { key: "time", label: en ? "Travel time" : "單程時間", asc: en ? "Shortest first" : "短 → 長", desc: en ? "Longest first" : "長 → 短" },
];
const h2 = "text-sm font-normal text-(--text) tracking-wide";

// sortId：排序參數名（網址 ?<id>=…）。併進 /tools/japan-intercity 後同一頁有兩份清單，這邊改叫 trips-sort（2026-12-10）
export default function DayTripsBody({ locale = "zh-Hant", sortId = "sort" }: { locale?: Locale; sortId?: string }) {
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
      <div className="mt-6">
        <SortableList
          id={sortId}
          locale={locale}
          options={sortOpts(en)}
          defaultSort={{ key: "rec", dir: "asc" }}
          className="grid gap-4"
          items={DAY_TRIPS.map((t, i) => {
            const sm = SUMMARY[t.id];
            return {
              id: t.id,
              values: { rec: i, time: sm?.min ?? null },
              node: (
                <div id={t.id} className="border border-(--border) rounded-sm bg-(--surface) px-4 py-4 scroll-mt-20">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-base font-normal text-(--text)">{en ? t.nameEn : t.name}</h2>
                    <span className="shrink-0 text-xs text-(--muted) font-light">{en ? t.stayEn : t.stay}</span>
                  </div>
                  <p className="mt-1 text-xs text-(--muted) font-mono">{en ? t.fromEn : t.from}</p>
                  {sm && (
                    <dl className="mt-3 grid grid-cols-1 gap-px overflow-hidden rounded-sm border border-(--border) bg-(--border) sm:grid-cols-3">
                      <div className="bg-(--bg) px-3 py-2">
                        <dt className="font-mono text-[11px] text-(--muted)">{en ? "Transport" : "交通"}</dt>
                        <dd className="mt-0.5 text-sm font-light text-(--text)">{sm.mode[en ? 1 : 0]}</dd>
                      </div>
                      <div className="bg-(--bg) px-3 py-2">
                        <dt className="font-mono text-[11px] text-(--muted)">{en ? "One-way time" : "單程時間"}</dt>
                        <dd className="mt-0.5 text-sm font-light text-(--accent)">{sm.time[en ? 1 : 0]}</dd>
                      </div>
                      <div className="bg-(--bg) px-3 py-2">
                        <dt className="font-mono text-[11px] text-(--muted)">{en ? "Cost" : "大約花費"}</dt>
                        <dd className="mt-0.5 text-sm font-light text-(--muted)">{en ? "Not on the official pages: see the links" : "官方沒列，請點下方連結查"}</dd>
                      </div>
                    </dl>
                  )}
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
                </div>
              ),
            };
          })}
        />
      </div>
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
