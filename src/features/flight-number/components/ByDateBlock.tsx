import Form from "next/form";
import Link from "next/link";
import type { Route } from "next";
import { flightHref } from "@/features/flight-number/components/FlightResult";
import { airportName } from "@/features/flight-number/lib/airports";
import { airlineName } from "@/features/flight-number/lib/airlines";
import { airportChoices, checkRange, dateLabel, dayLong, flightsOn, hasRoute, parseDate, scheduleRange } from "@/features/flight-number/lib/by-date";

// 選日期看當天班表（2026-12-17，F-06 靜態版）：GET 表單（?d=日期&from=&to=），不靠 JS、網址可分享；全部是靜態資料（沒有 connection()）。
// 這是「表定」：臨時取消、加班看不到，頁面要一直寫明；日期超出班表涵蓋期間就明講「班表只到 X 月 X 日」。

const field = "min-h-11 bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-base text-(--text) focus:outline-hidden focus:border-(--accent)";
const label = "flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide";

export type ByDateParams = { d?: string; from?: string; to?: string };

export default function ByDateBlock({ params, en }: { params: ByDateParams; en: boolean }) {
  const range = scheduleRange();
  const froms = airportChoices("from");
  const tos = airportChoices("to");
  const from = params.from && froms.includes(params.from) ? params.from : "TPE";
  const to = params.to === "" || (params.to && tos.includes(params.to)) ? params.to! : params.to === undefined ? "FUK" : "";
  const date = parseDate(params.d);
  const asked = params.d !== undefined && params.d !== "";
  const check = date ? checkRange(date, range) : null;
  const rows = date && check?.state === "ok" ? flightsOn(date, from, to) : [];
  const fromName = airportName(from, en);
  const toName = to ? airportName(to, en) : "";
  const route = to ? (en ? `${fromName} → ${toName}` : `${fromName}→${toName}`) : fromName;

  return (
    <section aria-labelledby="fn-by-date" id="by-date" data-testid="flight-by-date" className="mt-14 scroll-mt-20">
      <h2 id="fn-by-date" className="text-lg font-light text-(--text)">
        {en ? "Pick a date, see that day's timetable" : "選日期看當天班表"}
      </h2>
      <p className="mt-2 text-sm text-(--muted) font-light leading-relaxed">
        {en
          ? `Scheduled timetable by day of the week, not live status: cancellations, extra flights and changes are not shown. Covers ${dayLong(range.from, true)} to ${dayLong(range.to, true)}.`
          : `依「星期幾」排出的表定班表，不是即時狀態：臨時取消、加班、時間調整都看不到。涵蓋 ${dayLong(range.from, false)}～${dayLong(range.to, false)}。`}
      </p>
      <Form action={(en ? "/en/tools/flight-number" : "/tools/flight-number") as Route} className="mt-5 flex flex-wrap items-end gap-3" data-testid="by-date-form">
        <label className={label}>
          {en ? "Date" : "日期 · Date"}
          <input name="d" type="date" required min={range.from} max={range.to} defaultValue={date ?? ""} className={`${field} font-mono`} />
        </label>
        <label className={label}>
          {en ? "From" : "出發 · From"}
          <select name="from" defaultValue={from} className={field}>
            {froms.map((c) => (
              <option key={c} value={c}>{airportName(c, en)}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          {en ? "To" : "抵達 · To"}
          <select name="to" defaultValue={to} className={field}>
            <option value="">{en ? "Any" : "不限"}</option>
            {tos.map((c) => (
              <option key={c} value={c}>{airportName(c, en)}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="mb-px min-h-11 px-5 text-sm border border-(--accent) text-(--accent) rounded-sm hover:bg-(--accent-lt) transition-colors">
          {en ? "Show timetable" : "看班表"}
        </button>
      </Form>

      <div className="mt-6" aria-live="polite" data-testid="by-date-result">
        {asked && !date ? (
          <p className="text-sm text-(--muted) font-light">{en ? "That is not a valid date. Pick one with the date field." : "這不是有效的日期，請用日期欄位選。"}</p>
        ) : date && check && check.state !== "ok" ? (
          <p className="text-sm text-(--text) font-light leading-relaxed" data-testid="by-date-out">
            {check.state === "after"
              ? en
                ? `${dateLabel(date, true)} is beyond the timetable: it only runs to ${dayLong(check.limit, true)}, so there is nothing to show yet. It is refreshed weekly.`
                : `${dateLabel(date, false)}超出資料範圍：班表只到 ${dayLong(check.limit, false)}，這天還查不到。班表每週更新。`
              : en
                ? `${dateLabel(date, true)} is before the timetable, which starts on ${dayLong(check.limit, true)}.`
                : `${dateLabel(date, false)}早於資料範圍：班表從 ${dayLong(check.limit, false)} 開始。`}
          </p>
        ) : date ? (
          <>
            <p className="text-[15px] text-(--text)" data-testid="by-date-headline">
              {en
                ? `${dateLabel(date, true)}, ${route}: ${rows.length} scheduled ${rows.length === 1 ? "flight" : "flights"}`
                : `${dateLabel(date, false)}${route}表定 ${rows.length} 班`}
            </p>
            {rows.length === 0 ? (
              <p className="mt-2 text-sm text-(--muted) font-light leading-relaxed">
                {!hasRoute(from, to)
                  ? en
                    ? "There is no nonstop flight on this route in the timetable."
                    : "班表裡沒有這條直飛航線。"
                  : en
                    ? "No flight is scheduled that day (the route may fly on other days of the week)."
                    : "這天沒有排班（這條航線可能是其他星期幾才飛）。"}
              </p>
            ) : (
              <>
                <ul className="mt-3 divide-y divide-(--border) border-y border-(--border)" data-testid="by-date-list">
                  {rows.map((r) => (
                    <li key={`${r.leg.code}${r.dep}`} className="grid grid-cols-[auto_1fr] gap-x-4 py-3 text-sm font-light" data-testid="by-date-row">
                      <span className="font-mono tabular-nums text-(--text) text-[15px]">{r.dep}</span>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <Link href={flightHref(en, r.leg.code)} className="inline-flex min-h-11 items-center font-mono text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                            {r.leg.code}
                          </Link>
                          <span className="text-(--muted)">{airlineName(r.leg.airline, en) ?? r.leg.airline}</span>
                        </span>
                        <span className="block text-[12px] text-(--muted) leading-relaxed">
                          {to ? "" : `${en ? "to " : "往 "}${airportName(r.leg.to, en)} · `}
                          {en ? "arrives " : "抵達 "}
                          <span className="font-mono tabular-nums">{r.arr}</span>
                          {r.shift > 0 && (en ? " (+1 day)" : "（隔天）")}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[11px] text-(--muted) font-light leading-relaxed">
                  {en
                    ? "Times are local to each airport (Taiwan UTC+8, Japan UTC+9). The date is the departure date at the departure airport. Tap a flight number for its full schedule."
                    : "時間是各機場的當地時間（台灣 UTC+8、日本 UTC+9），日期是起飛機場的當天。點班號看那班的完整班表。"}
                </p>
              </>
            )}
          </>
        ) : (
          <p className="text-sm text-(--muted) font-light">{en ? "Pick a date to see which flights are scheduled." : "選一個日期，列出那天表定的班機。"}</p>
        )}
      </div>
    </section>
  );
}
