"use client";

import { useState } from "react";
import { decodeTrainNumber } from "@/features/thsr/lib/numbers";
import { fmtMin } from "@/features/thsr/lib/overtaking";
import { numberAnswer } from "@/features/thsr/lib/answers";
import { DAYS_EN, DAYS_ZH, DIR_LABEL, EFFECTIVE, first, last, STATIONS, TRAINS, ymdEn, ymdZh } from "@/features/thsr/lib/timetable";
import type { Locale } from "@/shared/i18n/config";
import AnswerLead from "@/shared/transport/AnswerLead";
import ChartFigure from "@/shared/transport/ChartFigure";
import QueryLayout from "@/shared/transport/QueryLayout";
import RouteStrip from "@/shared/transport/RouteStrip";
import RouteTimeline from "@/shared/transport/RouteTimeline";
import TrainInput from "@/shared/transport/TrainInput";
import { goToHash, useHashSync, writeHash } from "@/shared/transport/hash";
import { codeLegend, diagramStations } from "@/features/thsr/components/stations";

// 高鐵車次解讀（2026-12-02；12-03 改交通共用版型 parts/18.md §10）：輸入車次 → 一句結論、停靠站點條、方向與行駛星期、同系列規律、沿途時刻。
// 規律是「依時刻表觀察」，不是官方規則（features/thsr/lib/numbers.ts 逐條驗證）。網址 #numbers/<車次>。
const EXAMPLES = ["803", "105", "611", "1202", "1546", "1985"];

export default function TrainNumberTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [text, setText] = useState("803");
  useHashSync("numbers", ([n]) => {
    if (/^\d{1,4}$/.test(n ?? "")) setText(n);
  });
  const set = (v: string) => {
    setText(v);
    if (v) writeHash("numbers", [v]);
  };

  const d = decodeTrainNumber(text);
  const st = (i: number) => (en ? STATIONS[i].en : STATIONS[i].zh);
  const asOf = en ? `per the timetable effective ${ymdEn(EFFECTIVE)}` : `依 ${ymdZh(EFFECTIVE)} 起適用時刻表觀察`;
  // 時刻表裡沒有時，建議同奇偶、號碼最接近的兩班
  const near =
    d.kind === "unknown"
      ? TRAINS.filter((t) => t.no % 2 === Number(text) % 2)
          .toSorted((a, b) => Math.abs(a.no - Number(text)) - Math.abs(b.no - Number(text)))
          .slice(0, 2)
          .map((t) => String(t.no))
      : [];
  const hint =
    d.kind === "invalid"
      ? en
        ? "Enter 1 to 4 digits, for example 803."
        : "請輸入 1～4 位數的車次，例如 803。"
      : d.kind === "unknown"
        ? en
          ? `Train ${text} is not in this timetable.`
          : `時刻表裡沒有這個車次（${text}）。`
        : undefined;

  const query = (
    <TrainInput
      id="tn-in"
      label={en ? "Train number (1–4 digits)" : "車次號碼（1～4 位數）"}
      value={text}
      onChange={set}
      hint={hint}
      hintTone="warn"
      chips={(near.length ? near : EXAMPLES).map((v) => ({ value: v }))}
      chipsLabel={near.length ? (en ? "Nearby numbers in the timetable" : "時刻表裡最接近的車次") : en ? "Examples" : "範例"}
      describedBy="tn-out"
    />
  );

  return (
    <QueryLayout query={query} requeryLabel={en ? "Change" : "改查詢"}>
      <div id="tn-out" aria-live="polite" className="min-h-64">
        {d.kind === "invalid" ? (
          <AnswerLead tone="empty">{hint}</AnswerLead>
        ) : d.kind === "unknown" ? (
          <AnswerLead tone="empty" sub={en ? `Odd = southbound, even = northbound (${asOf}).` : `單數＝南下、雙數＝北上（${asOf}）。`}>
            {en
              ? `Train ${text} is not in this timetable (effective ${ymdEn(EFFECTIVE)}); it may be an extra or holiday train from another notice. By parity alone it would be ${DIR_LABEL[d.dir].en.toLowerCase()}.`
              : `這份時刻表（${ymdZh(EFFECTIVE)} 起適用）裡沒有這個車次（${text} 次），可能是其他公告的加班車。只看奇偶：${d.dir === "S" ? "單數" : "雙數"}，對應${DIR_LABEL[d.dir].zh}。`}
          </AnswerLead>
        ) : (
          (() => {
            const t = d.train;
            const dayList = t.days ? t.days.flatMap((v, i) => (v ? [en ? DAYS_EN[i] : DAYS_ZH[i]] : [])) : [];
            const stops = t.stops.map((s) => s[0]);
            const a0 = first(t)[0];
            const a1 = last(t)[0];
            const step = a1 > a0 ? 1 : -1;
            const rows = [];
            for (let i = a0; i !== a1 + step; i += step) {
              const s = t.stops.find((x) => x[0] === i);
              rows.push({ key: i, station: st(i), time: s ? fmtMin(s[1]) : undefined, stopped: !!s, end: i === a0 ? ("from" as const) : i === a1 ? ("to" as const) : undefined });
            }
            return (
              <>
                <AnswerLead
                  sub={
                    t.days
                      ? en
                        ? `Runs only on: ${dayList.join(", ")} (marked in the timetable).`
                        : `只在星期${dayList.join("、")}行駛（時刻表有標記）。`
                      : en
                        ? "Runs every day."
                        : "每日行駛。"
                  }
                >
                  {numberAnswer(en, t)}
                </AnswerLead>
                <ChartFigure
                  title={en ? "Where it stops" : "停哪些站"}
                  caption={
                    en ? (
                      <>Filled dots are stops, hollow dots are stations it passes without stopping; A and B are where it starts and ends. Tap a station to see the seats from there (from the start station of this train).</>
                    ) : (
                      <>實心點是停靠站、空心點是過站不停；「起」「訖」是這班的起訖站。點一站可以查從這班起站到那站的剩餘座位。</>
                    )
                  }
                >
                  <RouteStrip
                    en={en}
                    stations={diagramStations(en)}
                    stops={stops}
                    from={a0}
                    to={a1}
                    vertical={!en}
                    legend={en ? codeLegend : undefined}
                    label={en ? `Train ${t.no} stops at ${t.stops.length} of 12 stations.` : `${t.no} 次 12 站停 ${t.stops.length} 站。`}
                    actionLabel={() => (en ? "Seats to " : "查剩餘座位到")}
                    onStationClick={(i) => i !== a0 && goToHash("seats", [a0, i])}
                  />
                </ChartFigure>
                <p className="text-sm font-light leading-relaxed text-(--text)">
                  {en
                    ? `Series ${d.series.key}: ${d.series.count} train${d.series.count > 1 ? "s" : ""} in this timetable, ${d.series.minStops === d.series.maxStops ? `all stopping at ${d.series.minStops} stations` : `stopping at ${d.series.minStops}–${d.series.maxStops} stations`}.`
                    : `${d.series.key} 系列：這份時刻表有 ${d.series.count} 班，${d.series.minStops === d.series.maxStops ? `都停 ${d.series.minStops} 站` : `停 ${d.series.minStops}～${d.series.maxStops} 站`}。`}
                </p>
                <p className="mt-1 text-xs font-light text-(--muted)">{en ? `Observation, ${asOf}; not an official rule.` : `以上是${asOf}，不是官方規則。`}</p>
                <h3 className="mt-8 mb-3 text-sm font-normal text-(--text)">{en ? "Scheduled times" : "表定時刻"}</h3>
                <RouteTimeline rows={rows} label={en ? `Scheduled times of train ${t.no}` : `${t.no} 次表定時刻`} />
              </>
            );
          })()
        )}
      </div>
    </QueryLayout>
  );
}
