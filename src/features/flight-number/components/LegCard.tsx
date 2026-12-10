import { daysLabel } from "@/features/airport-distance/lib/air-schedule";
import { airlineName } from "@/features/flight-number/lib/airlines";
import { usualAircraft } from "@/features/flight-number/lib/aircraft";
import { airportName, utcOffset } from "@/features/flight-number/lib/airports";
import type { Hit } from "@/features/flight-number/lib/schedule";
import type { scheduledToday } from "@/features/flight-number/lib/schedule";
import { arrivalDayShift, durationLabel, fmtMin, toMin, toTaiwanTime } from "@/features/flight-number/lib/times";
import { monthDay } from "@/shared/format";

// 一個班次的「航線示意圖說」（2026-12-10）：出發 → 抵達、台灣時間 24 小時軸、週幾飛，表格只當補充（多段班表期間才列）。
// 時間：表定的起降時間都是當地時間；台灣側直接寫「台灣時間」，日本側寫「日本當地」並附換成台灣時間的數字。

const DAY_ZH = ["一", "二", "三", "四", "五", "六", "日"];
const DAY_EN = ["M", "T", "W", "T", "F", "S", "S"];
const DAY_LONG_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** 台灣時間 24 小時軸的一段（0～100%）；跨午夜切成兩段 */
function segments(startMin: number, minutes: number): { left: number; width: number }[] {
  const s = ((startMin % 1440) + 1440) % 1440;
  const end = s + minutes;
  if (end <= 1440) return [{ left: (s / 1440) * 100, width: (minutes / 1440) * 100 }];
  return [
    { left: (s / 1440) * 100, width: ((1440 - s) / 1440) * 100 },
    { left: 0, width: ((end - 1440) / 1440) * 100 },
  ];
}

function Side({ code, time, en, align, local }: { code: string; time: string; en: boolean; align: "left" | "right"; local: boolean }) {
  const off = utcOffset(code);
  const tw = toTaiwanTime(time, off);
  return (
    <div className={`min-w-0 ${align === "right" ? "text-right" : ""}`}>
      <p className="font-mono text-2xl leading-8 tracking-wide">{code}</p>
      <p className="text-xs text-(--muted) font-light leading-snug">{airportName(code, en)}</p>
      <p className="mt-3 font-mono text-xl leading-7 tabular-nums">{time}</p>
      <p className="text-[11px] text-(--muted) font-light leading-snug">
        {off === 8 ? (en ? "Taiwan time" : "台灣時間") : en ? "Japan local time" : "日本當地時間"}
        {local && off !== 8 && (
          <span className="block">
            {en ? "= Taiwan " : "＝台灣 "}
            <span className="font-mono tabular-nums">{tw}</span>
          </span>
        )}
      </p>
    </div>
  );
}

export default function LegCard({ hit, today, en }: { hit: Hit; today: ReturnType<typeof scheduledToday>; en: boolean }) {
  const { leg } = hit;
  const main = leg.periods.toSorted((a, b) => b.n - a.n)[0];
  const fromOff = utcOffset(leg.from);
  const toOff = utcOffset(leg.to);
  const shift = arrivalDayShift(main.dep, leg.minutes, fromOff, toOff);
  const depTw = toMin(main.dep) - (fromOff - 8) * 60;
  const segs = segments(depTw, leg.minutes);
  const lang = en ? "en" : "zh";
  const dayChars = en ? DAY_EN : DAY_ZH;
  const airline = airlineName(leg.airline, en);
  const aircraft = usualAircraft(leg.key, en);
  const multi = leg.periods.length > 1;
  const range = (a: string, b: string) => `${monthDay(a)}${a.slice(0, 4) !== b.slice(0, 4) ? ` (${a.slice(0, 4)})` : ""} – ${monthDay(b)}${a.slice(0, 4) !== b.slice(0, 4) ? ` (${b.slice(0, 4)})` : ""}`;

  return (
    <section className="border border-(--border) rounded-sm p-5 sm:p-6" data-testid="flight-leg" aria-label={`${leg.code} ${leg.from} → ${leg.to}`}>
      <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-4">
        {leg.code} · {airline ?? leg.airline}
      </p>

      {/* 出發 → 抵達 */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3">
        <Side code={leg.from} time={main.dep} en={en} align="left" local={false} />
        <div className="flex flex-col items-center pt-3 text-(--muted)" aria-hidden>
          <span className="text-[11px] font-mono whitespace-nowrap">{durationLabel(leg.minutes, en)}</span>
          <span className="mt-1 flex w-14 sm:w-24 items-center">
            <i className="size-1.5 shrink-0 rounded-full bg-(--accent)" />
            <i className="h-px flex-1 bg-(--field-border)" />
            <i className="size-1.5 shrink-0 rounded-full bg-(--accent)" />
          </span>
        </div>
        <Side code={leg.to} time={main.arr} en={en} align="right" local />
      </div>
      <p className="mt-2 text-xs text-(--muted) font-light leading-relaxed">
        {en ? `Scheduled flight time about ${durationLabel(leg.minutes, true)}` : `表定飛行時間約 ${durationLabel(leg.minutes, false)}`}
        {shift > 0 && (en ? `; lands the next day (local date)` : `；抵達當地日期是隔天`)}
        {multi && (en ? ". Times shown are the most common schedule; see the table below for the others." : "。上面是最常見的那一段班表，其他時段見下表。")}
      </p>

      {/* 台灣時間 24 小時軸 */}
      <figure className="mt-5">
        <div className="relative h-2 rounded-full bg-(--surface)" aria-hidden>
          {segs.map((s) => (
            <span key={s.left} className="absolute inset-y-0 rounded-full bg-(--accent)" style={{ left: `${s.left}%`, width: `${Math.max(s.width, 1.5)}%` }} />
          ))}
        </div>
        <ul aria-hidden className="mt-1 flex justify-between text-[10px] font-mono text-(--muted) tabular-nums">
          {["00", "06", "12", "18", "24"].map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
        <figcaption className="mt-1 text-[11px] text-(--muted) font-light leading-relaxed">
          {en ? "Taiwan time, 24 hours: " : "台灣時間 24 小時：從 "}
          <span className="font-mono tabular-nums">{fmtMin(depTw)}</span>
          {en ? " to " : " 起飛，到 "}
          <span className="font-mono tabular-nums">{fmtMin(depTw + leg.minutes)}</span>
          {en ? "." : " 抵達。"}
        </figcaption>
      </figure>

      {/* 週幾飛 */}
      <div className="mt-5">
        <p className="text-sm font-light">
          <span className="text-(--muted)">{en ? "Flies: " : "週幾飛："}</span>
          {daysLabel(leg.days, lang)}
          <span className="text-(--muted)">{en ? ` · about ${leg.perWeek} a week` : `・每週約 ${leg.perWeek} 班`}</span>
        </p>
        <ul className="mt-2 flex gap-1.5">
          {leg.days.map((on, i) => (
            <li
              key={i}
              className={`grid size-8 place-items-center rounded-sm text-xs font-mono ${on ? "bg-(--accent) text-(--bg)" : "border border-(--border) text-(--muted)"} ${today.weekday === i && today.state !== "outside" ? "outline outline-1 outline-offset-2 outline-(--text)" : ""}`}
            >
              <span aria-hidden>{dayChars[i]}</span>
              <span className="sr-only">
                {en ? DAY_LONG_EN[i] : `週${DAY_ZH[i]}`}
                {on ? (en ? ": flies" : "：有班") : en ? ": no flight" : "：沒有班"}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs font-light leading-relaxed" data-testid="today-schedule">
          {today.state === "flies" ? (
            <span className="text-(--text)">{en ? `Scheduled today (${DAY_LONG_EN[today.weekday]}), departing ${leg.from} at ${today.period!.dep} local time.` : `今天（週${DAY_ZH[today.weekday]}）表定有飛：${leg.from} ${today.period!.dep} 起飛。`}</span>
          ) : today.state === "off" ? (
            <span className="text-(--muted)">{en ? `Not scheduled today (${DAY_LONG_EN[today.weekday]}); this flight runs ${daysLabel(leg.days, "en")}.` : `今天（週${DAY_ZH[today.weekday]}）沒有排這班；它飛${daysLabel(leg.days, "zh")}。`}</span>
          ) : (
            <span className="text-(--muted)">{en ? `Today is outside this timetable (valid ${range(leg.validFrom, leg.validTo)}).` : `今天不在這份班表的期間內（班表 ${range(leg.validFrom, leg.validTo)}）。`}</span>
          )}
        </p>
      </div>

      {aircraft && (
        <p className="mt-4 text-sm font-light" data-testid="usual-aircraft">
          <span className="text-(--muted)">{en ? "Usual aircraft: " : "通常機型："}</span>
          {aircraft.type}
          <span className="text-xs text-(--muted)">{en ? ` (checked ${aircraft.checked} against the last 7 days of flights)` : `（${aircraft.checked} 查近 7 天實際飛的機型，不保證每班都一樣）`}</span>
        </p>
      )}

      {hit.via && (
        <p className="mt-4 text-xs text-(--muted) font-light leading-relaxed">
          {en
            ? `${hit.via} is a codeshare number. The flight is operated by ${airline ?? leg.airline} as ${leg.code}.`
            : `${hit.via} 是共掛班號（行銷班號），實際由${airline ?? leg.airline}以 ${leg.code} 營運。`}
        </p>
      )}
      {!hit.via && leg.codeshares.length > 0 && (
        <p className="mt-4 text-xs text-(--muted) font-light leading-relaxed">
          {en ? "Also sold as (codeshare): " : "同一班也用這些班號賣票（共掛）："}
          <span className="font-mono">{leg.codeshares.join(en ? ", " : "、")}</span>
        </p>
      )}

      {/* 補充：多段班表期間 */}
      {multi && (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-xs font-light">
            <caption className="sr-only">{en ? "Timetable periods" : "班表期間"}</caption>
            <thead className="text-(--muted) font-mono text-[11px]">
              <tr className="border-b border-(--border)">
                <th scope="col" className="py-1.5 pr-3 text-left font-normal">{en ? "Period" : "期間"}</th>
                <th scope="col" className="py-1.5 pr-3 text-left font-normal">{en ? "Days" : "星期"}</th>
                <th scope="col" className="py-1.5 pr-3 text-left font-normal">{en ? "Dep" : "起飛"}</th>
                <th scope="col" className="py-1.5 text-left font-normal">{en ? "Arr" : "抵達"}</th>
              </tr>
            </thead>
            <tbody>
              {leg.periods.map((p) => (
                <tr key={`${p.from}${p.to}${p.dep}${p.arr}`} className="border-b border-(--border) last:border-0">
                  <td className="py-1.5 pr-3 font-mono tabular-nums whitespace-nowrap">{range(p.from, p.to)}</td>
                  <td className="py-1.5 pr-3 whitespace-nowrap">{daysLabel(p.days, lang)}</td>
                  <td className="py-1.5 pr-3 font-mono tabular-nums">{p.dep}</td>
                  <td className="py-1.5 font-mono tabular-nums">{p.arr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
