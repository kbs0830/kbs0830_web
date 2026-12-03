"use client";

import { useState } from "react";
import { analyzeDay, fmtMin, groupStats, type Dir, type Train } from "@/lib/thsr/overtaking";
import { DAYS_EN, DAYS_ZH, DIR_LABEL, first, last, STATIONS, TRAINS } from "@/lib/thsr/timetable";
import SortBar from "@/components/thsr/SortBar";
import StationStrip from "@/components/thsr/StationStrip";
import type { Locale } from "@/lib/i18n/config";

// 高鐵待避（2026-12-02）：選星期、方向、車次 → 這班在哪站停等、停多久、被哪幾班超過；下面是當天全線統計。
// 算法在 lib/thsr/overtaking.ts（純函式有單元測試）；資料是表定時刻，不是即時。
const btn = "min-h-11 border rounded-sm text-sm font-light transition-colors";
const on = "border-(--accent) text-(--accent) bg-(--accent-light)";
const off = "border-(--border) text-(--muted) hover:text-(--accent)";

const DEFAULT_DAY = 2; // 週三：一般平日的代表

/** 預設車次：該天、該方向裡被超次數最多的（第一眼就有東西看） */
function defaultNo(dayIdx: number, dir: Dir): number {
  const a = analyzeDay(TRAINS, dayIdx);
  const list = a.results.filter((r) => r.train.dir === dir);
  return list.reduce((b, r) => (r.overtakenCount > b.overtakenCount ? r : b), list[0]).train.no;
}

export default function OvertakingTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [day, setDay] = useState(DEFAULT_DAY);
  const [dir, setDir] = useState<Dir>("S");
  const [picked, setPicked] = useState<number>(() => defaultNo(DEFAULT_DAY, "S"));
  // 排序：最常待避的站（次數／站順序）、被超最多次的班次（次數／車次）；預設次數由大到小
  const [rank, setRank] = useState<{ key: "count" | "station"; desc: boolean }>({ key: "count", desc: true });
  const [top, setTop] = useState<{ key: "count" | "no"; desc: boolean }>({ key: "count", desc: true });

  const a = analyzeDay(TRAINS, day);
  const list = a.results.filter((r) => r.train.dir === dir);
  const cur = list.find((r) => r.train.no === picked) ?? list[0];
  const st = (i: number) => (en ? STATIONS[i].en : STATIONS[i].zh);
  const label = (t: Train) => `${t.no} · ${fmtMin(first(t)[1])} ${st(first(t)[0])} → ${st(last(t)[0])} · ${en ? `${t.stops.length} stops` : `停 ${t.stops.length} 站`}`;
  const byNo = (no: number) => list.find((r) => r.train.no === no)?.train;

  const stationRank = a.byStation
    .map((n, i) => ({ i, n }))
    .filter((x) => x.n > 0)
    .toSorted((x, y) => (rank.key === "count" ? x.n - y.n || y.i - x.i : x.i - y.i) * (rank.desc ? -1 : 1));
  const maxN = Math.max(1, ...a.byStation);
  const groups = groupStats(a.results);
  const groupLabel = { few: en ? "5–7 stops" : "停 5～7 站", mid: en ? "8–9 stops" : "停 8～9 站", many: en ? "10–12 stops" : "停 10～12 站" };
  const topTrains = a.results
    .filter((r) => r.overtakenCount > 0)
    .toSorted((x, y) => y.overtakenCount - x.overtakenCount || x.train.no - y.train.no)
    .slice(0, 8)
    .toSorted((x, y) => (top.key === "count" ? x.overtakenCount - y.overtakenCount || x.train.no - y.train.no : x.train.no - y.train.no) * (top.desc ? -1 : 1));

  const pickTrain = (t: Train) => {
    setDir(t.dir);
    setPicked(t.no);
  };
  const changeDir = (d: Dir) => {
    setDir(d);
    setPicked(defaultNo(day, d));
  };

  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <div>
          <p id="ot-day" className="mb-1.5 text-[11px] text-(--muted) font-mono tracking-wide">
            {en ? "Day of the week (some trains run only on certain days)" : "星期幾（有些班次只在特定星期行駛）"}
          </p>
          <div role="group" aria-labelledby="ot-day" className="grid grid-cols-7 gap-1.5">
            {DAYS_ZH.map((z, d) => (
              <button key={d} type="button" aria-pressed={day === d} onClick={() => setDay(d)} className={`${btn} ${day === d ? on : off}`}>
                {en ? DAYS_EN[d] : z}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p id="ot-dir" className="mb-1.5 text-[11px] text-(--muted) font-mono tracking-wide">
            {en ? "Direction" : "方向"}
          </p>
          <div role="group" aria-labelledby="ot-dir" className="grid grid-cols-2 gap-1.5">
            {(["S", "N"] as const).map((d) => (
              <button key={d} type="button" aria-pressed={dir === d} onClick={() => changeDir(d)} className={`${btn} ${dir === d ? on : off}`}>
                {en ? `${DIR_LABEL[d].en} (${d === "S" ? "Nangang → Zuoying" : "Zuoying → Nangang"})` : `${DIR_LABEL[d].zh}（${d === "S" ? "南港→左營" : "左營→南港"}）`}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="ot-train" className="mb-1.5 block text-[11px] text-(--muted) font-mono tracking-wide">
            {en ? `Train (${list.length} run on this day)` : `車次（這天有 ${list.length} 班）`}
          </label>
          <select
            id="ot-train"
            value={cur.train.no}
            onChange={(e) => setPicked(Number(e.target.value))}
            className="min-h-11 w-full bg-(--bg) border border-(--border) rounded-sm px-3 text-sm font-light text-(--text) focus:outline-none focus:border-(--accent)"
          >
            {list.map((r) => (
              <option key={r.train.no} value={r.train.no}>
                {label(r.train)}
                {r.overtakenCount > 0 ? (en ? ` · passed ×${r.overtakenCount}` : ` · 被超 ${r.overtakenCount} 次`) : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div aria-live="polite" className="min-h-60">
        <div className="mb-5 rounded-sm border border-(--border) bg-(--surface)/40 px-3.5 pt-4 pb-3">
          <p className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-3xl font-light text-(--text) font-mono">{cur.train.no}</span>
            <span className="text-sm font-light text-(--muted)">
              {st(first(cur.train)[0])} {fmtMin(first(cur.train)[1])} → {st(last(cur.train)[0])} {fmtMin(last(cur.train)[1])}
              {en ? ` · ${cur.train.stops.length} stops` : `・停 ${cur.train.stops.length} 站`}
            </span>
          </p>
          <StationStrip
            en={en}
            stops={cur.train.stops.map((x) => x[0])}
            marks={cur.waits.map((w) => w.station)}
            from={first(cur.train)[0]}
            to={last(cur.train)[0]}
            markLabel={en ? "Waits at" : "待避站"}
          />
          <p className="mt-2 flex flex-wrap gap-x-4 text-[11px] font-mono text-(--muted)">
            <span>● {en ? "stops" : "停靠"}</span>
            <span>○ {en ? "no stop" : "不停"}</span>
            <span>◆ {en ? "waits to be passed" : "待避"}</span>
          </p>
        </div>
        {cur.waits.length === 0 ? (
          <p className="mt-4 text-sm font-light text-(--text) leading-relaxed">
            {en ? "In the scheduled times this train is not passed by any other train on this day." : "照表定時刻，這班車在這一天沒有被其他班次超過。"}
          </p>
        ) : (
          <>
            <p className="mt-4 text-sm font-light text-(--text)">
              {en ? `Passed ${cur.overtakenCount} time${cur.overtakenCount > 1 ? "s" : ""}, at ${cur.waits.length} station${cur.waits.length > 1 ? "s" : ""}:` : `共被超過 ${cur.overtakenCount} 次，在 ${cur.waits.length} 個站待避：`}
            </p>
            <ul className="mt-2 divide-y divide-(--border) border-y border-(--border)">
              {cur.waits.map((w) => (
                <li key={w.station} className="py-3">
                  <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-lg font-light text-(--text)">{st(w.station)}</span>
                    <span className="text-xs font-light text-(--muted)">
                      {w.extraMin > 0
                        ? en
                          ? `about ${w.extraMin} min longer than the fastest train on this leg`
                          : `比同區間最快的班次多花約 ${w.extraMin} 分`
                        : en
                          ? "no extra time visible in the timetable"
                          : "表上看不出多花時間"}
                    </span>
                  </p>
                  <p className="mt-1 text-xs font-light text-(--muted)">{en ? "Passed by:" : "被這幾班超過："}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {w.passedBy.map((no) => {
                      const y = byNo(no);
                      return (
                        <button
                          key={no}
                          type="button"
                          onClick={() => y && pickTrain(y)}
                          className="min-h-11 min-w-11 px-3 border border-(--border) rounded-sm text-xs font-light text-(--text) hover:text-(--accent) hover:border-(--accent) transition-colors"
                        >
                          <span className="font-mono">{no}</span>
                          {y && <span className="ml-1.5 text-(--muted)">{en ? `${fmtMin(first(y)[1])} dep. · ${y.stops.length} stops` : `${fmtMin(first(y)[1])} 發・停 ${y.stops.length} 站`}</span>}
                        </button>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        <details className="mt-4 group">
          <summary className="min-h-11 flex items-center cursor-pointer list-none text-xs text-(--accent) underline underline-offset-4 decoration-(--border) [&::-webkit-details-marker]:hidden">
            {en ? "Show this train's scheduled times" : "看這班車的表定時刻"}
          </summary>
          <ul className="mt-1 divide-y divide-(--border) border-y border-(--border)">
            {cur.train.stops.map(([s, m], i) => (
              <li key={s} className="flex items-baseline justify-between py-2 text-sm font-light">
                <span className="text-(--text)">{st(s)}</span>
                <span className="font-mono text-(--muted)">
                  {fmtMin(m)}
                  {i === cur.train.stops.length - 1 ? (en ? " (arr.)" : "（抵達）") : ""}
                </span>
              </li>
            ))}
          </ul>
        </details>
      </div>

      <section aria-labelledby="ot-stat" className="space-y-6">
        <h2 id="ot-stat" className="text-[11px] text-(--muted) font-mono tracking-wide">
          {en ? `Whole line on ${DAYS_EN[day]}: ${a.results.length} trains` : `星期${DAYS_ZH[day]}全線統計（${a.results.length} 班）`}
        </h2>
        <div>
          <h3 className="text-sm font-light text-(--text)">{en ? "Stations where trains wait most often" : "最常待避的站"}</h3>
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
          <ul className="mt-2 space-y-1.5">
            {stationRank.map(({ i, n }) => (
              <li key={i} className="grid grid-cols-[4.5rem_1fr_2rem] items-center gap-3 text-sm font-light">
                <span className="text-(--text)">{st(i)}</span>
                <span aria-hidden className="h-2 rounded-sm bg-(--accent)" style={{ width: `${Math.max(4, (n / maxN) * 100)}%` }} />
                <span className="font-mono text-(--muted) text-right">{n}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs font-light text-(--muted)">{en ? "Count of times a train is passed at that station." : "數字是在那一站被超車的次數。"}</p>
        </div>
        <div>
          <h3 className="text-sm font-light text-(--text)">{en ? "How often a train gets passed, by number of stops" : "依停靠站數，一班車平均被超幾次"}</h3>
          <ul className="mt-2 divide-y divide-(--border) border-y border-(--border)">
            {groups.map((g) => (
              <li key={g.id} className="flex items-baseline justify-between gap-3 py-2.5 text-sm font-light">
                <span className="text-(--text)">
                  {groupLabel[g.id]}
                  <span className="ml-2 text-xs text-(--muted)">{en ? `${g.trains} trains` : `${g.trains} 班`}</span>
                </span>
                <span className="text-right">
                  <span className="font-mono text-(--text)">{g.avg.toFixed(2)}</span>
                  <span className="ml-1 text-xs text-(--muted)">{en ? `× · ${Math.round(g.shareOvertaken * 100)}% passed at least once` : `次・${Math.round(g.shareOvertaken * 100)}% 至少被超一次`}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        {topTrains.length > 0 && (
          <div>
            <h3 className="text-sm font-light text-(--text)">{en ? "Trains passed most often (top 8)" : "被超最多次的班次（前 8 名）"}</h3>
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
                  onClick={() => pickTrain(r.train)}
                  className="min-h-11 px-3 border border-(--border) rounded-sm text-xs font-light text-(--text) hover:text-(--accent) hover:border-(--accent) transition-colors"
                >
                  <span className="font-mono">{r.train.no}</span>
                  <span className="ml-1.5 text-(--muted)">{en ? `passed ×${r.overtakenCount}` : `被超 ${r.overtakenCount} 次`}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
