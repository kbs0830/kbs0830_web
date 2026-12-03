"use client";

import { useEffect, useState } from "react";
import { buildChainage, crossingsFor, type CrossEvent } from "@/lib/thsr/crossing";
import { fmtMin, runsOn, type Train } from "@/lib/thsr/overtaking";
import { DAYS_EN, DAYS_ZH, DIR_LABEL, first, last, STATIONS, TRAINS } from "@/lib/thsr/timetable";
import SortBar from "@/components/thsr/SortBar";
import StationStrip from "@/components/thsr/StationStrip";
import type { Locale } from "@/lib/i18n/config";

// 高鐵交會查詢（2026-12-02）：輸入自己搭的車次 → 沿途會跟哪些對向列車交會、同向被誰超過／超過誰，約幾點幾分、在哪裡。
// 「現在」模式：現在在這班車的行駛時間內，最上面列出接下來 10 分鐘的事件。依表定時刻推算，誤點會不準（lib/thsr/crossing.ts）。
const CH = buildChainage(TRAINS);
const WINDOW_MIN = 10;
const KIND = {
  cross: { zh: "交會", en: "Cross" },
  passedBy: { zh: "被超車", en: "Passed by" },
  passes: { zh: "超車", en: "Passes" },
} as const;
const KIND_ICON = { cross: "⇄", passedBy: "↤", passes: "↦" } as const;
const btn = "min-h-11 border rounded-sm text-sm font-light transition-colors";
const on = "border-(--accent) text-(--accent) bg-(--accent-light)";
const off = "border-(--border) text-(--muted) hover:text-(--accent)";

/** 台灣現在的星期（0＝週一）與分鐘數 */
function taipeiNow(): { day: number; min: number } {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Taipei", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { day: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday")), min: Number(get("hour")) * 60 + Number(get("minute")) };
}

export default function CrossingTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [text, setText] = useState("803");
  const [day, setDay] = useState(2);
  const [now, setNow] = useState<{ day: number; min: number } | null>(null);
  const [sort, setSort] = useState<{ key: "time" | "no"; desc: boolean }>({ key: "time", desc: false });

  // 載入後用台灣現在的星期當預設，並每 30 秒更新「現在」（背景分頁不更新）
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "hidden") setNow(taipeiNow());
    };
    const init = setTimeout(() => {
      const n = taipeiNow();
      setNow(n);
      setDay(n.day);
    }, 0);
    const id = setInterval(tick, 30_000);
    return () => {
      clearTimeout(init);
      clearInterval(id);
    };
  }, []);

  const st = (i: number) => (en ? STATIONS[i].en : STATIONS[i].zh);
  const no = Number(text);
  const train: Train | undefined = /^\d{1,4}$/.test(text) ? TRAINS.find((t) => t.no === no) : undefined;
  const runs = train ? runsOn(train, day) : false;
  const running = TRAINS.filter((t) => runsOn(t, day));
  const events: CrossEvent[] = train && runs ? crossingsFor(train, running, CH) : [];
  const sorted = events.toSorted((a, b) => (sort.key === "time" ? a.time - b.time : a.other.no - b.other.no || a.time - b.time) * (sort.desc ? -1 : 1));

  // 現在模式：今天、這班車正在行駛
  let nowMin = now && now.day === day ? now.min : undefined;
  if (train && nowMin !== undefined && nowMin < first(train)[1] - 60 && last(train)[1] > 1440) nowMin += 1440; // 過午夜的班次
  const inService = train && runs && nowMin !== undefined && nowMin >= first(train)[1] && nowMin <= last(train)[1];
  const soon = inService ? events.filter((e) => e.time >= nowMin! && e.time <= nowMin! + WINDOW_MIN) : [];

  const where = (e: CrossEvent) =>
    e.station !== undefined ? (en ? `at ${st(e.station)}` : `在${st(e.station)}站`) : e.between ? (en ? `between ${st(e.between[0])} and ${st(e.between[1])}` : `${st(e.between[0])}～${st(e.between[1])}之間`) : "";
  const other = (t: Train) =>
    en
      ? `Train ${t.no} · ${DIR_LABEL[t.dir].en.toLowerCase()} to ${st(last(t)[0])} · ${t.stops.length} stops`
      : `${t.no} 次・${DIR_LABEL[t.dir].zh}往${st(last(t)[0])}・停 ${t.stops.length} 站`;
  const Row = ({ e }: { e: CrossEvent }) => (
    <li className="py-3">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className="font-mono text-lg text-(--text)">{en ? `~${fmtMin(Math.round(e.time))}` : `約 ${fmtMin(Math.round(e.time))}`}</span>
        <span className="text-[11px] font-mono text-(--muted) border border-(--border) rounded-sm px-1.5 leading-5"><span aria-hidden>{KIND_ICON[e.kind]} </span>{en ? KIND[e.kind].en : KIND[e.kind].zh}</span>
        <span className="text-sm font-light text-(--text)">{where(e)}</span>
      </p>
      <p className="mt-0.5 text-xs font-light text-(--muted)">{other(e.other)}</p>
    </li>
  );

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <label htmlFor="cx-in" className="block text-[11px] text-(--muted) font-mono tracking-wide">
          {en ? "The train you are on (1–4 digits)" : "你搭的車次（1～4 位數）"}
        </label>
        <input
          id="cx-in"
          inputMode="numeric"
          value={text}
          onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 4))}
          autoComplete="off"
          aria-describedby="cx-out"
          className="min-h-11 w-44 bg-transparent border border-(--border) rounded-sm px-4 py-2 text-3xl tracking-[0.2em] text-(--text) font-mono focus:outline-hidden focus:border-(--accent)"
        />
        <div>
          <p id="cx-day" className="mb-1.5 text-[11px] text-(--muted) font-mono tracking-wide">
            {en ? "Day (defaults to today, Taipei time)" : "星期幾（預設今天，台灣時間）"}
          </p>
          <div role="group" aria-labelledby="cx-day" className="grid grid-cols-7 gap-1.5">
            {DAYS_ZH.map((z, d) => (
              <button key={d} type="button" aria-pressed={day === d} onClick={() => setDay(d)} className={`${btn} ${day === d ? on : off}`}>
                {en ? DAYS_EN[d] : z}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div id="cx-out" aria-live="polite" className="min-h-60">
        {!train ? (
          <p className="text-sm font-light text-(--warn)">
            {text === "" ? (en ? "Enter a train number, for example 803." : "請輸入車次，例如 803。") : en ? "That number is not in the timetable. Try 803 or 612." : "時刻表裡沒有這個車次，試試 803 或 612。"}
          </p>
        ) : !runs ? (
          <p className="text-sm font-light text-(--text)">
            {en ? `Train ${train.no} does not run on ${DAYS_EN[day]}.` : `${train.no} 次在星期${DAYS_ZH[day]}不行駛。`}
          </p>
        ) : (
          <>
            <div className="rounded-sm border border-(--border) bg-(--surface)/40 px-3.5 pt-4 pb-3">
              <p className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-3xl font-light text-(--text) font-mono">{train.no}</span>
                <span className="text-sm font-light text-(--muted)">
                  {st(first(train)[0])} {fmtMin(first(train)[1])} → {st(last(train)[0])} {fmtMin(last(train)[1])}
                </span>
              </p>
              <StationStrip
                en={en}
                stops={train.stops.map((x) => x[0])}
                marks={events.flatMap((e) => (e.station !== undefined ? [e.station] : []))}
                from={first(train)[0]}
                to={last(train)[0]}
                markLabel={en ? "Meets a train at" : "在這站交會／超車"}
              />
              <p className="mt-2 flex flex-wrap gap-x-4 text-[11px] font-mono text-(--muted)">
                <span>● {en ? "stops" : "停靠"}</span>
                <span>○ {en ? "no stop" : "不停"}</span>
                <span>◆ {en ? "meets a train at the station" : "站內交會／超車"}</span>
              </p>
            </div>
            {inService && (
              <div className="mt-4 border border-(--accent) rounded-sm p-3">
                <p className="text-sm font-light text-(--accent)">
                  {en ? `Now (${fmtMin(nowMin!)}): next ${WINDOW_MIN} minutes` : `現在 ${fmtMin(nowMin!)}：接下來 ${WINDOW_MIN} 分鐘`}
                </p>
                {soon.length === 0 ? (
                  <p className="mt-1 text-sm font-light text-(--text)">{en ? "No crossings or overtaking scheduled." : "表定沒有交會或超車。"}</p>
                ) : (
                  <ul className="divide-y divide-(--border)">
                    {soon.map((e) => (
                      <Row key={`${e.kind}-${e.other.no}`} e={e} />
                    ))}
                  </ul>
                )}
              </div>
            )}
            <p className="mt-4 text-sm font-light text-(--text)">
              {en ? `${events.length} events along the way` : `沿途共 ${events.length} 筆`}
              {en ? ` (${events.filter((e) => e.kind === "cross").length} crossings)` : `（交會 ${events.filter((e) => e.kind === "cross").length} 次）`}
            </p>
            <div className="mt-2">
              <SortBar
                en={en}
                options={[{ key: "time", label: en ? "Time" : "時間" }, { key: "no", label: en ? "Train no." : "對方車次" }]}
                sortKey={sort.key}
                desc={sort.desc}
                onChange={(key, desc) => setSort({ key, desc })}
                descLabel={sort.key === "time" ? (en ? "Latest first" : "晚到早") : undefined}
                ascLabel={sort.key === "time" ? (en ? "Earliest first" : "早到晚") : undefined}
              />
            </div>
            <ul className="mt-2 divide-y divide-(--border) border-y border-(--border)">
              {sorted.map((e) => (
                <Row key={`${e.kind}-${e.other.no}`} e={e} />
              ))}
            </ul>
          </>
        )}
        <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">
          {en ? "Worked out from scheduled times; accurate only if the trains run on time. For reference only." : "依表定時刻推算，誤點時會不準，僅供參考。"}
        </p>
      </div>
    </div>
  );
}
