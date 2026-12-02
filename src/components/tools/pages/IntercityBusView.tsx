import Link from "next/link";
import JsonLd from "@/components/ui/JsonLd";
import PageShell from "@/components/layout/PageShell";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import DatasetJsonLd from "@/components/tools/DatasetJsonLd";
import { BusPicker, DayTimeline } from "@/components/tools/IntercityBusClient";
import { breadcrumbLd } from "@/lib/site/json-ld";
import {
  BUS_PAIRS,
  CITIES,
  DATA_FILE,
  DATA_UPDATED,
  HUB_FAQ,
  LICENSE,
  SOURCE,
  durText,
  hhmm,
  opName,
  opNeedsLang,
  pairFaq,
  pickSummaries,
  type BusPair,
  type DirStat,
} from "@/lib/tools/intercity-bus";
import { toolPath } from "@/lib/tools/tool-en";
import type { Locale } from "@/lib/i18n/config";

// 西部幹線國道客運（2026-12-02）：總覽（選兩個城市）＋每個城市對一頁（班次時間軸、業者比較）。中英共用的畫面。
// 手機優先：第一屏就是兩個選單加一張結果卡；時間軸用 HTML 長條（不用 SVG 縮放），點擊範圍 ≥44px。資料與規則在 lib/tools/intercity-bus.ts。
const linkCls = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const BASE = "/tools/intercity-bus";

function SectionTitle({ children }: { children: string }) {
  return <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{children}</h2>;
}

/** 英文頁上的中文站名要標 lang，避免被當成漏翻 */
function Zh({ children, en }: { children: string; en: boolean }) {
  return <span lang={en ? "zh-Hant" : undefined}>{children}</span>;
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-sm border border-(--border) bg-(--surface) px-3 py-3">
      <dt className="text-xs font-light text-(--muted)">{label}</dt>
      <dd className="mt-1 text-xl font-light text-(--text) font-mono tabular-nums">{value}</dd>
      {sub && <dd className="mt-0.5 text-xs font-light text-(--muted)">{sub}</dd>}
    </div>
  );
}

function Direction({ d, en }: { d: DirStat; en: boolean }) {
  const f = en ? d.from.en : d.from.zh;
  const t = en ? d.to.en : d.to.zh;
  const maxWd = Math.max(1, ...d.ops.map((o) => o.wd));
  const id = `${d.from.slug}-to-${d.to.slug}`;
  return (
    <section id={id} className="mb-12 scroll-mt-24">
      <h2 className="mb-1 text-lg font-normal text-(--text)">
        {f} → {t}
      </h2>
      <p className="mb-4 text-sm font-light text-(--muted)">
        {en ? `Scheduled departures from the first stop in ${f} to the first stop in ${t}.` : `從${f}第一個站發車，到${t}第一個站為止。`}
      </p>
      <dl className="grid grid-cols-2 gap-2">
        <Stat label={en ? "Weekday departures" : "平日班次"} value={`${d.wd}`} sub={d.headway ? (en ? `about every ${d.headway} min, 06–22` : `06–22 點約每 ${d.headway} 分一班`) : undefined} />
        <Stat label={en ? "Sunday departures" : "假日（週日）班次"} value={`${d.su}`} />
        <Stat label={en ? "Travel time" : "表定行車時間"} value={durText(d.med, en)} sub={en ? `${durText(d.min, en)} to ${durText(d.max, en)}` : `${durText(d.min, en)}～${durText(d.max, en)}`} />
        <Stat label={en ? "First / last" : "首班／末班"} value={`${hhmm(d.first)}–${hhmm(d.last)}`} />
      </dl>

      <div className="mt-6">
        <h3 className="mb-2 text-sm font-normal text-(--text)">{en ? "When do buses leave?" : "幾點最密？"}</h3>
        <DayTimeline wd={d.hourWd} su={d.hourSu} en={en} name={`${f} → ${t}`} />
        <details className="mt-3 rounded-sm border border-(--border)">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-light text-(--text)">{en ? "All weekday departure times" : "平日全部發車時間"}</summary>
          <ul className="grid gap-1 px-4 pb-4 text-sm font-mono tabular-nums">
            {Array.from({ length: 24 }, (_, h) => h)
              .filter((h) => d.hourWd[h] > 0)
              .map((h) => (
                <li key={h} className="flex gap-3">
                  <span className="w-12 shrink-0 text-(--muted)">{String(h).padStart(2, "0")}:00</span>
                  <span className="text-(--text) leading-relaxed">
                    {d.timesWd
                      .filter((m) => Math.floor(m / 60) === h)
                      .map((m) => String(m % 60).padStart(2, "0"))
                      .join(" ")}
                  </span>
                </li>
              ))}
          </ul>
        </details>
      </div>

      <div className="mt-6">
        <h3 className="mb-2 text-sm font-normal text-(--text)">{en ? "Operators" : "業者比較"}</h3>
        <ul className="grid gap-2">
          {d.ops.map((o) => (
            <li key={o.zh} className="rounded-sm border border-(--border) bg-(--surface) px-4 py-3">
              <p className="text-sm font-normal text-(--text)">{opNeedsLang(o, en) ? <Zh en={en}>{opName(o, en)}</Zh> : opName(o, en)}</p>
              <p className="mt-0.5 text-xs font-light text-(--muted) font-mono">
                {en ? "Routes " : "路線 "}
                {o.routes.slice(0, 8).join(" · ")}
                {o.routes.length > 8 ? " …" : ""}
              </p>
              <div className="mt-2 h-1.5 rounded-full bg-(--bg)" aria-hidden>
                <div className="h-full rounded-full bg-(--accent)/70" style={{ width: `${(o.wd / maxWd) * 100}%` }} />
              </div>
              <p className="mt-2 text-sm font-light text-(--text) font-mono tabular-nums">
                {en ? `${o.wd} weekday · ${o.su} Sunday · ${durText(o.med, en)} · ${hhmm(o.first)}–${hhmm(o.last)}` : `平日 ${o.wd} 班 · 假日 ${o.su} 班 · ${durText(o.med, en)} · ${hhmm(o.first)}–${hhmm(o.last)}`}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6">
        <h3 className="mb-2 text-sm font-normal text-(--text)">{en ? "Common boarding and arrival stops" : "常見上下車站"}</h3>
        <p className="text-sm font-light text-(--text) leading-relaxed">
          <span className="text-(--muted)">{en ? "Board: " : "上車："}</span>
          {d.fromStops.map((s, i) => (
            <span key={s.name}>
              {i > 0 && (en ? ", " : "、")}
              <Zh en={en}>{s.name}</Zh>
              <span className="text-xs text-(--muted)"> ×{s.count}</span>
            </span>
          ))}
        </p>
        <p className="mt-1 text-sm font-light text-(--text) leading-relaxed">
          <span className="text-(--muted)">{en ? "Arrive: " : "到站："}</span>
          {d.toStops.map((s, i) => (
            <span key={s.name}>
              {i > 0 && (en ? ", " : "、")}
              <Zh en={en}>{s.name}</Zh>
              <span className="text-xs text-(--muted)"> ×{s.count}</span>
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}

function Sources({ en }: { en: boolean }) {
  return (
    <ToolNote locale={en ? "en" : "zh-Hant"}>
      <p>
        {en ? `Data dated ${DATA_UPDATED}. ` : `資料日期：${DATA_UPDATED}。`}
        {en
          ? "Scheduled departures only, not live arrivals: holiday extra runs, suspensions and traffic are not included. Weekday means a Wednesday timetable and Sunday means a Sunday timetable. Travel time is measured from the first stop in the departure city to the first stop in the arrival city. Highway coaches only: routes tagged as using a national freeway, routes of 150 km or more, and 60 km or more segments averaging 50 km/h or faster. No fares: the source data has none."
          : "只有表定班次，不是即時到站：連假加班車、臨時停駛、塞車都不在裡面。平日用週三的時刻表、假日用週日的。行車時間從出發城市的第一個站算到抵達城市的第一個站。只收國道客運：路線標示走國道、全程 150 公里以上、或這一段 60 公里以上且平均時速 50 以上。資料沒有票價，所以不寫票價。"}
      </p>
      <p>
        {en ? "Source: " : "資料來源："}
        <a href={SOURCE.url} target="_blank" rel="noopener noreferrer" className={linkCls}>
          {en ? SOURCE.labelEn : SOURCE.label}
        </a>
        {en ? "; license: " : "；授權："}
        <a href={LICENSE.url} target="_blank" rel="noopener noreferrer" className={linkCls}>
          {en ? LICENSE.labelEn : LICENSE.label}
        </a>
        {en ? ". Organized by PINGWEI LI: " : "。整理：PINGWEI LI，"}
        <a href={DATA_FILE} className={linkCls}>
          {en ? "download the JSON" : "下載整理後的 JSON"}
        </a>
        {en ? "." : "。"}
      </p>
    </ToolNote>
  );
}

function PairNav({ locale, current }: { locale: Locale; current?: string }) {
  const en = locale === "en";
  return (
    <nav aria-label={en ? "City pairs" : "城市組合"} className="mb-10">
      <SectionTitle>{en ? "All city pairs" : "所有城市組合"}</SectionTitle>
      <ul className="flex flex-wrap gap-2">
        {BUS_PAIRS.map((p) => {
          const text = en ? `${p.a.en} – ${p.b.en}` : `${p.a.zh}・${p.b.zh}`;
          return (
            <li key={p.slug}>
              {p.slug === current ? (
                <span aria-current="page" className="inline-flex min-h-11 items-center rounded-sm border border-(--accent) bg-(--accent-light) px-3 text-sm text-(--text)">
                  {text}
                </span>
              ) : (
                <Link
                  href={toolPath(locale, `${BASE}/${p.slug}`)}
                  className="inline-flex min-h-11 items-center rounded-sm border border-(--border) bg-(--surface) px-3 text-sm text-(--muted) hover:border-(--accent) hover:text-(--accent) transition-colors"
                >
                  {text}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function IntercityBusHubView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const sums = pickSummaries();
  const rows = Object.fromEntries(
    Object.entries(sums).map(([k, s]) => [
      k,
      { wd: s.wd, su: s.su, med: durText(s.med, en), first: s.first, last: s.last, headway: s.headway, ops: s.ops.map((o) => opName(o, en)) },
    ]),
  );
  const hrefs = Object.fromEntries(
    BUS_PAIRS.flatMap((p) => [
      [`${p.a.code}>${p.b.code}`, toolPath(locale, `${BASE}/${p.slug}`)],
      [`${p.b.code}>${p.a.code}`, toolPath(locale, `${BASE}/${p.slug}`)],
    ]),
  );
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? "Tools" : "返回小工具"}
      eyebrow="Tools · Intercity Bus"
      title={en ? "Highway coaches on Taiwan's western corridor" : "西部國道客運：台北、台中、高雄…一天幾班、要多久"}
      intro={
        en
          ? "Pick two cities for the scheduled travel time, how many buses a day, first and last departures and which operators run them. Only the main western cities, from the government's open timetable data."
          : "選兩個城市，看表定要多久、一天幾班、首末班幾點、哪幾家業者在跑。只收西部幹線的主要城市，資料來自政府公開的時刻表。"
      }
    >
      <ToolJsonLd href={BASE} locale={locale} />
      <DatasetJsonLd tool="intercity-bus" locale={locale} />
      <BusPicker
        cities={CITIES.map((c) => ({ code: c.code, label: en ? c.en : c.zh }))}
        rows={rows}
        hrefs={hrefs}
        initialFrom="TPE"
        initialTo="TXG"
        en={en}
      />
      <div className="mt-10">
        <PairNav locale={locale} />
      </div>
      <section className="mb-10">
        <SectionTitle>{en ? "What the numbers mean" : "數字怎麼來的"}</SectionTitle>
        <ul className="space-y-2 text-sm font-light text-(--text) leading-relaxed text-pretty">
          <li>{en ? "Departures are counted from the first stop in the departure city; buses that continue south are counted in every later city they serve." : "班次從出發城市的第一個站算；繼續往南開的車，後面每個有停的城市都各算一次。"}</li>
          <li>{en ? "Taoyuan and Taipei include many commuter coaches, which is why that pair has so many departures." : "台北、桃園之間有很多通勤國道客運，所以班次特別多。"}</li>
          <li>{en ? "No fares: the source data has none." : "資料沒有票價，所以不寫票價。"}</li>
        </ul>
      </section>
      <ToolFaq href={BASE} locale={locale} items={HUB_FAQ.map((f) => ({ q: en ? (f.qEn ?? f.q) : f.q, a: en ? (f.aEn ?? f.a) : f.a, source: f.source && { ...f.source, label: en ? (f.source.labelEn ?? f.source.label) : f.source.label } }))} />
      <Sources en={en} />
    </PageShell>
  );
}

export function IntercityBusPairView({ p, locale = "zh-Hant" }: { p: BusPair; locale?: Locale }) {
  const en = locale === "en";
  const a = en ? p.a.en : p.a.zh;
  const b = en ? p.b.en : p.b.zh;
  const dirs = [p.ab, p.ba].filter((d): d is DirStat => d !== null && d.wd + d.su > 0);
  const faq = pairFaq(p);
  return (
    <PageShell
      locale={locale}
      backHref={toolPath(locale, BASE)}
      backLabel={en ? "Intercity bus" : "返回國道客運"}
      eyebrow="Tools · Intercity Bus"
      title={en ? `Highway bus ${a} ⇄ ${b}: schedule, travel time, operators` : `${a}⇄${b}國道客運：班次、時間、業者`}
      intro={
        en
          ? `Scheduled highway coaches between ${a} and ${b}: how many a day, when they run, how long they take and who operates them. Data dated ${DATA_UPDATED}.`
          : `${a}和${b}之間的國道客運：一天幾班、幾點最密、要多久、哪幾家在跑。資料日期 ${DATA_UPDATED}。`
      }
    >
      <JsonLd
        data={breadcrumbLd([
          { name: en ? "Home" : "首頁", path: en ? "/en" : "" },
          { name: en ? "Tools" : "小工具", path: toolPath(locale, "/tools") },
          { name: en ? "Intercity bus" : "國道客運", path: toolPath(locale, BASE) },
          { name: `${a} ⇄ ${b}`, path: toolPath(locale, `${BASE}/${p.slug}`) },
        ])}
      />
      <nav aria-label={en ? "Direction" : "方向"} className="mb-8">
        <ul className="flex flex-wrap gap-2">
          {dirs.map((d) => (
            <li key={d.from.code}>
              <a
                href={`#${d.from.slug}-to-${d.to.slug}`}
                className="inline-flex min-h-11 items-center rounded-sm border border-(--border) bg-(--surface) px-3 text-sm text-(--text) hover:border-(--accent) transition-colors"
              >
                {en ? `${d.from.en} → ${d.to.en}` : `${d.from.zh} → ${d.to.zh}`}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {dirs.map((d) => (
        <Direction key={d.from.code} d={d} en={en} />
      ))}
      <p className="mb-10 text-xs font-light text-(--muted) leading-relaxed">
        {en ? `${p.a.en}: ${p.a.areaEn}. ${p.b.en}: ${p.b.areaEn}.` : `${p.a.zh}＝${p.a.areaZh}；${p.b.zh}＝${p.b.areaZh}。`}
      </p>
      <PairNav locale={locale} current={p.slug} />
      <ToolFaq
        href={`${BASE}/${p.slug}`}
        locale={locale}
        items={faq.map((f) => ({ q: en ? (f.qEn ?? f.q) : f.q, a: en ? (f.aEn ?? f.a) : f.a, source: f.source && { ...f.source, label: en ? (f.source.labelEn ?? f.source.label) : f.source.label } }))}
      />
      <Sources en={en} />
    </PageShell>
  );
}
