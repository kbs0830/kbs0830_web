"use client";

import { useState } from "react";
import { decodeTrainNumber } from "@/lib/thsr/numbers";
import { fmtMin } from "@/lib/thsr/overtaking";
import { DAYS_EN, DAYS_ZH, DIR_LABEL, EFFECTIVE, first, last, STATIONS, ymdEn, ymdZh } from "@/lib/thsr/timetable";
import type { Locale } from "@/lib/i18n/config";

// 高鐵車次解讀（2026-12-02）：輸入車次 → 方向、這班在時刻表上的停靠站與行駛星期、同系列的規律。
// 規律是「依時刻表觀察」，不是官方規則（lib/thsr/numbers.ts 逐條驗證）。
const EXAMPLES = [803, 105, 611, 1202, 1546, 1985];

export default function TrainNumberTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [text, setText] = useState("803");
  const d = decodeTrainNumber(text);
  const st = (i: number) => (en ? STATIONS[i].en : STATIONS[i].zh);
  const set = (v: string) => setText(v.replace(/\D/g, "").slice(0, 4));
  const asOf = en ? `per the timetable effective ${ymdEn(EFFECTIVE)}` : `依 ${ymdZh(EFFECTIVE)} 起適用時刻表觀察`;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <label htmlFor="tn-in" className="block text-[11px] text-(--muted) font-mono tracking-wide">
          {en ? "Train number (1–4 digits)" : "車次號碼（1～4 位數）"}
        </label>
        <input
          id="tn-in"
          inputMode="numeric"
          value={text}
          onChange={(e) => set(e.target.value)}
          autoComplete="off"
          aria-describedby="tn-out"
          className="min-h-11 w-44 bg-transparent border border-(--border) rounded-sm px-4 py-2 text-3xl tracking-[0.2em] text-(--text) font-mono focus:outline-none focus:border-(--accent)"
        />
        <div role="group" aria-label={en ? "Examples" : "範例"} className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={text === String(n)}
              onClick={() => set(String(n))}
              className={`min-h-11 min-w-14 px-3 border rounded-sm text-sm font-mono transition-colors ${text === String(n) ? "border-(--accent) text-(--accent) bg-(--accent-light)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <div id="tn-out" aria-live="polite" className="min-h-64">
        {d.kind === "invalid" ? (
          <p className="text-sm font-light text-(--warn)">{en ? "Enter 1 to 4 digits, for example 803." : "請輸入 1～4 位數的車次，例如 803。"}</p>
        ) : d.kind === "unknown" ? (
          <div className="space-y-2">
            <p className="text-2xl font-light text-(--text) font-mono">{text}</p>
            <p className="text-sm font-light text-(--text) leading-relaxed">
              {en
                ? `Not in this timetable (effective ${ymdEn(EFFECTIVE)}): it may be an extra or holiday train from another notice. By parity alone it would be ${DIR_LABEL[d.dir].en.toLowerCase()} (odd = southbound, even = northbound, ${asOf}).`
                : `這份時刻表（${ymdZh(EFFECTIVE)} 起適用）裡沒有這個車次，可能是其他公告的加班車。只看奇偶：${d.dir === "S" ? "單數" : "雙數"}，在這份時刻表裡對應${DIR_LABEL[d.dir].zh}（${asOf}）。`}
            </p>
          </div>
        ) : (
          (() => {
            const t = d.train;
            const dayList = t.days ? t.days.flatMap((v, i) => (v ? [en ? DAYS_EN[i] : DAYS_ZH[i]] : [])) : [];
            return (
              <div className="space-y-3">
                <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-3xl font-light text-(--accent) font-mono">{t.no}</span>
                  <span className="text-lg font-light text-(--text)">{en ? DIR_LABEL[t.dir].en : DIR_LABEL[t.dir].zh}</span>
                </p>
                <p className="text-sm font-light text-(--text) leading-relaxed">
                  {st(first(t)[0])} {fmtMin(first(t)[1])} → {st(last(t)[0])} {fmtMin(last(t)[1])}
                  {en ? `, stops at ${t.stops.length} of 12 stations.` : `，12 站裡停 ${t.stops.length} 站。`}
                </p>
                <p className="text-sm font-light text-(--text) leading-relaxed">
                  {t.days
                    ? en
                      ? `Runs only on: ${dayList.join(", ")} (marked in the timetable).`
                      : `只在星期${dayList.join("、")}行駛（時刻表有標記）。`
                    : en
                      ? "Runs every day."
                      : "每日行駛。"}
                </p>
                <p className="text-sm font-light text-(--text) leading-relaxed">
                  {en
                    ? `Series ${d.series.key}: ${d.series.count} train${d.series.count > 1 ? "s" : ""} in this timetable, ${d.series.minStops === d.series.maxStops ? `all stopping at ${d.series.minStops} stations` : `stopping at ${d.series.minStops}–${d.series.maxStops} stations`}.`
                    : `${d.series.key} 系列：這份時刻表有 ${d.series.count} 班，${d.series.minStops === d.series.maxStops ? `都停 ${d.series.minStops} 站` : `停 ${d.series.minStops}～${d.series.maxStops} 站`}。`}
                </p>
                <p className="text-xs font-light text-(--muted)">{en ? `Observation, ${asOf}; not an official rule.` : `以上是${asOf}，不是官方規則。`}</p>
                <ul className="divide-y divide-(--border) border-y border-(--border)">
                  {t.stops.map(([s, m], i) => (
                    <li key={s} className="flex items-baseline justify-between py-2 text-sm font-light">
                      <span className="text-(--text)">{st(s)}</span>
                      <span className="font-mono text-(--muted)">
                        {fmtMin(m)}
                        {i === t.stops.length - 1 ? (en ? " (arr.)" : "（抵達）") : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })()
        )}
      </div>
    </div>
  );
}
