import type { Route } from "next";
import Link from "next/link";
import JsonLd from "@/shared/ui/JsonLd";
import PageShell from "@/shared/layout/PageShell";
import SortableList, { type SortableItem } from "@/shared/ui/SortableList";
import type { SortOption } from "@/shared/ui/SortControl";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { breadcrumbLd } from "@/shared/site/json-ld";
import { AIRPORTS, AS_OF, ENTRY_SRC, fareText, intlTotals, minutesText, srcLabel, type CityAirport, type Mode, type ModeKind } from "@/features/airport-to-city/lib/airport-city";
import { toolPath } from "@/shared/registry/tool-en";
import type { Locale } from "@/shared/i18n/config";

// 日本機場到市區（2026-12-02，流量研究 #13）：總覽＋每機場一頁，中英共用的畫面（日文版沒做）。
// 手機優先：一種交通方式一張卡（時間大字、票價、怎麼搭、官方來源），沒有寬表格、點擊範圍 ≥44px。資料與規則在 features/airport-to-city/lib/airport-city.ts。
const linkCls = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const tap = "inline-flex min-h-11 items-center py-2";

const KIND: Record<ModeKind, { zh: string; en: string }> = {
  subway: { zh: "地下鐵", en: "Subway" },
  rail: { zh: "電車", en: "Train" },
  express: { zh: "特急", en: "Express" },
  monorail: { zh: "單軌電車", en: "Monorail" },
  bus: { zh: "巴士", en: "Bus" },
  free: { zh: "免費接駁", en: "Free shuttle" },
};

function ModeCard({ m, en }: { m: Mode; en: boolean }) {
  const fare = fareText(m, en);
  return (
    <div className="rounded-sm border border-(--border) bg-(--surface) px-4 py-4">
      <p className="text-[11px] tracking-[0.2em] uppercase text-(--muted) font-mono">{en ? KIND[m.kind].en : KIND[m.kind].zh}</p>
      <h3 className="mt-1 text-sm font-normal text-(--text) leading-snug text-pretty">{en ? m.name.en : m.name.zh}</h3>
      <p className="mt-0.5 text-sm font-light text-(--muted) leading-snug text-pretty">→ {en ? m.to.en : m.to.zh}</p>
      <p className="mt-3 text-3xl font-light text-(--text) font-mono tabular-nums">{minutesText(m, en)}</p>
      <p className="mt-1 text-sm font-light text-(--text) font-mono">
        {fare ?? (en ? "Fare: see the official site" : "票價：請查官方")}
        {m.fare?.extra && <span className="text-xs text-(--muted)">{` · ${en ? m.fare.extra.en : m.fare.extra.zh}`}</span>}
      </p>
      {m.freq && <p className="text-xs font-light text-(--muted) mt-1">{en ? m.freq.en : m.freq.zh}</p>}
      <p className="mt-3 text-sm font-light text-(--text) leading-relaxed text-pretty">{en ? m.how.en : m.how.zh}</p>
      <a href={m.src.url} target="_blank" rel="noopener noreferrer" className={`${tap} mt-1 text-xs ${linkCls}`}>
        {en ? "Official source: " : "官方來源："}
        {srcLabel(m.src, en)}
      </a>
    </div>
  );
}

// 排序（2026-12-02，使用者要求所有排名清單都能切換方向）：預設是資料檔的推薦順序；沒有票價數字的排最後
type ModeSort = "rec" | "time" | "fare";
const modeSortOptions = (en: boolean): SortOption<ModeSort>[] => [
  { key: "rec", label: en ? "Suggested order" : "推薦順序", asc: en ? "Suggested first" : "推薦在前", desc: en ? "Reversed" : "反過來" },
  { key: "time", label: en ? "Travel time" : "所需時間", asc: en ? "Shortest first" : "短 → 長", desc: en ? "Longest first" : "長 → 短" },
  { key: "fare", label: en ? "Fare" : "票價", asc: en ? "Cheapest first" : "低 → 高", desc: en ? "Priciest first" : "高 → 低" },
];
type HubSort = "time";
const hubSortOptions = (en: boolean): SortOption<HubSort>[] => [{ key: "time", label: en ? "Fastest ride into the city" : "最快到市區的時間", asc: en ? "Shortest first" : "短 → 長", desc: en ? "Longest first" : "長 → 短" }];

/** 國際線落地的全程合計（福岡）：放在第一屏，白話結論＋每一段的分鐘；明講不含等車 */
function rangeText(min: number, max: number): string {
  return max !== min ? `${min}–${max}` : `${min}`;
}

function IntlTotal({ a, en }: { a: CityAirport; en: boolean }) {
  const rows = intlTotals(a);
  if (rows.length === 0) return null;
  return (
    <section id="intl-total" aria-labelledby="intl-total-h" className="mb-6 rounded-sm border border-(--border) border-l-2 border-l-(--accent) bg-(--surface) px-4 py-4">
      <h2 id="intl-total-h" className="text-sm font-normal text-(--text) leading-snug text-pretty">
        {a.intl ? (en ? (a.intl.heading?.en ?? "Flying in from Taiwan (international flight): about this long") : (a.intl.heading?.zh ?? "從台灣飛來是國際線 · 全程大約這麼久")) : null}
      </h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {rows.map((r) => (
          <li key={r.id}>
            <p className="text-sm font-light text-(--muted)">{en ? `To ${r.to.en}` : `到${r.to.zh}`}</p>
            <p className="text-3xl font-light text-(--text) font-mono tabular-nums">{minutesText({ min: r.total, max: r.totalMax }, en)}</p>
            <p className="text-xs font-light text-(--muted)">{en ? `Free shuttle bus ${rangeText(r.shuttleMin, r.shuttleMax)} min + ${r.ride.en} ${rangeText(r.rideMin, r.rideMax)} min` : `免費接駁巴士 ${rangeText(r.shuttleMin, r.shuttleMax)} 分 ＋ ${r.ride.zh} ${rangeText(r.rideMin, r.rideMax)} 分`}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed text-pretty">
        {en ? (a.intl?.note?.en ?? "Waiting for the bus and the train is not included, and neither are immigration and baggage claim.") : (a.intl?.note?.zh ?? "不含等車時間，也不含入境審查與領行李。國內線航廈直結地鐵，沒有接駁這一段，博多只要約 5 分。")}
      </p>
    </section>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{children}</h2>;
}

/** 切換列上的城市名：「福岡機場」→「福岡」、「Fukuoka Airport」→「Fukuoka」 */
function navName(a: CityAirport, en: boolean): string {
  return en ? a.name.en.replace(/ Airport$/, "") : a.name.zh.replace(/機場$/, "");
}

/** 總覽卡上的票價區間：這個機場所有搭法（不含免費接駁）有數字的票價，最低到最高；全都沒有數字回 null */
function fareSpan(a: CityAirport, en: boolean): string | null {
  const f = a.modes.filter((m) => m.kind !== "free" && m.fare);
  if (f.length < 2) return null;
  const lo = Math.min(...f.map((m) => m.fare!.min));
  const hi = Math.max(...f.map((m) => m.fare!.max ?? m.fare!.min));
  if (lo === hi) return null;
  const nf = new Intl.NumberFormat("en-US");
  return en ? `All ${f.length} ways: About ¥${nf.format(lo)}–${nf.format(hi)}` : `${f.length} 種搭法合計：約 ${nf.format(lo)}～${nf.format(hi)} 日圓`;
}

/** 其他機場的跳轉列：手機上可橫向換行，每顆 ≥44px */
function AirportNav({ current, locale }: { current?: string; locale: Locale }) {
  const en = locale === "en";
  return (
    <nav aria-label={en ? "Airports" : "機場"} className="mb-8">
      <ul className="flex flex-wrap gap-2">
        {AIRPORTS.map((a) => (
          <li key={a.slug}>
            {a.slug === current ? (
              <span aria-current="page" className="inline-flex min-h-11 items-center rounded-sm border border-(--accent) bg-(--accent-light) px-3 text-sm font-mono text-(--text)">
                {a.code}
                <span className="ml-1.5 text-xs font-sans font-light text-(--muted)">{navName(a, en)}</span>
              </span>
            ) : (
              <Link
                href={toolPath(locale, `/tools/airport-to-city/${a.slug}`)}
                className="inline-flex min-h-11 items-center rounded-sm border border-(--border) bg-(--surface) px-3 text-sm font-mono text-(--muted) hover:border-(--accent) hover:text-(--accent) transition-colors"
              >
                {a.code}
                <span className="ml-1.5 text-xs font-sans font-light">{navName(a, en)}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

function EntrySection({ en }: { en: boolean }) {
  return (
    <section className="mb-10">
      <SectionTitle>{en ? "After landing: how long to allow" : "落地後要預留多久 · Immigration"}</SectionTitle>
      <p className="text-sm font-light text-(--text) leading-relaxed text-pretty">
        {en
          ? "Airports do not publish a fixed time for immigration and baggage claim, so there is no number here. The steps are: walk to immigration, complete the entry check, collect your bags, go through customs, then head to the station. The queue depends on how many flights arrive at once, so for a tight connection leave more room than you think you need."
          : "入境審查與領行李要多久，機場官方沒有公布固定的時間，所以這裡不寫分鐘數。流程是：走到入境審查、完成入境手續、領行李、過海關，然後才到車站。排隊多久看同時落地的班機數，搭下一段車之前請多留一些緩衝。"}
      </p>
      <p className="mt-2 text-sm font-light text-(--muted)">{en ? "Prepare in advance:" : "出發前先準備："}</p>
      <ul>
        {ENTRY_SRC.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer" className={`${tap} text-sm ${linkCls}`}>
              {srcLabel(s, en)}
            </a>
          </li>
        ))}
        {/* japan-entry 是另一個 session 在做的入境懶人包；合併時不存在就由總機處理。英文版還沒有 */}
        <li>
          <Link href={"/tools/japan-entry" as Route} className={`${tap} text-sm ${linkCls}`}>
            {en ? "Entry checklist (in Chinese)" : "入境懶人包"}
          </Link>
        </li>
      </ul>
    </section>
  );
}

function Related({ a, en, locale }: { a: CityAirport; en: boolean; locale: Locale }) {
  const wx = a.slug === "fuk" ? { href: "/tools/fukuoka-weather", zh: "福岡天氣穿搭", en: "Fukuoka weather" } : a.slug === "kix" ? { href: "/tools/osaka-weather", zh: "大阪天氣穿搭", en: "Osaka weather" } : a.slug === "nrt" || a.slug === "hnd" ? { href: "/tools/tokyo-weather", zh: "東京天氣穿搭", en: "Tokyo weather" } : null;
  const items: { href: string; zh: string; en: string; enChinese?: boolean }[] = [
    ...(wx ? [{ ...wx, enChinese: true }] : []),
    { href: "/tools/jpy", zh: "日幣換匯比價", en: "Yen exchange rates" },
    { href: "/tools/japan-entry", zh: "入境日本懶人包", en: "Japan entry checklist", enChinese: true },
    { href: "/tools/airport-distance", zh: "機場距離、飛行時間", en: "Airport distance and flight time" },
    { href: "/tools/japan-tax#refund", zh: "日本退稅試算", en: "Tax-free refund calculator" },
  ];
  return (
    <section className="mb-10">
      <SectionTitle>{en ? "Also useful" : "相關工具 · Related"}</SectionTitle>
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((i) => {
          const zhOnly = en && i.enChinese;
          return (
            <li key={i.href}>
              <Link href={(zhOnly ? i.href : toolPath(locale, i.href)) as Route} className="flex min-h-11 items-center rounded-sm border border-(--border) bg-(--surface) px-4 py-2 text-sm font-light text-(--text) hover:border-(--accent) transition-colors">
                {en ? i.en : i.zh}
                {zhOnly && <span className="ml-2 text-xs text-(--muted)">(in Chinese)</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function SourcesNote({ sources, en }: { sources: { label: string; url: string }[]; en: boolean }) {
  return (
    <ToolNote locale={en ? "en" : "zh-Hant"} related={<RelatedPostsForTool href="/tools/airport-to-city" inFold locale={en ? "en" : "zh-Hant"} />}>
      <p>
        {en ? `Data last updated ${AS_OF}. ` : `資料更新日：${AS_OF}。`}
        {en
          ? "Times and fares are approximate and can change with timetable revisions and fare updates. Where a figure is a range, the sources I found disagreed; where there is no fare, I could not confirm a number. Always check the operator's official site before you travel."
          : "時間與票價都是概算，會隨時刻表修改與票價調整而變。寫成範圍的，是我查到的來源彼此不一致；沒有票價的，是沒能確認數字。出發前請以鐵道公司與機場官網為準。"}
      </p>
      <p>{en ? "Official sources:" : "官方來源："}</p>
      <ul>
        {sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer" className={`${tap} ${linkCls}`}>
              {srcLabel(s, en)}
            </a>
          </li>
        ))}
      </ul>
    </ToolNote>
  );
}

export function AirportCityView({ a, locale = "zh-Hant" }: { a: CityAirport; locale?: Locale }) {
  const en = locale === "en";
  const base = "/tools/airport-to-city";
  return (
    <PageShell locale={locale} backHref={toolPath(locale, base)} backLabel={en ? "Airport to city" : "返回機場到市區"} eyebrow={`Tools · ${a.code}`} title={en ? a.title.en : a.title.zh}>
      <JsonLd
        data={breadcrumbLd([
          { name: en ? "Home" : "首頁", path: en ? "/en" : "" },
          { name: en ? "Tools" : "小工具", path: toolPath(locale, "/tools") },
          { name: en ? "Airport to city" : "機場到市區", path: toolPath(locale, base) },
          { name: en ? a.name.en : a.name.zh, path: toolPath(locale, `${base}/${a.slug}`) },
        ])}
      />
      <p className="mb-6 text-base sm:text-lg font-light text-(--text) leading-relaxed text-pretty">{en ? a.answer.en : a.answer.zh}</p>
      <p className="-mt-3 mb-6 text-xs font-light text-(--muted)">{en ? `Data checked ${AS_OF} · Approximate; official sources on each card` : `資料查證日：${AS_OF} · 概算，每張卡附官方來源`}</p>
      <IntlTotal a={a} en={en} />
      <AirportNav current={a.slug} locale={locale} />

      <section className="mb-10">
        <SectionTitle>{en ? `${a.name.en} to ${a.city.en}` : `${a.name.zh}到${a.city.zh}`}</SectionTitle>
        <SortableList
          id="sort"
          locale={locale}
          options={modeSortOptions(en)}
          defaultSort={{ key: "rec", dir: "asc" }}
          className="grid gap-3"
          items={a.modes.map<SortableItem<ModeSort>>((m, i) => ({ id: m.id, values: { rec: i, time: m.min, fare: m.fare ? m.fare.min : null }, node: <ModeCard m={m} en={en} /> }))}
        />
        <p className="mt-3 text-xs font-light text-(--muted)">{en ? `Data last updated ${AS_OF}. Approximate; the official source on each card decides.` : `資料更新日 ${AS_OF}。時間票價為概算，以每張卡片上的官方來源為準。`}</p>
      </section>

      {a.extraTimes && (
        <section className="mb-10">
          <SectionTitle>{en ? "Official times to other stations" : "到其他主要車站（官方標示的所要時間）"}</SectionTitle>
          <ul className="grid grid-cols-2 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden">
            {a.extraTimes.map((t) => (
              <li key={t.to.zh} className="bg-(--bg) px-4 py-3">
                <p className="text-xs font-light text-(--muted)">{en ? t.to.en : t.to.zh}</p>
                <p className="text-xl font-light text-(--text) font-mono">{minutesText({ min: t.min }, en)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <EntrySection en={en} />

      <section className="mb-10">
        <SectionTitle>{en ? "Good to know" : "搭車前先知道"}</SectionTitle>
        <ul className="space-y-2">
          {a.tips.map((t) => (
            <li key={t.zh} className="text-sm font-light text-(--text) leading-relaxed text-pretty">
              {en ? t.en : t.zh}
            </li>
          ))}
        </ul>
      </section>

      <Related a={a} en={en} locale={locale} />

      <ToolFaq
        href={`/tools/airport-to-city/${a.slug}`}
        locale={locale}
        items={a.faq.map((f) => ({ q: en ? f.qEn : f.q, a: en ? f.aEn : f.a, source: f.source && { ...f.source, label: srcLabel(f.source, en) } }))}
      />
      <SourcesNote sources={a.official} en={en} />
    </PageShell>
  );
}

export function AirportCityHubView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const sources = AIRPORTS.flatMap((a) => a.official).filter((s, i, arr) => arr.findIndex((x) => x.url === s.url) === i);
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? "Tools" : "返回小工具"}
      eyebrow="Tools · Airport to City"
      title={en ? "Japan airport to city: how long and how to go" : "日本機場到市區要多久？福岡、成田、羽田、關西、中部、新千歲、那霸"}
      intro={
        en
          ? "Pick an airport to see the train, monorail and bus options into the city: rough time, rough fare, how to ride, and an official source for each. Times and fares are approximate."
          : "選一個機場，看到市區有哪幾種搭法：大概幾分鐘、大概多少錢、怎麼搭，每一種都附官方來源。時間與票價都是概算。"
      }
    >
      <ToolJsonLd href="/tools/airport-to-city" locale={locale} />
      <p className="mb-6 text-xs font-light text-(--muted)">{en ? `Data checked ${AS_OF} · Sources: each operator and airport official site (listed at the bottom)` : `資料查證日：${AS_OF} · 來源：各鐵道公司與機場官網（列在頁尾）`}</p>
      <div className="mb-10">
        <SortableList
          id="sort"
          locale={locale}
          options={hubSortOptions(en)}
          defaultSort={{ key: "time", dir: "asc" }}
          className="grid gap-3"
          items={AIRPORTS.map<SortableItem<HubSort>>((a) => {
            const fastest = a.modes.filter((m) => m.kind !== "free").toSorted((x, y) => x.min - y.min)[0];
            return {
              id: a.slug,
              values: { time: fastest.min },
              node: (
                <Link
                  href={toolPath(locale, `/tools/airport-to-city/${a.slug}`)}
                  className="group block min-h-11 rounded-sm border border-(--border) bg-(--surface) px-4 py-4 hover:border-(--accent) transition-colors"
                >
                  <p className="text-[11px] tracking-[0.2em] uppercase text-(--muted) font-mono">{a.code}</p>
                  <p className="mt-1 text-base font-normal text-(--text)">{en ? a.name.en : a.name.zh}</p>
                  <p className="mt-0.5 text-sm font-light text-(--muted)">{en ? `Fastest way into the city (${a.city.en}): to ${fastest.to.en}` : `最快到市區（${a.city.zh}）：${fastest.to.zh}`}</p>
                  <p className="mt-2 text-2xl font-light text-(--text) font-mono tabular-nums group-hover:text-(--accent) transition-colors">
                    {minutesText(fastest, en)}
                    <span className="ml-2 text-xs text-(--muted) font-sans">{en ? fastest.name.en : fastest.name.zh}</span>
                  </p>
                  <p className="mt-1 text-sm font-light text-(--text) font-mono">{fareText(fastest, en) ?? (en ? "Fare: see the official site" : "票價：請查官方")}</p>
                  {fareSpan(a, en) && <p className="mt-0.5 text-xs font-light text-(--muted) font-mono">{fareSpan(a, en)}</p>}
                  {a.intl && (
                    <p className="mt-1 text-xs font-light text-(--muted) leading-relaxed text-pretty">
                      {(() => {
                        const t = intlTotals(a)[0];
                        const m = t ? rangeText(t.shuttleMin, t.shuttleMax) : "";
                        return en ? (a.intl.add?.en ?? "International arrivals: add about {m} minutes for the free shuttle bus first.").replace("{m}", m) : (a.intl.add?.zh ?? "國際線落地要先搭免費接駁巴士，再加約 {m} 分鐘。").replace("{m}", m);
                      })()}
                    </p>
                  )}
                  <p className="mt-3 flex items-center justify-between text-xs text-(--accent)">
                    <span>{en ? "How to ride, step by step" : "看怎麼搭"}</span>
                    <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
                  </p>
                </Link>
              ),
            };
          })}
        />
      </div>
      <EntrySection en={en} />
      <ToolFaq href="/tools/airport-to-city" locale={locale} />
      <SourcesNote sources={sources} en={en} />
    </PageShell>
  );
}
