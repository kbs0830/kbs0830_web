"use client";

import { useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { MAX_YEAR, MIN_YEAR, WEEKDAY_ZH, holidaysOfYear, longWeekends, nextHoliday, supportedYear, weekdayOf } from "@/lib/tools/jp-holidays";
import { formatIn } from "@/lib/tools/timestamp";

// 日本祝日・連假：選年份，列出國定假日跟連假。全部在瀏覽器算（lib/tools/jp-holidays.ts），網址 ?y=2027 可以分享
const noop = () => () => {};
const jpToday = () => formatIn(new Date(), "Asia/Tokyo").slice(0, 10);
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const wd = (d: string) => `週${WEEKDAY_ZH[weekdayOf(d)]}`;
const btn = "size-10 border border-(--border) rounded-sm text-lg text-(--muted) hover:text-(--accent) hover:border-(--accent) disabled:opacity-30 disabled:hover:text-(--muted) disabled:hover:border-(--border) transition-colors";

export default function JpHolidays() {
  const params = useSearchParams();
  const today = useSyncExternalStore(noop, jpToday, () => "");
  const [pick, setPick] = useState<number | null>(() => {
    const y = Number(params.get("y"));
    return supportedYear(y) ? y : null;
  });
  const thisYear = today ? Number(today.slice(0, 4)) : 0;
  const year = pick ?? (supportedYear(thisYear) ? thisYear : 2026);

  const go = (y: number) => {
    if (!supportedYear(y)) return;
    setPick(y);
    history.replaceState(null, "", `?y=${y}`);
  };
  const list = holidaysOfYear(year);
  const long = longWeekends(year);
  const next = today ? nextHoliday(today) : null;

  return (
    <div className="space-y-10 min-h-[480px]">
      <div className="flex items-center gap-3">
        <button type="button" className={btn} aria-label="前一年" disabled={year <= MIN_YEAR} onClick={() => go(year - 1)}>
          ‹
        </button>
        <label className="flex items-baseline gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
          年
          <input
            inputMode="numeric"
            value={year}
            onChange={(e) => go(Number(e.target.value.replace(/\D/g, "").slice(0, 4)))}
            aria-label="年份"
            className="w-24 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-2xl text-(--text) font-mono focus:outline-none focus:border-(--accent)"
          />
        </label>
        <button type="button" className={btn} aria-label="後一年" disabled={year >= MAX_YEAR} onClick={() => go(year + 1)}>
          ›
        </button>
        {thisYear > 0 && year !== thisYear && supportedYear(thisYear) && (
          <button type="button" className="text-xs text-(--muted) hover:text-(--accent) font-mono transition-colors" onClick={() => go(thisYear)}>
            回今年
          </button>
        )}
      </div>

      {next && (
        <p className="text-sm font-light text-(--text)" aria-live="polite">
          下一個休假日：<span className="text-(--accent)">{md(next.holiday.date)}（{wd(next.holiday.date)}）{next.holiday.name}</span>
          {next.daysAway === 0 ? "，就是今天。" : `，${next.daysAway} 天後。`}
        </p>
      )}

      <section aria-labelledby="jh-long" className="space-y-3">
        <h2 id="jh-long" className="text-[11px] text-(--muted) font-mono tracking-wide">
          {year} 年的連假（連續 3 天以上）
        </h2>
        <ul className="divide-y divide-(--border) border-y border-(--border)">
          {long.map((l) => (
            <li key={l.start} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3">
              <span className="w-8 text-2xl font-light text-(--accent) font-mono">{l.days}</span>
              <span className="text-sm font-mono text-(--text)">
                {md(l.start)}（{wd(l.start)}）→ {md(l.end)}（{wd(l.end)}）
                {l.end.slice(0, 4) !== l.start.slice(0, 4) && <span className="text-(--muted)">　跨年</span>}
              </span>
              <span className="text-sm font-light text-(--muted)">{l.names.join("、")}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs font-light text-(--muted) leading-relaxed">
          連假＝星期六日、祝日（含振替休日、國民の休日）連起來的天數。年末年始（12/29～1/3）不是國定假日，但官廳休息、多數公司跟著放，所以也算進去。盂蘭盆（お盆，約 8/13～16）是各公司自己放，沒有算。
        </p>
      </section>

      <section aria-labelledby="jh-list" className="space-y-3">
        <h2 id="jh-list" className="text-[11px] text-(--muted) font-mono tracking-wide">
          {year} 年的休假日（{list.length} 天）
        </h2>
        <ul className="grid sm:grid-cols-2 sm:gap-x-10 border-t border-(--border)">
          {list.map((h) => (
            <li key={h.date} className="flex items-baseline gap-4 py-2.5 border-b border-(--border)">
              <span className="w-24 shrink-0 text-sm font-mono text-(--text)">
                {md(h.date)}（{wd(h.date)}）
              </span>
              <span className="text-sm font-light text-(--text)">
                {h.name}
                {h.kind === "bridge" && <span className="ml-2 text-[11px] text-(--muted) font-mono">前後都是祝日</span>}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
