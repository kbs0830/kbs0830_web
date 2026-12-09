"use client";

import { useState } from "react";
import { buildChainage, crossingsFor, positionAt } from "@/features/thsr/lib/crossing";
import { analyzeDay, fmtMin, groupStats, type Dir, type Train } from "@/features/thsr/lib/overtaking";
import { overtakingAnswer } from "@/features/thsr/lib/answers";
import { DAYS_EN, DAYS_ZH, DIR_LABEL, first, last, STATIONS, TRAINS } from "@/features/thsr/lib/timetable";
import type { Locale } from "@/shared/i18n/config";
import AnswerLead from "@/shared/transport/AnswerLead";
import ChartFigure from "@/shared/transport/ChartFigure";
import ChoiceGroup from "@/shared/transport/ChoiceGroup";
import CompareBars from "@/shared/transport/CompareBars";
import QueryLayout from "@/shared/transport/QueryLayout";
import RouteTimeline, { type TimelineRow } from "@/shared/transport/RouteTimeline";
import SortBar from "@/shared/transport/SortBar";
import TermHint from "@/shared/transport/TermHint";
import TimeSpaceChart, { type TsTrain } from "@/shared/transport/TimeSpaceChart";
import TrainButton from "@/shared/transport/TrainButton";
import TrainInput from "@/shared/transport/TrainInput";
import { useHashSync, writeHash } from "@/shared/transport/hash";
import { tsStations } from "@/features/thsr/components/stations";

// 高鐵待避（2026-12-02；12-03 改交通共用版型 parts/18.md §10）：選星期、方向、輸入車次 → 一句結論、時空圖（被超車的過程）、
// 沿途時間軸（在哪站停等、被哪幾班超過，點車次改查那班）；下面是當天全線統計。
// 算法在 features/thsr/lib/overtaking.ts（單元測試）；資料是表定時刻，不是即時。網址 #overtaking/<車次>/<星期 0-6>。
const CH = buildChainage(TRAINS);
const DEFAULT_DAY = 2; // 週三：一般平日的代表

/** 預設車次：該天、該方向裡被超次數最多的（第一眼就有東西看） */
function defaultNo(dayIdx: number, dir: Dir): number {
  const list = analyzeDay(TRAINS, dayIdx).results.filter((r) => r.train.dir === dir);
  return list.reduce((b, r) => (r.overtakenCount > b.overtakenCount ? r : b), list[0]).train.no;
}

export default function OvertakingTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [day, setDay] = useState(DEFAULT_DAY);
  const [text, setText] = useState(() => String(defaultNo(DEFAULT_DAY, "S")));
  const [selected, setSelected] = useState<number | string | null>(null);
  // 排序：最常待避的站（次數／站順序）、被超最多次的班次（次數／車次）；預設次數由大到小
  const [rank, setRank] = useState<{ key: "count" | "station"; desc: boolean }>({ key: "count", desc: true });
  const [top, setTop] = useState<{ key: "count" | "no"; desc: boolean }>({ key: "count", desc: true });

  useHashSync("overtaking", ([n, d]) => {
    if (/^\d{1,4}$/.test(n ?? "")) setText(n);
    const hd = Number(d);
    if (d && Number.isInteger(hd) && hd >= 0 && hd < 7) setDay(hd);
  });

  const a = analyzeDay(TRAINS, day);
  const no = Number(text);
  const cur = /^\d{1,4}$/.test(text) ? a.results.find((r) => r.train.no === no) : undefined;
  const dir: Dir = cur?.train.dir ?? (no % 2 ? "S" : "N");
  const list = a.results.filter((r) => r.train.dir === dir);
  const st = (i: number) => (en ? STATIONS[i].en : STATIONS[i].zh);
  const byNo = (n: number) => a.results.find((r) => r.train.no === n)?.train;

  const setTrain = (n: number, d = day) => {
    setText(String(n));
    setSelected(null);
    writeHash("overtaking", [n, d]);
  };
  const changeDir = (d: Dir) => setTrain(defaultNo(day, d));
  const changeDay = (d: number) => {
    setDay(d);
    if (/^\d{1,4}$/.test(text)) writeHash("overtaking", [text, d]);
  };

  // 即時提示與建議
  const exists = /^\d{1,4}$/.test(text) && TRAINS.some((t) => t.no === no);
  const hint =
    text === ""
      ? en
        ? "Enter a train number, or pick one below."
        : "輸入車次，或從下面挑一班。"
      : !exists
        ? en
          ? `Train ${text} is not in the timetable.`
          : `時刻表裡沒有 ${text} 次。`
        : !cur
          ? en
            ? `Train ${text} does not run on ${DAYS_EN[day]}.`
            : `${text} 次星期${DAYS_ZH[day]}沒有開。`
          : en
            ? `${list.length} ${DIR_LABEL[dir].en.toLowerCase()} trains run on ${DAYS_EN[day]}.`
            : `這天${DIR_LABEL[dir].zh}有 ${list.length} 班。`;
  const chips = list
    .filter((r) => r.overtakenCount > 0)
    .toSorted((x, y) => y.overtakenCount - x.overtakenCount || x.train.no - y.train.no)
    .slice(0, 3)
    .map((r) => ({ value: String(r.train.no), label: en ? `×${r.overtakenCount}` : `被超 ${r.overtakenCount}` }));

  // 時空圖：自己這班＋超過它的班次，時間範圍＝這班的行駛時間
  const overtakers = cur ? [...new Set(cur.waits.flatMap((w) => w.passedBy))].map(byNo).filter((t): t is Train => !!t) : [];
  const passEvents = cur ? crossingsFor(cur.train, overtakers, CH).filter((e) => e.kind === "passedBy") : [];
  const tsTrains: TsTrain[] = cur
    ? [
        { id: cur.train.no, label: en ? `Train ${cur.train.no} (this train)` : `${cur.train.no} 次（這班）`, points: cur.train.stops, self: true },
        ...overtakers.map((t) => ({ id: t.no, label: en ? `Train ${t.no}, ${fmtMin(first(t)[1])} from ${st(first(t)[0])}, ${t.stops.length} stops` : `${t.no} 次・${fmtMin(first(t)[1])} ${st(first(t)[0])}發・停 ${t.stops.length} 站`, points: t.stops })),
      ]
    : [];
  const sel = typeof selected === "number" ? byNo(selected) : undefined;

  // 沿途時間軸：起站到終點每一站（含不停的站）
  const rows: TimelineRow[] = [];
  if (cur) {
    const t = cur.train;
    const a0 = first(t)[0];
    const a1 = last(t)[0];
    const step = a1 > a0 ? 1 : -1;
    for (let i = a0; i !== a1 + step; i += step) {
      const stop = t.stops.find((s) => s[0] === i);
      const w = cur.waits.find((x) => x.station === i);
      rows.push({
        key: i,
        station: st(i),
        time: stop ? fmtMin(stop[1]) : undefined,
        stopped: !!stop,
        end: i === a0 ? "from" : i === a1 ? "to" : undefined,
        mark: w ? "wait" : undefined,
        note: w ? (
          <>
            <p>
              {w.extraMin > 0 ? (en ? `Waits here: about ${w.extraMin} min longer than the fastest train on this leg.` : `在這站待避：比同區間最快的班次多花約 ${w.extraMin} 分。`) : en ? "Waits here (no extra time visible in the timetable)." : "在這站待避（表上看不出多花時間）。"}
            </p>
            <p className="mt-1">{en ? "Passed by:" : "被這幾班超過："}</p>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {w.passedBy.map((n) => {
                const y = byNo(n);
                return (
                  <TrainButton key={n} no={n} onClick={() => y && setTrain(y.no)} label={en ? ": look up this train" : "：改查這班"}>
                    <span>{n}</span>
                    {y && <span className="font-sans text-xs font-light text-(--muted) no-underline">{en ? `${fmtMin(first(y)[1])} dep. · ${y.stops.length} stops` : `${fmtMin(first(y)[1])} 發・停 ${y.stops.length} 站`}</span>}
                  </TrainButton>
                );
              })}
            </div>
          </>
        ) : undefined,
      });
    }
  }

  // 全線統計
  const stationRank = a.byStation
    .map((n, i) => ({ i, n }))
    .filter((x) => x.n > 0)
    .toSorted((x, y) => (rank.key === "count" ? x.n - y.n || y.i - x.i : x.i - y.i) * (rank.desc ? -1 : 1));
  const topStation = a.byStation.reduce((b, n, i) => (n > a.byStation[b] ? i : b), 0);
  const groups = groupStats(a.results);
  const groupLabel = { few: en ? "5–7 stops" : "停 5～7 站", mid: en ? "8–9 stops" : "停 8～9 站", many: en ? "10–12 stops" : "停 10～12 站" };
  const topTrains = a.results
    .filter((r) => r.overtakenCount > 0)
    .toSorted((x, y) => y.overtakenCount - x.overtakenCount || x.train.no - y.train.no)
    .slice(0, 8)
    .toSorted((x, y) => (top.key === "count" ? x.overtakenCount - y.overtakenCount || x.train.no - y.train.no : x.train.no - y.train.no) * (top.desc ? -1 : 1));

  // 手機第一屏要看到結論（parts/18.md 頁長目標）：車次放最上面，方向兩顆短按鈕，星期在最後
  const query = (
    <>
      <TrainInput
        id="ot-train"
        label={en ? "Train number" : "車次"}
        value={text}
        onChange={(v) => {
          setText(v);
          setSelected(null);
          if (v) writeHash("overtaking", [v, day]);
        }}
        hint={hint}
        hintTone={cur || text === "" ? "muted" : "warn"}
        chips={chips}
        chipsLabel={en ? "Trains passed most often" : "被超最多次的班次"}
        describedBy="ot-out"
      />
      <ChoiceGroup
        id="ot-dir"
        label={en ? "Direction (picks the most-passed train)" : "方向（換方向會帶出被超最多次的那班）"}
        options={(["S", "N"] as const).map((d) => ({ value: d, label: en ? `${DIR_LABEL[d].en} · to ${d === "S" ? "Zuoying" : "Nangang"}` : `${DIR_LABEL[d].zh}・往${d === "S" ? "左營" : "南港"}` }))}
        value={dir}
        onChange={changeDir}
      />
      <ChoiceGroup id="ot-day" label={en ? "Day (some trains run only on certain days)" : "星期幾（有些班次只在特定星期開）"} options={DAYS_ZH.map((z, d) => ({ value: d, label: en ? DAYS_EN[d] : z }))} value={day} onChange={changeDay} />
    </>
  );

  return (
    <QueryLayout query={query} requery={cur ? (en ? `Train ${cur.train.no} · ${DAYS_EN[day]}` : `${cur.train.no} 次・星期${DAYS_ZH[day]}`) : undefined} requeryLabel={en ? "Change" : "改查詢"}>
      <div id="ot-out" aria-live="polite" className="min-h-60">
        {!cur ? (
          <AnswerLead tone="empty" sub={en ? "Try one of the suggested trains on the left." : "可以點輸入框下面建議的車次。"}>
            {hint}
          </AnswerLead>
        ) : (
          <>
            <AnswerLead
              sub={
                <>
                  {en ? `${DAYS_EN[day]} · scheduled times` : `星期${DAYS_ZH[day]}・表定時刻`}
                  {cur.waits.length > 0 && (en ? ` · passed ${cur.overtakenCount} time${cur.overtakenCount > 1 ? "s" : ""} at ${cur.waits.length} station${cur.waits.length > 1 ? "s" : ""}` : `・共被超過 ${cur.overtakenCount} 次，在 ${cur.waits.length} 個站待避`)}
                </>
              }
            >
              {overtakingAnswer(en, cur.train, cur.waits)}
            </AnswerLead>
            <p className="-mt-3 mb-6 text-xs font-light text-(--muted)">
              {en ? "What is " : "什麼是"}
              <TermHint term={en ? "overtaking" : "待避"}>
                {en
                  ? "A slower train stops at a station and waits on a side track while a faster train behind it passes through. It costs the slower train a few minutes."
                  : "慢車停在車站的側線，讓後面開過來的快車先通過；慢車因此多停幾分鐘。"}
              </TermHint>
              {en ? "?" : "？"}
            </p>

            {overtakers.length > 0 && (
              <ChartFigure
                title={en ? "How it gets passed" : "被超車的過程"}
                caption={
                  en ? (
                    <>Stations run left to right ({dir === "S" ? "north to south" : "south to north"} for this train), time runs downward. The dark thick line is train {cur.train.no}; blue lines are the trains that pass it. A blue line starts behind (above) the dark one and crosses it at the dot: that is where it overtakes. The timetable only has departure times, so the wait shows as a slower slope rather than a pause. Tap a line to highlight it.</>
                  ) : (
                    <>橫軸是車站（左北右南），往下時間越晚。黑色粗線是 {cur.train.no} 次，藍線是超過它的班次；藍線從黑線後面（上方）出發、在圓點追過黑線，那裡就是被超車的地方。時刻表只有出發時間，所以停等不會畫成垂直一段，而是那一段斜率變緩。點一條線可以把它亮起來。</>
                  )
                }
              >
                <TimeSpaceChart
                  stations={tsStations(en, CH)}
                  trains={tsTrains}
                  events={passEvents.map((e) => ({ pos: positionAt(cur.train, e.time, CH) ?? 0, t: e.time, trainId: e.other.no }))}
                  t0={Math.floor(first(cur.train)[1] / 5) * 5 - 5}
                  t1={Math.ceil(last(cur.train)[1] / 5) * 5 + 5}
                  selected={selected}
                  onSelect={(id) => setSelected(id === selected ? null : id)}
                  onActivate={(id) => typeof id === "number" && id !== cur.train.no && setTrain(id)}
                  fmtTime={fmtMin}
                  verticalLabels={!en}
                  label={en ? `Time-space chart: train ${cur.train.no} and ${overtakers.length} trains that pass it.` : `時空圖：${cur.train.no} 次與超過它的 ${overtakers.length} 班車。`}
                />
                {sel && sel.no !== cur.train.no && (
                  <p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm font-light text-(--text)">
                    <span>{en ? `Train ${sel.no}: ${st(first(sel)[0])} ${fmtMin(first(sel)[1])} → ${st(last(sel)[0])} ${fmtMin(last(sel)[1])}, ${sel.stops.length} stops` : `${sel.no} 次：${st(first(sel)[0])} ${fmtMin(first(sel)[1])} → ${st(last(sel)[0])} ${fmtMin(last(sel)[1])}・停 ${sel.stops.length} 站`}</span>
                    <button type="button" onClick={() => setTrain(sel.no)} className="min-h-11 text-sm text-(--accent) underline underline-offset-4">
                      {en ? "Look up this train" : "改查這班"}
                    </button>
                  </p>
                )}
              </ChartFigure>
            )}

            <h3 className="mt-8 mb-3 text-sm font-normal text-(--text)">{en ? "Along the way" : "沿途"}</h3>
            <RouteTimeline rows={rows} label={en ? `Stops of train ${cur.train.no}` : `${cur.train.no} 次沿途各站`} />
          </>
        )}
      </div>

      {/* 全線統計收起來（頁長目標：手機整頁 ≤ 4 屏），標題寫出最常待避的站，不展開也有結論 */}
      <details className="group mt-12 border-y border-(--border)">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm text-(--text) [&::-webkit-details-marker]:hidden">
          <span>
            {en ? `Whole line on ${DAYS_EN[day]}` : `星期${DAYS_ZH[day]}全線統計`}
            {stationRank.length > 0 && <span className="ml-2 text-xs font-light text-(--muted)">{en ? `most waits: ${st(topStation)}` : `最常待避：${st(topStation)}`}</span>}
          </span>
          <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
        </summary>
      <section aria-labelledby="ot-stat" className="space-y-8 pb-6">
        <h2 id="ot-stat" className="font-mono text-xs tracking-wide text-(--muted)">
          {en ? `Whole line on ${DAYS_EN[day]}: ${a.results.length} trains` : `星期${DAYS_ZH[day]}全線統計（${a.results.length} 班）`}
        </h2>
        <div>
          <h3 className="text-sm font-normal text-(--text)">{en ? "Stations where trains wait most often" : "最常待避的站"}</h3>
          <div className="mt-2">
            <SortBar
              en={en}
              options={[{ key: "count", label: en ? "Count" : "次數" }, { key: "station", label: en ? "Station order" : "站順序" }]}
              sortKey={rank.key}
              desc={rank.desc}
              onChange={(key, desc) => setRank({ key, desc })}
              descLabel={rank.key === "station" ? (en ? "Zuoying first" : "左營在前") : undefined}
              ascLabel={rank.key === "station" ? (en ? "Nangang first" : "南港在前") : undefined}
            />
          </div>
          <div className="mt-2">
            <CompareBars label={en ? "Overtaking count by station" : "各站被超車次數"} items={stationRank.map(({ i, n }) => ({ key: i, label: st(i), value: n, display: String(n) }))} />
          </div>
          <p className="mt-1.5 text-xs font-light text-(--muted)">{en ? "Bar length and number: times a train is passed at that station on this day." : "長條與數字：這一天在那一站被超車的次數。"}</p>
        </div>
        <div>
          <h3 className="text-sm font-normal text-(--text)">{en ? "The more stops, the more often a train is passed" : "停越多站，越常被超車"}</h3>
          <div className="mt-2">
            <CompareBars
              label={en ? "Average times passed by number of stops" : "依停靠站數的平均被超次數"}
              items={groups.map((g) => ({
                key: g.id,
                label: groupLabel[g.id],
                value: g.avg,
                display: en ? `${g.avg.toFixed(2)}×` : `${g.avg.toFixed(2)} 次`,
                sub: en ? `${g.trains} trains · ${Math.round(g.shareOvertaken * 100)}% passed at least once` : `${g.trains} 班・${Math.round(g.shareOvertaken * 100)}% 至少被超一次`,
              }))}
            />
          </div>
        </div>
        {topTrains.length > 0 && (
          <div>
            <h3 className="text-sm font-normal text-(--text)">{en ? "Trains passed most often (top 8)" : "被超最多次的班次（前 8 名）"}</h3>
            <div className="mt-2">
              <SortBar
                en={en}
                options={[{ key: "count", label: en ? "Times passed" : "被超次數" }, { key: "no", label: en ? "Train no." : "車次" }]}
                sortKey={top.key}
                desc={top.desc}
                onChange={(key, desc) => setTop({ key, desc })}
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {topTrains.map((r) => (
                <button
                  key={r.train.no}
                  type="button"
                  onClick={() => setTrain(r.train.no)}
                  className="min-h-11 rounded-sm border border-(--border) px-3 text-xs font-light text-(--text) transition-colors hover:border-(--accent) hover:text-(--accent)"
                >
                  <span className="font-mono">{r.train.no}</span>
                  <span className="ml-1.5 text-(--muted)">{en ? `passed ×${r.overtakenCount}` : `被超 ${r.overtakenCount} 次`}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
      </details>
    </QueryLayout>
  );
}
