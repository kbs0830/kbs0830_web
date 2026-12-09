import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { dataFile } from "@/shared/server/data-file";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import PlaneSilhouette from "@/features/radar/components/PlaneSilhouette";
import { DEX_CATALOG, DEX_GROUPS, DEX_HIDDEN, type DexEntry } from "@/features/radar/lib/aircraft-dex";
import { monthDay } from "@/shared/format";
import { dex, readState } from "@scripts/lib/radar.js";
import { twDate } from "@scripts/lib/tw-time.js";
import { localeHref, type Locale } from "@/shared/i18n/config";

// /radar/zukan 跟 /en/radar/zukan 共用的畫面（2026-12-02）。metadata 在各自的 page.tsx。
// 資料：scripts/lib/radar.js 的 state.dex（每種機型的初見日期、累計架次，永久保留）。只有機型、日期、架次——沒有位置、時間、識別碼。

type Seen = { code: string; first: string; n: number };

// 2026-11-30（美編）：原本點亮的 28 張卡全是實心藍飛機，整頁都是強調色；「初見 11/22」也重複了 25 次（雷達那天開始收）。
// 改成：點亮＝灰色剪影，藍色只給「最近 7 天才第一次收到」的機型（加「新」）；初見日期等於第一天的不寫日期。
const NEW_DAYS = 7;
/** 台灣日期 N 天前（YYYY-MM-DD）——放元件外：Cache Components 下 Date.now() 不能在元件本體呼叫 */
function taipeiDaysAgo(n: number) {
  return twDate(Date.now() - n * 864e5);
}

function Shell({ children, intro, locale }: { children: React.ReactNode; intro?: string; locale: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      locale={locale}
      backHref={localeHref(locale, "/radar")}
      backLabel={en ? "Back to home radar" : "返回自家雷達"}
      eyebrow="My Radar · Zukan"
      title={en ? <>Aircraft Dex</> : <>機體図鑑</>}
      intro={intro ?? (en ? "The aircraft types the home radar has received. Types received are lit up, ones not yet received are faint silhouettes, and types first received in the last 7 days are marked blue." : "自家雷達收到過的機型。收到過的點亮、還沒收到的是淡淡的剪影；最近 7 天第一次收到的標成藍色。")}
    >
      {children}
    </PageShell>
  );
}

function Card({ entry, seen, isNew, sinceStart, en }: { entry: DexEntry; seen?: Seen; isNew: boolean; sinceStart: boolean; en: boolean }) {
  const on = Boolean(seen);
  return (
    <li
      className={`relative border rounded-sm p-3 flex flex-col items-center text-center ${on ? "border-(--border) bg-(--bg)" : "border-dashed border-(--border) bg-transparent"}`}
    >
      {isNew && <span className="absolute top-1.5 left-2 text-xs text-(--accent)">{en ? "New" : "新"}</span>}
      {on && entry.rare && (
        <span lang="ja" className="absolute top-1.5 right-1.5 font-mono text-[11px] sm:text-[10px] tracking-wide text-(--warn)">
          珍しい
        </span>
      )}
      <PlaneSilhouette kind={entry.kind} className={`w-11 h-11 ${isNew ? "text-(--accent)" : on ? "text-(--muted)" : "text-(--border)"}`} />
      <p className="mt-2 font-mono text-[11px] tracking-wide text-(--muted)">{entry.code}</p>
      <p className={`text-[13px] leading-snug ${on ? "text-(--text)" : "text-(--muted)"}`}>{on ? entry.name.replace(/^(Airbus|Boeing) /, "") : en ? "???" : "？？？"}</p>
      {seen && (
        <p className="mt-1 font-mono text-[11px] sm:text-[10px] text-(--muted) leading-relaxed">
          {sinceStart ? (
            <>×{seen.n}</>
          ) : (
            <>
              {en ? "First seen" : "初見"} {monthDay(seen.first)}
              <span className="hidden sm:inline"> · </span>
              <br className="sm:hidden" />×{seen.n}
            </>
          )}
        </p>
      )}
    </li>
  );
}

async function ZukanContent({ locale }: { locale: Locale }) {
  const en = locale === "en";
  await connection(); // 即時資料（Cache Components）
  const seenList = dex(readState(dataFile("RADAR_FILE", "radar.json"))) as Seen[];
  const seen = new Map(seenList.map((s) => [s.code, s]));
  const total = DEX_CATALOG.size;
  const lit = [...DEX_CATALOG.keys()].filter((c) => seen.has(c)).length;
  const extra = seenList.filter((s) => !DEX_CATALOG.has(s.code) && !DEX_HIDDEN.has(s.code));
  const start = seenList.map((s) => s.first).toSorted()[0]; // 雷達開始收的那天
  const newSince = taipeiDaysAgo(NEW_DAYS - 1);
  const isNew = (s?: Seen) => Boolean(s && s.first !== start && s.first >= newSince);
  const newCount = [...DEX_CATALOG.keys()].filter((c) => isNew(seen.get(c))).length;
  const newest = seenList.filter((s) => !DEX_HIDDEN.has(s.code)).toSorted((a, b) => b.first.localeCompare(a.first))[0];

  return (
    <Shell locale={locale}>
      <div className="mb-10">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between mb-2">
          <p className="font-mono text-xs text-(--muted) tracking-wide">
            {en ? "Lit up" : "點亮"} <span className="text-(--text) text-base">{lit}</span> / {total}
            {newCount > 0 && <span className="text-(--accent)">{en ? ` · ${newCount} new this week` : ` · 這週新增 ${newCount}`}</span>}
            {extra.length > 0 && <span>{en ? ` (${extra.length} more not on the list)` : `（另外 ${extra.length} 種不在清單裡）`}</span>}
          </p>
          {newest && (
            <p className="font-mono text-[11px] text-(--muted)">
              {en ? "Latest: " : "最新："}{DEX_CATALOG.get(newest.code)?.name ?? newest.code}{en ? ` (${monthDay(newest.first)})` : `（${monthDay(newest.first)}）`}
            </p>
          )}
        </div>
        <div className="h-1 bg-(--surface) rounded-full overflow-hidden">
          <div className="h-full bg-(--accent) rounded-full" style={{ width: `${(lit / total) * 100}%` }} />
        </div>
      </div>

      {DEX_GROUPS.map((g) => (
        <section key={g.en} className="mb-10">
          <SectionHeading en={en ? undefined : g.en}>{en ? g.en : g.title}</SectionHeading>
          <ul className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {g.entries.map((e) => (
              <Card en={en} key={e.code} entry={e} seen={seen.get(e.code)} isNew={isNew(seen.get(e.code))} sinceStart={seen.get(e.code)?.first === start} />
            ))}
          </ul>
        </section>
      ))}

      {extra.length > 0 && (
        <section className="mb-10">
          <SectionHeading en={en ? undefined : "Uncatalogued"}>{en ? "Not on the list" : "清單外"}</SectionHeading>
          <ul className="flex flex-wrap gap-2">
            {extra.map((s) => (
              <li key={s.code} className="border border-(--border) rounded-sm px-3 py-1.5 font-mono text-xs text-(--text)">
                {s.code} <span className="text-(--muted)">· {monthDay(s.first)} · ×{s.n}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-12 text-xs text-(--muted) font-light leading-relaxed">
        {en
          ? "Aircraft types are looked up from the identifier the aircraft broadcasts in a public database (adsbdb.com); ones that cannot be looked up are not counted. The counts are the sum of \u201cdifferent aircraft received each day\u201d, so the same aircraft counts once a day. Military aircraft are not listed. Recording started on 2026-11-21; entries with a count but no date were there from the moment the radar started receiving. Live numbers are on the "
          : "機型是拿飛機的識別碼查公開資料庫（adsbdb.com）得到的，查不到的不算。架次是「每天收到幾架不同的飛機」加總，同一架一天只算一次。軍機不列。資料從 2026-11-21 開始記；只寫收到次數、沒寫日期的，是雷達一開始收就有的。即時的數字在 "}
        <Link href={localeHref(locale, "/radar")} className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
          {en ? "home radar" : "自家雷達"}
        </Link>
        {en ? " page." : "。"}
      </p>
    </Shell>
  );
}

export default function ZukanView({ locale = "zh-Hant" }: { locale?: Locale }) {
  return (
    // minHeight：載入中頁尾不要出現在第一屏（同 /2026，2026-12-01）
    <Suspense fallback={<Shell locale={locale}><LoadingBlock label={locale === "en" ? "Loading…" : undefined} minHeight={1000} /></Shell>}>
      <ZukanContent locale={locale} />
    </Suspense>
  );
}
