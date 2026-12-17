"use client";

import { useState, useSyncExternalStore } from "react";
import { addDays, weekdayOf } from "@/features/jp-holidays/lib/jp-holidays";
import { CAL_TAIL, MAX_LEAVE, dayInfo, enumeratePlans, jpPeriods, pickFreePlans, pickPlans, type DayInfo, type Plan } from "@/features/leave-planner/lib/planner";
import { TW_CAL, TW_SOURCE_DGPA, TW_VERIFIED } from "@/features/leave-planner/lib/tw-calendar";
import { KIND_LABEL, KIND_SHORT, RATING, RATING_RANK, T, jpName, langOf, list, md, mdw, range, twName, type Lang } from "@/features/leave-planner/lib/labels";
import { DayStrip, HATCH, JpBar, Legend, WEEK_HEAD, kindClass, kindOf, weeksCovering } from "@/features/leave-planner/components/DayParts";
import SortControl, { type SortOption } from "@/shared/ui/SortControl";
import { compareBy, useSortState } from "@/shared/client/use-sort";
import { p2, twYmd } from "@/shared/format";
import { scrollBehavior } from "@/shared/client/motion";
import type { Locale } from "@/shared/i18n/config";

// 台灣請假攻略 × 日本連假人潮（2026-12-10）：選年份、選能請幾天假，列出最值得的連休方案，並標出同一段時間日本是不是連假。
// 算法與資料在 features/leave-planner/lib/（planner.ts、tw-calendar.ts）。輸入放網址（?y=2027&n=3）可以分享；不存任何訪客資料。
// 圖：每個方案有迷你日期條；點方案看週曆（點日期看台灣／日本各是什麼日子）；最下面全年一覽。

const JP = jpPeriods(TW_CAL.from, TW_CAL.to);
const ALL = enumeratePlans(TW_CAL, JP);
// 週曆、全年圖用到的每一天（辦公日曆範圍前後多留一點，跨年的方案才畫得完整）
const INFOS = new Map<string, DayInfo>();
for (let d = addDays(TW_CAL.from, -7); d <= addDays(TW_CAL.to, CAL_TAIL + 7); d = addDays(d, 1)) INFOS.set(d, dayInfo(TW_CAL, JP, d));

const YEARS = [2027, 2026] as const;
const noop = () => () => {};
// 不放 transition-colors：水合時網址參數把選項從預設換成 ?y=&n= 的值，漸變會讓答案句已是新答案、按鈕底色還在淡出舊的（約 0.2～0.5 秒，慢機更久）。使用者點擊之後才加（chipFade）
const chip = "min-h-11 min-w-11 rounded-sm border px-4 text-sm outline-hidden focus-visible:border-(--accent)";
const chipFade = "transition-colors";
const chipOn = "border-(--accent) bg-(--accent) text-(--bg)";
const chipOff = "border-(--field-border) text-(--text) hover:border-(--accent) hover:text-(--accent)";

const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** 點到某一天時的一句話：日期｜台灣｜日本 */
/** 括號、冒號：英文頁不能有全形標點（算漢字區段） */
const paren = (lang: Lang, s: string) => (lang === "en" ? ` (${s})` : `（${s}）`);
const colon = (lang: Lang) => (lang === "en" ? ": " : "：");

function describe(lang: Lang, info: DayInfo, leave: boolean) {
  const t = T[lang];
  const tw = info.unknown
    ? `${info.off ? t.twOff : t.twWork}${paren(lang, t.twUnknown)}`
    : leave
    ? t.twLeave
    : info.off
    ? `${t.twOff}${paren(lang, info.twName ? twName(lang, info.twName) : lang === "en" ? "weekend" : "週末")}`
    : t.twWork;
  const jp = info.jp ? KIND_LABEL[lang][info.jp.kind] : weekdayOf(info.date) % 6 === 0 ? t.jpWeekend : t.jpNormal;
  return { date: mdw(lang, info.date, true), tw, jp };
}

function PlanButton({ lang, p, on, onPick, leaveSet, testId = "lp-plan" }: { lang: Lang; p: Plan; on: boolean; onPick: () => void; leaveSet: ReadonlySet<string>; testId?: string }) {
  const t = T[lang];
  const r = RATING[lang][p.rating];
  const badge = p.rating === "go" ? "bg-(--accent) text-(--bg) border-(--accent)" : p.rating === "ok" ? "border-(--field-border) text-(--text)" : "bg-(--text) text-(--bg) border-(--text)";
  const names = list(lang, p.twNames.map((n) => twName(lang, n)));
  return (
    <button
      type="button"
      data-testid={testId}
      aria-pressed={on}
      onClick={onPick}
      className={`grid w-full grid-cols-[3.25rem_1fr] gap-x-4 gap-y-2 rounded-sm border p-3 text-left transition-colors outline-hidden focus-visible:border-(--accent) sm:grid-cols-[3.5rem_1fr_auto] ${on ? "border-(--accent) bg-(--surface)" : "border-(--border) hover:border-(--field-border)"}`}
    >
      <span className="flex flex-col items-center leading-none">
        <span className="font-mono text-3xl font-light text-(--accent)">{p.days}</span>
        <span className="mt-1 text-[11px] text-(--muted)">{lang === "en" ? "days" : "天"}</span>
      </span>
      <span className="min-w-0 space-y-1.5">
        <span className="block font-mono text-sm text-(--text)">
          <span className="whitespace-nowrap">{mdw(lang, p.start, p.start.slice(0, 4) !== p.end.slice(0, 4))}</span>
          {" → "}
          <span className="whitespace-nowrap">{mdw(lang, p.end, p.start.slice(0, 4) !== p.end.slice(0, 4))}</span>
        </span>
        <span className="block text-sm font-light text-(--text)">
          {t.leaveUnit(p.leave)}
          {p.leave > 0 && <span className="text-(--muted)">{lang === "en" ? ", " : "，"}{t.gain(p.days - p.leave)}</span>}
        </span>
        <span className="block text-xs font-light text-(--muted)">{names}</span>
        <DayStrip start={p.start} end={p.end} infos={INFOS} leaveSet={leaveSet} />
      </span>
      <span className="col-span-2 flex items-center gap-2 sm:col-span-1 sm:flex-col sm:items-end sm:gap-1">
        <span className={`inline-flex min-h-7 items-center rounded-sm border px-2.5 text-xs font-medium ${badge}`}>{r.name}</span>
        <span className="text-xs font-light text-(--muted) sm:text-right">{r.note}</span>
      </span>
    </button>
  );
}

function PlanDetail({ lang, p, leaveSet }: { lang: Lang; p: Plan; leaveSet: ReadonlySet<string> }) {
  const t = T[lang];
  const [pick, setPick] = useState<{ plan: string; date: string } | null>(null);
  const picked = pick && pick.plan === p.id ? pick.date : null;
  const d = picked ? describe(lang, INFOS.get(picked)!, leaveSet.has(picked)) : null;
  const weeks = weeksCovering(p.start, p.end);
  return (
    <div className="space-y-4">
      <div role="group" aria-label={t.detail} className="max-w-md space-y-1">
        <div aria-hidden className="grid grid-cols-7 gap-1 text-center font-mono text-[11px] text-(--muted)">
          {WEEK_HEAD[lang].map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0]} className="grid grid-cols-7 gap-1">
            {week.map((date) => {
              const info = INFOS.get(date)!;
              const inWindow = date >= p.start && date <= p.end;
              const kind = kindOf(info, leaveSet);
              const label = describe(lang, info, leaveSet.has(date));
              const first = date.slice(8) === "01" || date === weeks[0][0];
              return (
                <button
                  key={date}
                  type="button"
                  aria-pressed={picked === date}
                  aria-label={`${first ? md(lang, date) : Number(date.slice(8))}${kind === "leave" ? ` ${t.off}` : ""}, ${label.date}, ${t.tw} ${label.tw}, ${t.jp} ${label.jp}`}
                  onClick={() => setPick({ plan: p.id, date })}
                  className={`relative flex h-12 flex-col items-center justify-start border pt-1 text-xs outline-hidden focus-visible:ring-2 focus-visible:ring-(--text) aria-pressed:ring-2 aria-pressed:ring-(--text) aria-pressed:ring-offset-1 aria-pressed:ring-offset-(--bg) ${kindClass(kind, inWindow)}`}
                  style={kind === "leave" ? HATCH : undefined}
                >
                  <span className="font-mono leading-none">{first ? md(lang, date) : Number(date.slice(8))}</span>
                  {kind === "leave" && <>{" "}<span className="mt-0.5 text-[10px] leading-none">{t.off}</span></>}
                  {inWindow ? <JpBar jp={info.jp} /> : <JpBar jp={info.jp} className="opacity-60" />}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <Legend lang={lang} />
      <p data-testid="lp-dayinfo" aria-live="polite" className="min-h-12 text-sm font-light leading-relaxed text-(--text)">
        {d ? (
          <>
            <span className="font-mono text-(--accent)">{d.date}</span>
            <span className="block">{t.tw}{colon(lang)}{d.tw}</span>
            <span className="block">{t.jp}{colon(lang)}{d.jp}</span>
          </>
        ) : (
          <span className="text-(--muted)">{t.pickDay}</span>
        )}
      </p>
      <div className="space-y-1.5 border-t border-(--border) pt-3">
        <h3 className="font-mono text-[11px] tracking-wide text-(--muted)">{t.jpHits}</h3>
        {p.jp.length === 0 ? (
          <p className="text-sm font-light text-(--text)">{t.jpNone}</p>
        ) : (
          <ul className="space-y-1">
            {p.jp.map((h) => (
              <li key={h.period.start} className="text-sm font-light text-(--text)">
                <span className="font-normal">{KIND_SHORT[lang][h.period.kind]}</span>
                <span className="text-(--muted)">
                  {" "}
                  {md(lang, h.period.start)}{lang === "en" ? " – " : "～"}{md(lang, h.period.end)}
                  {h.period.names.length > 0 && (lang === "en" ? ` (${list(lang, h.period.names.map((n) => jpName(lang, n)))})` : `（${list(lang, h.period.names.map((n) => jpName(lang, n)))}）`)}
                </span>
                {lang === "en" ? ", " : "，"}
                {t.overlap(h.days)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function LeavePlanner({ locale = "zh-Hant" }: { locale?: Locale }) {
  const lang = langOf(locale);
  const t = T[lang];
  const today = useSyncExternalStore(noop, () => twYmd(Date.now()), () => "");
  // 網址參數（?y=2026&n=3）：用 useSyncExternalStore 讀、不用 useSearchParams——後者會讓整頁靜態 HTML 只剩 Suspense 的 fallback，搜尋引擎看不到方案清單。
  // 伺服器與水合前一律是預設（2027、請 3 天），水合後才換成網址上的值
  const search = useSyncExternalStore(noop, () => window.location.search, () => "");
  const q = new URLSearchParams(search);
  const [yearPick, setYear] = useState<number | null>(null);
  const [nPick, setN] = useState<number | null>(null);
  const year = yearPick ?? (q.get("y") === "2026" ? 2026 : 2027);
  const nRaw = Number(q.get("n"));
  const touched = yearPick !== null || nPick !== null;
  const n = nPick ?? (q.has("n") && Number.isInteger(nRaw) && nRaw >= 0 && nRaw <= MAX_LEAVE ? nRaw : 3);
  const [selId, setSelId] = useState<string | null>(null);
  const [sort, setSort] = useSortState("sort", ["days", "date", "crowd"] as const, { key: "days", dir: "desc" });

  // 點方案卡：詳細在清單下面，手機上看起來像沒反應。詳細的標題不在畫面上半部時，捲到它（尊重 prefers-reduced-motion）
  const pickPlan = (id: string) => {
    setSelId(id);
    requestAnimationFrame(() => {
      const el = document.getElementById("lp-detail");
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.6) el.scrollIntoView({ block: "start", behavior: scrollBehavior() });
    });
  };

  const sync = (y: number, k: number) => {
    const q = new URLSearchParams(window.location.search);
    q.set("y", String(y));
    q.set("n", String(k));
    history.replaceState(history.state, "", `${window.location.pathname}?${q.toString()}${window.location.hash}`);
  };

  const plans = pickPlans(ALL, { year, leave: n, from: today });
  // 請 N ≥ 1 天時，不用請假的連休另外列在下面（不佔你的假，也不排在「請滿 N 天」的方案前面）
  const freePlans = n > 0 ? pickFreePlans(ALL, { year, from: today }) : [];
  const rows = plans.toSorted(compareBy((p) => (sort.key === "days" ? p.days : sort.key === "date" ? p.start : RATING_RANK[p.rating]), sort.dir));
  const sel = rows.find((p) => p.id === selId) ?? freePlans.find((p) => p.id === selId) ?? rows[0] ?? freePlans[0] ?? null;
  const selIsFree = sel !== null && sel.leave === 0 && n > 0;
  const leaveSet = new Set(plans.flatMap((p) => p.leaveDates));
  const best = plans.reduce<Plan | null>((b, p) => (!b || p.days > b.days ? p : b), null);

  const sortOpts: SortOption<"days" | "date" | "crowd">[] = [
    { key: "days", label: t.sortDays, asc: t.daysAsc, desc: t.daysDesc },
    { key: "date", label: t.sortDate, asc: t.dateAsc, desc: t.dateDesc },
    { key: "crowd", label: t.sortCrowd, asc: t.crowdAsc, desc: t.crowdDesc },
  ];

  const holidays = Object.entries(TW_CAL.holidays).filter(([d]) => d.startsWith(String(year)));

  return (
    <div className="space-y-10">
      <div className="space-y-5">
        <div role="group" aria-label={t.year} className="space-y-2">
          <p className="font-mono text-[11px] tracking-wide text-(--muted)">{t.year}</p>
          <div className="flex flex-wrap gap-2">
            {YEARS.map((y) => (
              <button
                key={y}
                type="button"
                aria-pressed={year === y}
                className={`${chip} ${touched ? chipFade : ""} ${year === y ? chipOn : chipOff}`}
                onClick={() => {
                  setYear(y);
                  sync(y, n);
                }}
              >
                {t.yearOpt(y)}
              </button>
            ))}
          </div>
        </div>
        <div role="group" aria-label={t.leave} className="space-y-2">
          <p className="font-mono text-[11px] tracking-wide text-(--muted)">{t.leave}</p>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {Array.from({ length: MAX_LEAVE + 1 }, (_, k) => (
              <button
                key={k}
                type="button"
                aria-pressed={n === k}
                className={`${chip} max-sm:px-2 ${touched ? chipFade : ""} ${n === k ? chipOn : chipOff}`}
                onClick={() => {
                  setN(k);
                  sync(year, k);
                }}
              >
                {t.leaveOpt(k)}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs font-light leading-relaxed text-(--muted)">
          {lang === "en"
            ? `Taiwan's government office calendar for 2026 and 2027 is officially published (source: Directorate-General of Personnel Administration, checked ${TW_VERIFIED}). 2028 is not published yet. Neither year has make-up workdays.`
            : `台灣 2026、2027 年的政府機關辦公日曆都是官方已公告（人事行政總處，${TW_VERIFIED} 查證）；2028 年還沒公告。這兩年都沒有補班日。`}
        </p>
      </div>

      <section aria-labelledby="lp-plans" className="space-y-4">
        <h2 id="lp-plans" className="text-base font-normal tracking-wide text-(--text)">
          {lang === "en" ? (n === 0 ? `${year}: long weekends with no leave` : `${year}: best stretches using ${n} leave day${n === 1 ? "" : "s"}`) : n === 0 ? `${year} 年不請假也有的連休` : `${year} 年請 ${n} 天假，最長的連休`}
        </h2>
        <p data-testid="lp-summary" aria-live="polite" className="text-base font-light leading-relaxed text-(--text) text-pretty">
          {best
            ? lang === "en"
              ? `The longest is ${best.days} days off (${range(lang, best.start, best.end)}) using ${best.leave} leave day${best.leave === 1 ? "" : "s"}.`
              : `最長可以連休 ${best.days} 天（${range(lang, best.start, best.end)}），${best.leave === 0 ? "不用請假" : `請 ${best.leave} 天假`}。`
            : t.none}
        </p>
        {rows.length > 1 && <SortControl options={sortOpts} value={sort} onChange={setSort} locale={locale} />}
        {rows.length > 0 && (
          <ul className="space-y-2">
            {rows.map((p) => (
              <li key={p.id}>
                <PlanButton lang={lang} p={p} on={sel?.id === p.id} onPick={() => pickPlan(p.id)} leaveSet={leaveSet} />
              </li>
            ))}
          </ul>
        )}
        <Legend lang={lang} />
      </section>

      {freePlans.length > 0 && (
        <section aria-labelledby="lp-free" className="space-y-3">
          <h2 id="lp-free" className="text-base font-normal tracking-wide text-(--text)">
            {t.freeTitle}
          </h2>
          <p className="text-sm font-light leading-relaxed text-(--muted)">{t.freeNote}</p>
          <ul className="space-y-2">
            {freePlans.map((p) => (
              <li key={p.id}>
                <PlanButton lang={lang} p={p} on={sel?.id === p.id} onPick={() => pickPlan(p.id)} leaveSet={leaveSet} testId="lp-plan-free" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {sel && (
        <section aria-labelledby="lp-detail" data-testid="lp-detail" className="space-y-3">
          <h2 id="lp-detail" className="scroll-mt-20 text-base font-normal tracking-wide text-(--text)">
            {range(lang, sel.start, sel.end)}
            <span className="ml-3 font-mono text-sm text-(--muted)">
              {t.daysUnit(sel.days)} · {t.leaveUnit(sel.leave)}
            </span>
          </h2>
          <p className="text-sm font-light leading-relaxed text-(--muted)">
            {RATING[lang][sel.rating].name}：{RATING[lang][sel.rating].note}
            {!selIsFree && sel.leave < n && ` ${t.spare(n - sel.leave)}`}
            {sel.openEnd && ` ${t.open}`}
          </p>
          <PlanDetail key={sel.id} lang={lang} p={sel} leaveSet={leaveSet} />
        </section>
      )}

      <section aria-labelledby="lp-year" className="space-y-3">
        <h2 id="lp-year" className="font-mono text-[11px] tracking-wide text-(--muted)">
          {t.yearView} {year}
        </h2>
        <div role="img" data-testid="lp-year" aria-label={t.yearViewAlt(year, plans.length)} className="max-w-xl space-y-px">
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <div key={m} className="grid grid-cols-[1.75rem_repeat(31,minmax(0,1fr))] items-center gap-px">
              <span className="font-mono text-[10px] text-(--muted)">{lang === "en" ? new Date(Date.UTC(2000, m - 1, 1)).toLocaleString("en", { month: "short", timeZone: "UTC" }) : m}</span>
              {Array.from({ length: 31 }, (_, j) => j + 1).map((day) => {
                if (day > daysInMonth(year, m)) return <span key={day} />;
                const date = `${year}-${p2(m)}-${p2(day)}`;
                const info = INFOS.get(date)!;
                const inSel = sel ? date >= sel.start && date <= sel.end : false;
                return (
                  <span key={day} className={`relative block h-3.5 border ${kindClass(kindOf(info, leaveSet), true)} ${inSel ? "outline outline-1 -outline-offset-1 outline-(--text)" : ""}`} style={leaveSet.has(date) ? HATCH : undefined}>
                    <JpBar jp={info.jp} />
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      <details className="group border-t border-(--border) pt-3">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-light text-(--text) outline-hidden marker:text-(--muted) focus-visible:text-(--accent)">
          {t.holidayList} · {year}
        </summary>
        <div className="space-y-3 pt-2">
          <table className="w-full max-w-md border-collapse text-sm">
            <caption className="pb-2 text-left text-xs font-light text-(--muted)">{t.holidayListNote}</caption>
            <thead>
              <tr className="border-b border-(--border) text-left font-mono text-[11px] text-(--muted)">
                <th scope="col" className="py-2 pr-4 font-normal">
                  {t.colDate}
                </th>
                <th scope="col" className="py-2 font-normal">
                  {t.colName}
                </th>
              </tr>
            </thead>
            <tbody>
              {holidays.map(([date, name]) => (
                <tr key={date} className="border-b border-(--border)">
                  <td className="whitespace-nowrap py-2 pr-4 font-mono text-(--text)">{mdw(lang, date)}</td>
                  <td className="py-2 font-light text-(--text)">{twName(lang, name)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs font-light text-(--muted)">
            <a href={TW_SOURCE_DGPA.url} className="text-(--accent) underline decoration-(--border) underline-offset-4 hover:decoration-(--accent)" rel="noopener noreferrer">
              {lang === "en" ? TW_SOURCE_DGPA.labelEn : TW_SOURCE_DGPA.label}
            </a>
          </p>
        </div>
      </details>
    </div>
  );
}
