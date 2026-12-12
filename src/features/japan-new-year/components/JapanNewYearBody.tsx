import Link from "next/link";
import CollapsePanel from "@/shared/ui/CollapsePanel";
import JapanNewYearTimeline, { type NyTimelineRow } from "@/features/japan-new-year/components/JapanNewYearTimeline";
import { NEW_YEAR_CHECKED, NY_AFTER, NY_DAYS, NY_GROUPS, nySummary, type NyFact, type NyKind, type NySrc, type NyStatus } from "@/features/japan-new-year/lib/japan-new-year";
import { toolPath } from "@/shared/registry/tool-en";
import type { Locale } from "@/shared/i18n/config";

// 2026-12-06 重做（全站 UI/UX 健檢包 D）：原本一天一張大卡、每條都掛「官方公告／去年公告」標籤，手機 9.8 屏。
// 現在：一句總結（nySummary 從資料算）→ 日期 × 業別的時間軸（點一天才展開那天的細節與出處）→ 圖例只說一次 → 按業別看收進 CollapsePanel。

const h2 = "text-sm font-normal text-(--text) tracking-wide";
const srcLink = "inline-flex min-h-11 items-center text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

const KIND: Record<NyKind, { zh: string; en: string; mark: string }> = {
  official: { zh: "法令、今年的官方公告或官方現行說明", en: "Law, this year's official notice or the operator's current statement", mark: "●" },
  lastYear: { zh: "去年的公告，今年還沒出", en: "Last year's notice; this year's is not out", mark: "○" },
  check: { zh: "沒有統一規定或我沒讀到，請查官方", en: "No single rule or not found; check official", mark: "" },
};
const STATUS_SHORT: Record<NyStatus, { zh: string; en: string }> = {
  closed: { zh: "休", en: "Closed" },
  open: { zh: "開", en: "Open" },
  mostly: { zh: "大多開", en: "Mostly" },
  changed: { zh: "假日班", en: "Hol." },
  unknown: { zh: "看公告", en: "Check" },
};
const STATUS_LONG: Record<NyStatus, { zh: string; en: string }> = {
  closed: { zh: "休息", en: "Closed" },
  open: { zh: "開放", en: "Open" },
  mostly: { zh: "大多營業，個別店舖可能休", en: "Mostly open; some stores may close" },
  changed: { zh: "有開，假日時刻", en: "Running, holiday timetable" },
  unknown: { zh: "看各家公告", en: "Check each notice" },
};

/** 出處：一個連結一行高 44px，連結之間用頓號／逗號 */
function Sources({ src, en }: { src: NySrc[]; en: boolean }) {
  if (src.length === 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-xs text-(--muted) font-light">
      <span>{en ? "Source:" : "出處："}</span>
      {src.map((s) => (
        <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" lang={en ? undefined : "ja"} className={srcLink}>
          {en ? s.labelEn : s.label}
        </a>
      ))}
    </p>
  );
}

function Fact({ f, en }: { f: NyFact; en: boolean }) {
  const k = KIND[f.kind];
  return (
    <li className="border-t border-(--border) pt-2 first:border-t-0 first:pt-0">
      <p className="text-sm text-(--text) font-light leading-relaxed text-pretty">
        {k.mark && (
          <span aria-hidden className={`mr-1.5 text-[10px] align-[0.15em] ${f.kind === "official" ? "text-(--accent)" : "text-(--muted)"}`}>
            {k.mark}
          </span>
        )}
        <span className="sr-only">{en ? `${k.en}: ` : `${k.zh}：`}</span>
        {en ? f.en : f.zh}
      </p>
      <Sources src={f.src} en={en} />
    </li>
  );
}

export default function JapanNewYearBody({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const related = [
    { href: "/tools/japan-entry", zh: "日本入境懶人包", en: "Japan entry guide" },
    // 中文版的福岡一日遊已併進城市間交通的 #fukuoka 分頁（2026-12-10）；英文一日遊頁先留著，所以英文版連 hrefEn
    { href: "/tools/japan-intercity#fukuoka", hrefEn: "/tools/fukuoka-day-trips", zh: "福岡一日遊交通", en: "Fukuoka day trips" },
    { href: "/tools/fukuoka-weather/12", zh: "福岡 12 月天氣與穿搭", en: "Fukuoka weather in December" },
    { href: "/tools/tokyo-weather/12", zh: "東京 12 月天氣與穿搭", en: "Tokyo weather in December" },
    { href: "/tools/osaka-weather/12", zh: "大阪 12 月天氣與穿搭", en: "Osaka weather in December" },
    { href: "/tools/fukuoka-weather/1", zh: "福岡 1 月天氣與穿搭", en: "Fukuoka weather in January" },
    { href: "/tools/tokyo-weather/1", zh: "東京 1 月天氣與穿搭", en: "Tokyo weather in January" },
    { href: "/tools/osaka-weather/1", zh: "大阪 1 月天氣與穿搭", en: "Osaka weather in January" },
    { href: "/tools/jpy", zh: "日幣換匯比價", en: "Yen exchange comparison" },
    { href: "/tools/jp-holidays?y=2027", zh: "台日連休對照（2027）", en: "Taiwan × Japan holidays (2027)" },
  ];

  const pick = <T extends { zh: string; en: string }>(x: T) => (en ? x.en : x.zh);
  const days = NY_DAYS.map((d) => ({
    id: d.id,
    md: en ? d.enMd.split(" ")[0] : d.md,
    week: en ? `${d.enMd.split(" ")[1]} ${d.enWeek.split(",")[0]}` : d.zhWeek.split("・")[0],
    tag: en ? d.enTag : d.zhTag,
  }));
  const rows: NyTimelineRow[] = NY_GROUPS.map((g) => ({
    id: g.id,
    label: en ? g.en : g.zh,
    note: en ? g.gridNoteEn : g.gridNote,
    cells: g.grid.map((c, i) => ({
      ...c,
      sr: `${en ? NY_DAYS[i].enMd : NY_DAYS[i].md} ${en ? g.en : g.zh}${en ? ": " : "："}${pick(STATUS_LONG[c.s])}${c.note ? ` ${c.note}` : ""}${en ? ` (${KIND[c.kind].en})` : `（${KIND[c.kind].zh}）`}`,
    })),
  }));
  const panels = NY_DAYS.map((d) => (
    <article key={d.id} aria-labelledby={`${d.id}-h`} className="border-l-2 border-(--accent) pl-4">
      <h3 id={`${d.id}-h`} className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-serif text-xl font-normal text-(--text)">{en ? d.enMd : d.md}</span>
        <span className="text-sm text-(--muted) font-light">{en ? d.enWeek : `（${d.zhWeek}）`}</span>
        {(en ? d.enTag : d.zhTag) && <span className="text-xs text-(--muted) font-light">{en ? d.enTag : d.zhTag}</span>}
      </h3>
      <ul className="mt-3 space-y-2">
        {d.facts.map((f) => (
          <Fact key={f.zh.slice(0, 24)} f={f} en={en} />
        ))}
      </ul>
    </article>
  ));

  return (
    <>
      <p className="text-xs text-(--muted) font-light">{en ? `Checked on: ${NEW_YEAR_CHECKED}` : `資料查證日：${NEW_YEAR_CHECKED}`}</p>

      {/* 一句總結：從 NY_GROUPS 的格子算，資料改了這句跟著變 */}
      <p data-ny-summary className="mt-3 border-l-2 border-(--accent) pl-4 text-base font-normal text-(--text) leading-relaxed text-pretty">
        {nySummary(en)}
      </p>

      <section aria-labelledby="ny-days" className="mt-8">
        <h2 id="ny-days" className={h2}>{en ? "29 Dec 2026 – 3 Jan 2027 at a glance" : "2026/12/29 – 2027/1/3 一覽"}</h2>
        <p className="mt-1 mb-3 text-xs text-(--muted) font-light leading-relaxed text-pretty">
          {en
            ? "This table uses Fukuoka as the example: for Tokyo or Osaka, check the local operators' notices. Tap a day for details and sources. Railways, post offices and stores usually publish in mid-December."
            : "這張表以福岡為例；東京、大阪看當地業者的公告。點日期看當天細節與出處。鐵路、郵局、店家的公告多半 12 月中旬才出。"}
        </p>
        <JapanNewYearTimeline
          days={days}
          rows={rows}
          status={{ closed: pick(STATUS_SHORT.closed), open: pick(STATUS_SHORT.open), mostly: pick(STATUS_SHORT.mostly), changed: pick(STATUS_SHORT.changed), unknown: pick(STATUS_SHORT.unknown) }}
          panels={panels}
          label={en ? "Opening by day and type of place" : "每天各業別開或休"}
          hint={en ? "Pick a day above to see that day's details and official sources." : "點上面的日期，看那天的細節與官方出處。"}
          legend={{
            title: en ? "Legend" : "圖例",
            status: { closed: pick(STATUS_LONG.closed), open: pick(STATUS_LONG.open), mostly: pick(STATUS_LONG.mostly), changed: pick(STATUS_LONG.changed), unknown: pick(STATUS_LONG.unknown) },
            official: pick(KIND.official),
            lastYear: pick(KIND.lastYear),
            officialTag: en ? "Solid dot:" : "實心圓點：",
            lastYearTag: en ? "Hollow ring:" : "空心圈：",
          }}
        />
        <div className="mt-6 border-l border-(--border) pl-4">
          <p className="text-sm text-(--muted) font-light leading-relaxed text-pretty">{en ? NY_AFTER.en : NY_AFTER.zh}</p>
          <Sources src={NY_AFTER.src} en={en} />
        </div>
      </section>

      <CollapsePanel className="mt-10" title={en ? "By type of place" : "按業別看 · By type"} hint={en ? "Tips and sources for each kind of place" : "每一類的建議與出處"}>
        <dl className="divide-y divide-(--border)">
          {NY_GROUPS.map((g) => (
            <div key={g.id} className="py-3 first:pt-0">
              <dt className="text-sm font-normal text-(--text)">{en ? g.en : g.zh}</dt>
              <dd className="mt-1 text-sm text-(--muted) font-light leading-relaxed text-pretty">{en ? g.enBody : g.zhBody}</dd>
              <dd><Sources src={g.src} en={en} /></dd>
            </div>
          ))}
        </dl>
      </CollapsePanel>

      <section aria-labelledby="ny-related" className="mt-12">
        <h2 id="ny-related" className={h2}>{en ? "Related tools" : "相關工具"}</h2>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {related.map((r) => (
            <li key={r.href}>
              <Link href={toolPath(locale, (en && r.hrefEn) || r.href)} className="flex h-full min-h-11 items-center border border-(--border) rounded-sm bg-(--surface) px-3 py-2 text-sm font-light leading-snug hover:border-(--accent) transition-colors">
                {en ? r.en : r.zh}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
