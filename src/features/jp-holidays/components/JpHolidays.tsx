"use client";

import { useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { MAX_YEAR, MIN_YEAR, WEEKDAY_EN, WEEKDAY_JA, WEEKDAY_ZH, holidayNameEn, holidayNameJa, holidaysOfYear, longWeekends, monthDayEn, monthDayJa, nextHoliday, parseYearInput, supportedYear, weekdayOf } from "@/features/jp-holidays/lib/jp-holidays";
import type { Locale } from "@/shared/i18n/config";
import { formatIn } from "@/features/timestamp/lib/timestamp";
import Em from "@/shared/ui/Em";
import SortableList from "@/shared/ui/SortableList";
import type { SortOption } from "@/shared/ui/SortControl";
import TwJpCompare from "@/features/jp-holidays/components/TwJpCompare";

// 日本祝日・連假：選年份，列出國定假日跟連假。全部在瀏覽器算（features/jp-holidays/lib/jp-holidays.ts），網址 ?y=2027 可以分享
const noop = () => () => {};
const jpToday = () => formatIn(new Date(), "Asia/Tokyo").slice(0, 10);
const mdZh = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const wdZh = (d: string) => `週${WEEKDAY_ZH[weekdayOf(d)]}`;
const btn = "size-11 border border-(--border) rounded-sm text-lg text-(--muted) hover:text-(--accent) hover:border-(--accent) disabled:opacity-30 disabled:hover:text-(--muted) disabled:hover:border-(--border) transition-colors";

// 排序（2026-12-02，使用者要求所有排名清單都能切換方向）：預設依日期由早到晚；連假可改依天數
const sortOpts = (locale: Locale, withDays: boolean): SortOption<"date" | "days">[] => {
  const t = locale === "ja" ? { d: "日付", n: "連休の日数", a: "早い順", z: "遅い順", s: "短い順", l: "長い順" } : locale === "en" ? { d: "Date", n: "Length", a: "Earliest first", z: "Latest first", s: "Shortest first", l: "Longest first" } : { d: "日期", n: "連假天數", a: "早 → 晚", z: "晚 → 早", s: "短 → 長", l: "長 → 短" };
  return [{ key: "date", label: t.d, asc: t.a, desc: t.z }, ...(withDays ? [{ key: "days" as const, label: t.n, asc: t.s, desc: t.l }] : [])];
};

/** 連假的月曆小圖（2026-12-03，UX 健檢包 C）：包含連假的那幾週，連假日用強調色填滿，其他日淡色；純圖示，文字在旁邊（aria-hidden） */
function MiniCal({ start, end }: { start: string; end: string }) {
  const ms = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
  const s = ms(start);
  const e = ms(end);
  const from = s - new Date(s).getUTCDay() * 86_400_000;
  const to = e + (6 - new Date(e).getUTCDay()) * 86_400_000;
  const cells: { t: number; on: boolean }[] = [];
  for (let t = from; t <= to; t += 86_400_000) cells.push({ t, on: t >= s && t <= e });
  return (
    <span aria-hidden className="grid shrink-0 grid-cols-7 gap-px rounded-sm border border-(--border) bg-(--border) text-center font-mono text-[10px] leading-5">
      {cells.map((c) => {
        const dt = new Date(c.t);
        return (
          <span key={c.t} className={`w-5 ${c.on ? "bg-(--accent) text-(--bg)" : "bg-(--bg) text-(--muted)"}`}>
            {dt.getUTCDate()}
          </span>
        );
      })}
    </span>
  );
}

export default function JpHolidays({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const md = ja ? monthDayJa : en ? monthDayEn : mdZh;
  const wd = ja ? (d: string) => WEEKDAY_JA[weekdayOf(d)] : en ? (d: string) => WEEKDAY_EN[weekdayOf(d)] : wdZh;
  const params = useSearchParams();
  const today = useSyncExternalStore(noop, jpToday, () => "");
  const [pick, setPick] = useState<number | null>(() => {
    const y = Number(params.get("y"));
    return supportedYear(y) ? y : null;
  });
  const thisYear = today ? Number(today.slice(0, 4)) : 0;
  const year = pick ?? (supportedYear(thisYear) ? thisYear : 2026);

  // 年份欄的文字另外存：輸入到一半（"2"、"20"）不能當成年份驗證，不然會被改回舊值（2026-12-12 的 bug）
  const [text, setText] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const go = (y: number) => {
    if (!supportedYear(y)) return;
    setPick(y);
    setText(null);
    setBad(false);
    history.replaceState(null, "", `?y=${y}`);
  };
  const onType = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 4);
    setText(digits);
    const r = parseYearInput(digits);
    if (r.kind === "ok") go(r.year);
    else setBad(r.kind === "out");
  };
  const range = `${MIN_YEAR}–${MAX_YEAR}`;
  const badMsg = ja ? `${range}年の範囲で入力してください。` : en ? `Enter a year between ${range}.` : `請輸入 ${range} 年之間的年份。`;
  const list = holidaysOfYear(year);
  const long = longWeekends(year);
  const next = today ? nextHoliday(today) : null;

  return (
    <div className="space-y-10 min-h-[480px]">
      <div className="flex items-center gap-3">
        <button type="button" className={btn} aria-label={ja ? "前の年" : en ? "Previous year" : "前一年"} disabled={year <= MIN_YEAR} onClick={() => go(year - 1)}>
          ‹
        </button>
        <label className="flex items-baseline gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
          {ja ? "年" : en ? "Year" : "年"}
          <input
            inputMode="numeric"
            value={text ?? String(year)}
            onChange={(e) => onType(e.target.value)}
            onBlur={() => {
              if (text === null) return;
              if (parseYearInput(text).kind !== "ok") setBad(true);
            }}
            aria-invalid={bad}
            aria-describedby={bad ? "jh-year-err" : undefined}
            aria-label={ja ? "西暦の年" : en ? "Year" : "年份"}
            className="w-24 bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-2xl text-(--text) font-mono focus:outline-hidden focus:border-(--accent)"
          />
        </label>
        <button type="button" className={btn} aria-label={ja ? "次の年" : en ? "Next year" : "後一年"} disabled={year >= MAX_YEAR} onClick={() => go(year + 1)}>
          ›
        </button>
        {thisYear > 0 && year !== thisYear && supportedYear(thisYear) && (
          <button type="button" className="min-h-11 text-xs font-mono text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent) transition-colors" onClick={() => go(thisYear)}>
            <span aria-hidden>← </span>
            {ja ? "今年に戻る" : en ? "Back to this year" : "回今年"}
          </button>
        )}
      </div>

      {bad && (
        <p id="jh-year-err" role="alert" className="-mt-7 text-sm font-light text-(--warn)">
          {badMsg}
        </p>
      )}

      {next && (
        <p className="text-sm font-light text-(--text)" aria-live="polite">
          {ja ? (
            <>
              次の休日：<Em>{md(next.holiday.date)}（{wd(next.holiday.date)}）{next.holiday.name}</Em>
              {next.daysAway === 0 ? "。今日です。" : next.daysAway === 1 ? "。明日です。" : `。あと ${next.daysAway} 日です。`}
            </>
          ) : en ? (
            <>
              Next day off: <Em>{md(next.holiday.date)} ({wd(next.holiday.date)}), {holidayNameEn(next.holiday.name)}</Em>
              {next.daysAway === 0 ? ", which is today." : next.daysAway === 1 ? ", in 1 day." : `, in ${next.daysAway} days.`}
            </>
          ) : (
            <>
              下一個休假日：<Em>{md(next.holiday.date)}（{wd(next.holiday.date)}）{next.holiday.name}</Em>
              {next.daysAway === 0 ? "，就是今天。" : `，${next.daysAway} 天後。`}
            </>
          )}
        </p>
      )}

      <TwJpCompare year={year} locale={locale} onYear={go} />

      <section aria-labelledby="jh-long" className="space-y-3">
        <h2 id="jh-long" className="text-[11px] text-(--muted) font-mono tracking-wide">
          {ja ? `${year}年の連休（3日以上続くもの）` : en ? `Long weekends in ${year} (3 or more days in a row)` : `${year} 年的連假（連續 3 天以上）`}
        </h2>
        <SortableList
          id="sortlong"
          locale={locale}
          options={sortOpts(locale, true)}
          defaultSort={{ key: "date", dir: "asc" }}
          className="divide-y divide-(--border) border-y border-(--border)"
          itemClassName="flex flex-wrap items-center gap-x-4 gap-y-2 py-3"
          items={long.map((l) => ({
            id: l.start,
            values: { date: l.start, days: l.days },
            node: (
              <>
              <MiniCal start={l.start} end={l.end} />
                <span className="w-8 text-2xl font-light text-(--text) font-mono">{l.days}</span>
                {/* 日期各自不換行、箭頭後可以換行：整段 nowrap 在 320px 會撐出橫捲（英文 +27px、日文 +6px，2026-12-03 全站掃描） */}
                <span className="text-sm font-mono text-(--text)">
                  <span className="whitespace-nowrap">{en ? `${md(l.start)} (${wd(l.start)})` : `${md(l.start)}（${wd(l.start)}）`}</span>
                  {" → "}
                  <span className="whitespace-nowrap">{en ? `${md(l.end)} (${wd(l.end)})` : `${md(l.end)}（${wd(l.end)}）`}</span>
                  {l.end.slice(0, 4) !== l.start.slice(0, 4) && <span className="text-(--muted)">{ja ? "　年をまたぐ" : en ? "  into next year" : "　跨年"}</span>}
                </span>
                <span className="text-sm font-light text-(--muted)">{ja ? l.names.map(holidayNameJa).join("、") : en ? l.names.map(holidayNameEn).join(", ") : l.names.join("、")}</span>
              </>
            ),
          }))}
        />
        <p className="text-xs font-light text-(--muted) leading-relaxed">
          {ja
            ? "連休とは、土曜・日曜・祝日（振替休日と国民の休日を含む）がつながった日数です。年末年始（12/29〜1/3）は国民の祝日ではありませんが、官公庁が休みで多くの会社もそれに合わせるため、連休に数えています。お盆休み（8/13〜16ごろ）は会社ごとに違うので数えていません。"
            : en
            ? "A long weekend is a run of Saturdays, Sundays and public holidays (including substitute holidays and citizens' holidays). The New Year break (Dec 29 to Jan 3) is not a national holiday, but government offices close and most companies follow, so it is counted. The Obon break (around Aug 13–16) is up to each company and is not counted."
            : "連假＝星期六日、祝日（含振替休日、國民の休日）連起來的天數。年末年始（12/29～1/3）不是國定假日，但官廳休息、多數公司跟著放，所以也算進去。盂蘭盆（お盆，約 8/13～16）是各公司自己放，沒有算。"}
        </p>
      </section>

      <section aria-labelledby="jh-list" className="space-y-3">
        <h2 id="jh-list" className="text-[11px] text-(--muted) font-mono tracking-wide">
          {ja ? `${year}年の休日（${list.length}日）` : en ? `Days off in ${year} (${list.length})` : `${year} 年的休假日（${list.length} 天）`}
        </h2>
        <SortableList
          id="sortlist"
          locale={locale}
          options={sortOpts(locale, false)}
          defaultSort={{ key: "date", dir: "asc" }}
          className="grid sm:grid-cols-2 sm:gap-x-10 border-t border-(--border)"
          itemClassName="flex items-baseline gap-4 py-2.5 border-b border-(--border)"
          items={list.map((h) => ({
            id: h.date,
            values: { date: h.date },
            node: (
              <>
              <span className={`${en ? "w-32" : ja ? "w-28" : "w-28"} shrink-0 whitespace-nowrap text-sm font-mono text-(--text)`}>
                  {en ? `${md(h.date)} (${wd(h.date)})` : `${md(h.date)}（${wd(h.date)}）`}
                </span>
                <span className="text-sm font-light text-(--text)">
                  {en ? (
                    <>
                      {holidayNameEn(h.name)}{" "}
                      <span lang="ja" className="text-[11px] text-(--muted)">
                        {h.name}
                      </span>
                    </>
                  ) : (
                    h.name
                  )}
                  {h.kind === "bridge" && <span className="ml-2 text-[11px] text-(--muted) font-mono">{ja ? "前後が祝日" : en ? "between two holidays" : "前後都是祝日"}</span>}
                </span>
              </>
            ),
          }))}
        />
      </section>
    </div>
  );
}
