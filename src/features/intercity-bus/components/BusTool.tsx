"use client";

import { useState, type ReactNode } from "react";
import { durText, hhmm, type ExplorerData, type RouteRow } from "@/features/intercity-bus/lib/intercity-bus";
import { busAnswer, summarizeOps, type OpSummary } from "@/features/intercity-bus/lib/intercity-bus-answers";
import type { RailTime } from "@/features/intercity-bus/lib/intercity-bus-rail";
import AnswerLead from "@/shared/transport/AnswerLead";
import ChartFigure from "@/shared/transport/ChartFigure";
import ChoiceGroup, { fieldLabel } from "@/shared/transport/ChoiceGroup";
import CompareBars, { type BarItem } from "@/shared/transport/CompareBars";
import QueryLayout from "@/shared/transport/QueryLayout";
import ResultList from "@/shared/transport/ResultList";
import SortBar from "@/shared/transport/SortBar";
import { StationPair } from "@/shared/transport/StationPicker";
import StatusPill from "@/shared/transport/StatusPill";
import TermHint from "@/shared/transport/TermHint";
import { useHashSync, writeHash } from "@/shared/transport/hash";
import { POPULAR, cityStations } from "@/features/intercity-bus/components/cities";

// 國道客運（2026-12-03 改成交通共用版型，parts/18.md §10）：選起訖城市 → 一句結論 → 各家客運比一比（票價／時間／班次，點一家看細節）→ 路線清單（可排序）→ 完整表格。
// 整頁只有這一個互動元件，資料由 server 端整理好傳進來（沒有外部連線）。網址 #bus/<起>/<訖>/<業者>，重新整理、分享都還原。
type SortKey = "fare" | "med" | "wd" | "first" | "last";
type Metric = "fare" | "time" | "trips";
const DEFAULT_DESC: Record<SortKey, boolean> = { fare: false, med: false, wd: true, first: false, last: true };
const SEAT: Record<string, { zh: string; en: string }> = {
  s4: { zh: "四排座", en: "4-across seats" },
  s3: { zh: "三排座", en: "3-across seats" },
  s2: { zh: "兩排座", en: "2-across seats" },
};

const sortValue = (r: RouteRow, k: SortKey) => (k === "fare" ? r.minFare : k === "med" ? r.med : k === "wd" ? r.wd : k === "first" ? r.first : r.last);
const smooth = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

function Zh({ children, en }: { children: string; en: boolean }) {
  return <span lang={en ? "zh-Hant" : undefined}>{children}</span>;
}
/** 業者名稱：英文頁沒有英文名的業者標 lang */
const OpName = ({ r, en }: { r: { op: string; opZh: boolean }; en: boolean }) => (r.opZh ? <Zh en={en}>{r.op}</Zh> : <>{r.op}</>);

function FareLines({ r, en }: { r: RouteRow; en: boolean }) {
  if (!r.fare)
    return (
      <span className="text-xs text-(--muted)">
        {en ? "Not in the data; " : "資料裡沒有，"}
        {r.site ? (
          <a href={r.site} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-(--accent) underline underline-offset-4">
            {en ? "check the operator's site" : "請查業者官網"}
          </a>
        ) : en ? (
          "ask the operator"
        ) : (
          "請洽業者"
        )}
      </span>
    );
  return (
    <ul className="font-mono text-xs tabular-nums leading-relaxed">
      {(["s4", "s3", "s2"] as const)
        .filter((s) => r.fare?.[s])
        .map((s) => {
          const f = r.fare![s]!;
          return (
            <li key={s}>
              <span className="font-sans text-(--muted)">{en ? SEAT[s].en : SEAT[s].zh} </span>
              {en ? "full" : "全票"} {f[0]}
              {f[1] !== null && (en ? ` · half ${f[1]}` : `／半票 ${f[1]}`)}
              {f[2] !== null && f[2] < f[0] && (en ? ` · promo ${f[2]}` : `／優惠價 ${f[2]}`)}
            </li>
          );
        })}
      {r.fareAt && (
        <li className="mt-1 font-sans font-light text-(--muted)">
          {en ? "Price filed for " : "票價是這條路線「"}
          <Zh en={en}>{r.fareAt[0]}</Zh> → <Zh en={en}>{r.fareAt[1]}</Zh>
          {en ? " on this route" : "」的申報價"}
        </li>
      )}
    </ul>
  );
}

/** 點了一家客運後看到的細節：每條路線的起訖、途經站、票價組成、班次 */
function RouteDetail({ r, en }: { r: RouteRow; en: boolean }) {
  return (
    <li className="rounded-sm border border-(--border) bg-(--surface)/40 px-4 py-3">
      <p className="font-mono text-xs tracking-wide text-(--muted)">
        {en ? "Route" : "路線"} {r.no}
      </p>
      <p className="mt-0.5 text-sm font-light leading-snug text-(--text)">
        <Zh en={en}>{r.from}</Zh> → <Zh en={en}>{r.to}</Zh>
      </p>
      {r.via.length > 0 && (
        <p className="mt-0.5 text-xs font-light leading-relaxed text-(--muted)">
          {en ? "Via " : "途經 "}
          {r.via.map((v, i) => (
            <span key={`${v}${i}`}>
              {i > 0 && (en ? ", " : "、")}
              <Zh en={en}>{v}</Zh>
            </span>
          ))}
        </p>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm font-light">
        <div>
          <dt className="text-xs text-(--muted)">{en ? "Weekday / Sunday" : "平日／假日班次"}</dt>
          <dd className="font-mono tabular-nums">
            {r.wd} / {r.su}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-(--muted)">{en ? "Travel time" : "行車時間"}</dt>
          <dd className="font-mono tabular-nums">{durText(r.med, en)}</dd>
        </div>
        <div>
          <dt className="text-xs text-(--muted)">{en ? "First–last (weekday)" : "首末班（平日）"}</dt>
          <dd className="font-mono tabular-nums">
            {hhmm(r.first)}–{hhmm(r.last)}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-xs text-(--muted)">{en ? "Fare (NT$)" : "票價（元）"}</dt>
          <dd>
            <FareLines r={r} en={en} />
          </dd>
        </div>
      </dl>
    </li>
  );
}

/** 一天 24 小時每小時發車班數（收在「幾點最密」裡）：平日／假日切換 */
function DayTimeline({ wd, su, en, name }: { wd: number[]; su: number[]; en: boolean; name: string }) {
  const [day, setDay] = useState<"wd" | "su">("wd");
  const hist = day === "wd" ? wd : su;
  const max = Math.max(1, ...wd, ...su);
  const total = hist.reduce((a, b) => a + b, 0);
  const peakH = hist.reduce((best, n, h) => (n > hist[best] ? h : best), 0);
  const hh = String(peakH).padStart(2, "0");
  return (
    <div>
      <ChoiceGroup
        id="bus-day"
        label={en ? "Day" : "星期"}
        options={[
          { value: "wd" as const, label: en ? "Weekday" : "平日" },
          { value: "su" as const, label: en ? "Sunday" : "假日（週日）" },
        ]}
        value={day}
        onChange={setDay}
      />
      <figure className="mt-3">
        <div
          role="img"
          aria-label={en ? `${name}: departures per hour, ${total} in total, busiest hour ${hh}:00 with ${hist[peakH]}` : `${name}：每小時發車班數，共 ${total} 班，最密是 ${peakH} 點的 ${hist[peakH]} 班`}
          className="relative flex h-28 items-end gap-0.5 border-b border-(--border) pt-5"
        >
          <span aria-hidden className="absolute left-0 top-0 font-mono text-[10px] text-(--muted)">
            {max}
          </span>
          {hist.map((n, h) => (
            <div key={h} className="flex h-full min-w-0 flex-1 items-end">
              <div className={`w-full rounded-t-[1px] ${n === hist[peakH] && n > 0 ? "bg-(--accent)" : "bg-(--accent)/55"}`} style={{ height: `${(n / max) * 100}%`, minHeight: n > 0 ? 2 : 0 }} />
            </div>
          ))}
        </div>
        <div aria-hidden className="mt-1 grid grid-cols-4 font-mono text-[10px] text-(--muted)">
          {[0, 6, 12, 18].map((h) => (
            <span key={h}>{String(h).padStart(2, "0")}:00</span>
          ))}
        </div>
        <figcaption className="mt-2 text-xs font-light leading-relaxed text-(--muted)">
          {en ? `Each bar is one hour of the day, height = departures. Busiest: ${hh}:00 with ${hist[peakH]}; ${total} in total.` : `一根長條是一天裡的一個小時，高度是發車班數。最密：${peakH} 點，${hist[peakH]} 班；全天共 ${total} 班。`}
        </figcaption>
      </figure>
    </div>
  );
}

const PEAK = [7, 8, 9, 17, 18, 19];
const OFFPEAK = [10, 11, 12, 13, 14, 15, 16];
const gap = (h: number[], hours: number[]) => {
  const n = hours.reduce((s, x) => s + h[x], 0);
  return n ? Math.round((hours.length * 60) / n) : 0;
};

export default function BusTool({ data, rail, en }: { data: ExplorerData; rail: Record<string, RailTime>; en: boolean }) {
  const codes = data.cities.map((c) => c.code);
  const [from, setFrom] = useState("TPE");
  const [to, setTo] = useState("TXG");
  const [sel, setSel] = useState<string | null>(null);
  const [metric, setMetric] = useState<Metric>("fare");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "fare", desc: false });
  const label = (c: string) => data.cities.find((x) => x.code === c)?.label ?? c;

  useHashSync("bus", ([a, b, c]) => {
    if (codes.includes(a) && codes.includes(b) && a !== b) {
      setFrom(a);
      setTo(b);
      setSel(c ?? null);
    }
  });
  const choose = (f: string, t: string) => {
    setFrom(f);
    setTo(t);
    setSel(null);
    writeHash("bus", [f, t]);
  };
  const select = (key: string | null, scroll = false) => {
    setSel(key);
    writeHash("bus", key ? [from, to, key] : [from, to]);
    if (key && scroll) requestAnimationFrame(() => document.getElementById("bus-detail")?.scrollIntoView({ block: "start", behavior: smooth() }));
  };

  const pair = from !== to ? data.pairs[`${from}>${to}`] : undefined;
  const wd = pair ? pair.hourWd.reduce((a, b) => a + b, 0) : 0;
  const su = pair ? pair.hourSu.reduce((a, b) => a + b, 0) : 0;
  const routes = pair?.routes ?? [];
  const wdRoutes = routes.filter((r) => r.wd > 0);
  const ops = summarizeOps(routes);
  const railT = rail[`${from}>${to}`] ?? null;
  const opSel: OpSummary | undefined = sel && sel !== "rail" ? ops.find((o) => o.op === sel) : undefined;
  const railSel = sel === "rail" && railT && metric === "time";
  const rows = routes.toSorted((a, b) => {
    const x = sortValue(a, sort.key);
    const y = sortValue(b, sort.key);
    if (x === null && y === null) return 0;
    if (x === null) return 1; // 沒有票價的永遠排後面
    if (y === null) return -1;
    return sort.desc ? y - x : x - y;
  });
  const withSite = ops.filter((o) => o.site);

  const query = (
    <>
      <StationPair
        ids={["bus-from", "bus-to"]}
        labels={en ? ["From", "To"] : ["出發", "目的"]}
        stations={cityStations(data.cities)}
        from={Math.max(0, codes.indexOf(from))}
        to={Math.max(0, codes.indexOf(to))}
        onChange={(f, t) => choose(codes[f], codes[t])}
        en={en}
      />
      <div>
        <p id="bus-popular" className={fieldLabel}>
          {en ? "Popular routes" : "常用路線"}
        </p>
        <div role="group" aria-labelledby="bus-popular" className="grid grid-cols-2 gap-1.5">
          {POPULAR.map(([a, b]) => {
            const on = a === from && b === to;
            return (
              <button
                key={`${a}${b}`}
                type="button"
                aria-pressed={on}
                onClick={() => choose(a, b)}
                className={`min-h-11 rounded-sm border px-2 text-sm font-light transition-colors ${on ? "border-(--accent) bg-(--accent-light) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`}
              >
                {label(a)} → {label(b)}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-xs font-light text-(--muted)">{en ? "Type to search a city, or tap a popular route." : "可以打字找城市（也可打「機場」「板橋」），或直接點常用路線。"}</p>
    </>
  );

  // ── 圖：各家客運比一比 ──
  const opLabelNode = (o: OpSummary): ReactNode => <OpName r={o} en={en} />;
  const items: BarItem[] =
    metric === "fare"
      ? ops
          .filter((o) => o.minFare !== null)
          .toSorted((a, b) => a.minFare! - b.minFare!)
          .map((o) => ({ key: o.op, label: opLabelNode(o), value: o.minFare!, display: en ? `NT$${o.minFare}` : `${o.minFare} 元` }))
      : metric === "time"
        ? [
            ...ops.map((o) => ({ key: o.op, label: opLabelNode(o), value: o.minMed, display: durText(o.minMed, en), sub: undefined as ReactNode })),
            ...(railT
              ? [
                  {
                    key: "rail",
                    label: en ? "THSR" : "高鐵",
                    value: railT.min,
                    display: durText(railT.min, en),
                    sub: en ? `${railT.from} → ${railT.to} stations, fastest scheduled train (TDX THSR timetable)` : `${railT.from}站 → ${railT.to}站，最快一班（TDX 高鐵時刻表）`,
                  },
                ]
              : []),
          ].toSorted((a, b) => a.value - b.value)
        : ops.toSorted((a, b) => b.wd - a.wd).map((o) => ({ key: o.op, label: opLabelNode(o), value: o.wd, display: en ? `${o.wd}/day` : `${o.wd} 班` }));
  const noFare = ops.filter((o) => o.minFare === null).length;
  const metricNote =
    metric === "fare"
      ? en
        ? `Cheapest full fare per operator${noFare ? `; ${noFare} operator${noFare > 1 ? "s have" : " has"} no fare in the data and ${noFare > 1 ? "are" : "is"} left out` : ""}.`
        : `各家最便宜的全票${noFare ? `；有 ${noFare} 家資料裡沒有票價，沒列進來` : ""}。`
      : metric === "time"
        ? en
          ? `Fastest scheduled travel time per operator${railT ? ", with THSR for the same two cities (stations named under it)" : ""}.`
          : `各家最快一條路線的表定行車時間${railT ? "；另放同一組起訖城市的高鐵最快時間（站名寫在下面）" : ""}。`
        : en
          ? "Weekday departures per operator, all its routes added up."
          : "各家平日一天的發車班數（所有路線加總）。";

  const peakWd = pair ? pair.hourWd.reduce((best, n, h) => (n > pair.hourWd[best] ? h : best), 0) : 0;
  const fareNote = en
    ? "Fares are the filed full and half fares in the data, by seat layout. Student, senior and round-trip tickets are not in the data, so they are not shown: check the operator."
    : "票價是資料裡申報的全票、半票（依座位排列分列）。學生票、敬老票、來回優惠資料裡沒有，所以不寫，請查業者官網。";
  const btnCls = "min-h-11 rounded-sm border px-4 text-sm font-light transition-colors";

  return (
    <QueryLayout query={query} requery={`${label(from)} → ${label(to)}`} requeryLabel={en ? "Change" : "改查詢"}>
      <div aria-live="polite" className="min-h-60">
        {from === to ? (
          <AnswerLead tone="empty">{en ? "Pick two different cities." : "請選兩個不同的城市。"}</AnswerLead>
        ) : !pair || wd === 0 ? (
          <div>
            <AnswerLead tone="empty" sub={en ? "Taipei and New Taipei are one metro area and are not treated as a pair." : "台北與新北同一個生活圈，不當成城市對。"}>
              {en ? `No scheduled highway-coach departures from ${label(from)} to ${label(to)} in this data. The tool does not fill the gap with other services.` : `這份資料裡沒有 ${label(from)} → ${label(to)} 的國道客運表定班次，不拿別的路線湊數。`}
            </AnswerLead>
            <p className="mb-2 text-xs font-light text-(--muted)">{en ? `Try one that has buses from ${label(from)}:` : `${label(from)}出發有班次的城市：`}</p>
            <div className="flex flex-wrap gap-1.5">
              {codes
                .filter((c) => c !== from && data.pairs[`${from}>${c}`]?.routes.some((r) => r.wd > 0))
                .map((c) => (
                  <button key={c} type="button" onClick={() => choose(from, c)} className={`${btnCls} border-(--border) text-(--text) hover:border-(--accent)`}>
                    {label(from)} → {label(c)}
                  </button>
                ))}
            </div>
          </div>
        ) : (
          <>
            <AnswerLead
              sub={
                <>
                  {en ? `Weekday ${wd} departures, Sunday ${su}` : `平日 ${wd} 班、假日 ${su} 班`}・{en ? "first" : "首班"} <span className="font-mono">{hhmm(Math.min(...wdRoutes.map((r) => r.first)))}</span>・{en ? "last" : "末班"}{" "}
                  <span className="font-mono">{hhmm(Math.max(...wdRoutes.map((r) => r.last)))}</span>・{en ? "scheduled, not live" : "表定時間，非即時"}
                </>
              }
            >
              {busAnswer(en, label(from), label(to), routes, railT)}
            </AnswerLead>

            <ChartFigure
              title={en ? "Operators compared" : "各家客運比一比"}
              caption={
                <>
                  {metricNote} {en ? "Tap a bar to see that operator's routes and fares." : "點一列看這家的路線與票價。"}
                </>
              }
            >
              <div className="mb-3">
                <ChoiceGroup
                  id="bus-metric"
                  label={en ? "Compare by" : "比什麼"}
                  options={[
                    { value: "fare" as const, label: en ? "Fare" : "票價" },
                    { value: "time" as const, label: en ? "Time" : "行車時間" },
                    { value: "trips" as const, label: en ? "Departures" : "班次" },
                  ]}
                  value={metric}
                  onChange={setMetric}
                />
              </div>
              {items.length > 0 ? (
                <CompareBars label={en ? "Operators compared" : "各家客運比較"} items={items} selected={sel} onSelect={(k) => select(sel === k ? null : String(k), true)} />
              ) : (
                <p className="text-sm font-light text-(--muted)">{en ? "No operator has a fare for this pair in the data. Check the operators' sites below." : "這組起訖沒有任何一家在資料裡有票價，請查下面的業者官網。"}</p>
              )}
            </ChartFigure>

            {(opSel || railSel) && (
              <section id="bus-detail" aria-labelledby="bus-detail-h" className="mb-8 scroll-mt-24 rounded-sm border border-(--accent) px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 id="bus-detail-h" className="text-base font-normal text-(--text)">
                    {opSel ? (
                      <>
                        <OpName r={opSel} en={en} />
                        <span className="ml-2 text-xs font-light text-(--muted)">
                          {en ? `${opSel.routes.length} route${opSel.routes.length > 1 ? "s" : ""}` : `${opSel.routes.length} 條路線`}
                        </span>
                      </>
                    ) : en ? (
                      "THSR for the same two cities"
                    ) : (
                      "同一組起訖的高鐵"
                    )}
                  </h3>
                  <button type="button" onClick={() => select(null)} className="min-h-11 shrink-0 rounded-sm border border-(--border) px-4 text-sm font-light text-(--muted) hover:border-(--accent) hover:text-(--accent)">
                    {en ? "Close" : "關閉"}
                  </button>
                </div>
                {opSel ? (
                  <>
                    <p className="mt-1 text-xs font-light leading-relaxed text-(--muted)">
                      {en ? `Weekday ${opSel.wd} departures, Sunday ${opSel.su}` : `平日 ${opSel.wd} 班、假日 ${opSel.su} 班`}
                      {opSel.minFare !== null && (en ? `・cheapest full fare NT$${opSel.minFare}` : `・最便宜全票 ${opSel.minFare} 元`)}
                      {`・${en ? "fastest " : "最快 "}${durText(opSel.minMed, en)}`}
                    </p>
                    <ul className="mt-3 grid gap-2 md:grid-cols-2">
                      {opSel.routes.map((r) => (
                        <RouteDetail key={`${r.no}${r.from}${r.to}`} r={r} en={en} />
                      ))}
                    </ul>
                    <p className="mt-3 text-xs font-light text-(--muted)">
                      {opSel.site ? (
                        <a href={opSel.site} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-(--accent) underline underline-offset-4">
                          {en ? "Operator's site" : "業者官網"}
                        </a>
                      ) : en ? (
                        "No operator site we could verify: ask the operator."
                      ) : (
                        "這家沒有查證過的官網網址，請洽業者。"
                      )}
                    </p>
                  </>
                ) : (
                  railT && (
                    <p className="mt-2 text-sm font-light leading-relaxed text-(--text)">
                      {en
                        ? `The fastest scheduled THSR train between ${railT.from} and ${railT.to} stations takes ${durText(railT.min, true)}. This tool has no THSR fares, so only time is compared. Open the THSR tool for seats and the full timetable.`
                        : `${railT.from}站到${railT.to}站，高鐵表定最快一班要 ${durText(railT.min, false)}。這個工具沒有高鐵票價，所以只比時間；要看座位與完整時刻請開高鐵小工具。`}{" "}
                      <a href={en ? "/en/tools/thsr" : "/tools/thsr"} className="inline-flex min-h-11 items-center text-(--accent) underline underline-offset-4">
                        {en ? "THSR tool" : "高鐵小工具"}
                      </a>
                    </p>
                  )
                )}
              </section>
            )}

            <details className="group mb-8 border-y border-(--border)">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm text-(--text) [&::-webkit-details-marker]:hidden">
                <span>
                  {en ? "When do buses leave?" : "幾點最密？"}
                  <span className="ml-2 text-xs font-light text-(--muted)">
                    {en ? `weekday peak ${String(peakWd).padStart(2, "0")}:00` : `平日 ${peakWd} 點最多`}
                    {gap(pair.hourWd, PEAK) ? (en ? `, every ${gap(pair.hourWd, PEAK)} min at peak` : `，尖峰約每 ${gap(pair.hourWd, PEAK)} 分一班`) : ""}
                  </span>
                </span>
                <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">
                  +
                </span>
              </summary>
              <div className="pb-5">
                <DayTimeline key={`${from}${to}`} wd={pair.hourWd} su={pair.hourSu} en={en} name={`${label(from)} → ${label(to)}`} />
                <p className="mt-2 text-xs font-light leading-relaxed text-(--muted)">
                  {en
                    ? `Peak (07–09, 17–19) about every ${gap(pair.hourWd, PEAK) || "–"} min; off-peak (10–16) about every ${gap(pair.hourWd, OFFPEAK) || "–"} min.`
                    : `尖峰（07–09、17–19 點）約每 ${gap(pair.hourWd, PEAK) || "–"} 分一班，離峰（10–16 點）約每 ${gap(pair.hourWd, OFFPEAK) || "–"} 分一班。`}
                </p>
              </div>
            </details>

            <h2 className="mb-1 text-sm font-normal text-(--text)">{en ? `Routes (${routes.length})` : `路線清單（${routes.length} 條）`}</h2>
            <SortBar
              en={en}
              options={[
                { key: "fare", label: en ? "Fare" : "票價" },
                { key: "med", label: en ? "Travel time" : "行車時間" },
                { key: "wd", label: en ? "Departures" : "班次" },
                { key: "first", label: en ? "First bus" : "首班" },
                { key: "last", label: en ? "Last bus" : "末班" },
              ]}
              sortKey={sort.key}
              desc={sort.desc}
              onChange={(key, desc) => setSort({ key, desc: key === sort.key ? desc : DEFAULT_DESC[key] })}
              descLabel={en ? "High to low" : "大到小"}
              ascLabel={en ? "Low to high" : "小到大"}
            />
            <ResultList
              label={en ? "Routes" : "路線"}
              rows={rows}
              rowKey={(r) => `${r.op}${r.no}${r.from}${r.to}`}
              initial={5}
              moreLabel={(n) => (en ? `Show ${n} more routes` : `再顯示 ${n} 條`)}
              columns={[
                { key: "med", header: en ? "Travel time" : "行車時間", primary: true, width: "9rem", cell: (r) => <span className="font-mono text-2xl leading-none lg:text-base">{durText(r.med, en)}</span> },
                {
                  key: "op",
                  header: en ? "Operator · route" : "業者・路線",
                  width: "minmax(0,1.6fr)",
                  break: true,
                  bare: true,
                  cell: (r) => (
                    <button
                      type="button"
                      onClick={() => select(r.op, true)}
                      className="-my-1 inline-flex min-h-11 flex-col items-start justify-center text-left text-sm font-light text-(--text) underline decoration-(--border) underline-offset-4 hover:text-(--accent) hover:decoration-(--accent)"
                    >
                      <span>
                        <OpName r={r} en={en} /> <span className="font-mono text-xs text-(--muted)">{r.no}</span>
                        <span className="sr-only">{en ? ": show this operator's routes" : "：看這家的路線"}</span>
                      </span>
                      <span className="text-xs font-light text-(--muted) no-underline">
                        <Zh en={en}>{r.from}</Zh> → <Zh en={en}>{r.to}</Zh>
                      </span>
                    </button>
                  ),
                },
                {
                  key: "fare",
                  header: en ? "Fare" : "票價",
                  width: "6.5rem",
                  cell: (r) =>
                    r.minFare !== null ? (
                      <span className="font-mono text-sm">{en ? `NT$${r.minFare}` : `${r.minFare} 元起`}</span>
                    ) : (
                      <StatusPill tone="none">{en ? "No fare data" : "沒有票價"}</StatusPill>
                    ),
                },
                { key: "wd", header: en ? "Wkdy / Sun" : "平日／假日", width: "6.5rem", cell: (r) => <span className="font-mono text-sm">{r.wd} / {r.su}</span> },
                { key: "hours", header: en ? "First–last" : "首末班", width: "7rem", cell: (r) => <span className="font-mono text-sm">{hhmm(r.first)}–{hhmm(r.last)}</span> },
              ]}
            />

            <details className="group mt-8 border-y border-(--border)">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm text-(--text) [&::-webkit-details-marker]:hidden">
                <span>
                  {en ? "Full table" : "看完整表格"}
                  <span className="ml-2 text-xs font-light text-(--muted)">{en ? "stops in between, full / half / promo fares" : "途經站、全票、半票、優惠價"}</span>
                </span>
                <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">
                  +
                </span>
              </summary>
              <div role="region" tabIndex={0} aria-label={en ? "Full route table (scrolls sideways)" : "完整路線表（可左右捲動）"} className="overflow-x-auto pb-4 focus-visible:outline-2 focus-visible:outline-(--accent)">
                <table className="w-full min-w-[56rem] border-collapse text-left text-xs font-light">
                  <thead>
                    <tr className="border-b border-(--border) font-mono text-(--muted)">
                      {(en ? ["Operator", "Route", "From → to", "Via", "Wkdy / Sun", "First–last", "Time", "Fare (NT$)"] : ["業者", "路線", "起訖站", "途經", "平日／假日", "首末班", "時間", "票價（元）"]).map((h) => (
                        <th key={h} scope="col" className="px-2 py-2 font-normal">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={`${r.op}${r.no}${r.from}${r.to}`} className="border-b border-(--border) align-top">
                        <td className="px-2 py-2">
                          <OpName r={r} en={en} />
                        </td>
                        <td className="px-2 py-2 font-mono">{r.no}</td>
                        <td className="px-2 py-2">
                          <Zh en={en}>{r.from}</Zh> → <Zh en={en}>{r.to}</Zh>
                        </td>
                        <td className="px-2 py-2 text-(--muted)">{r.via.length ? r.via.map((v, i) => <span key={`${v}${i}`}>{i > 0 && (en ? ", " : "、")}<Zh en={en}>{v}</Zh></span>) : "—"}</td>
                        <td className="px-2 py-2 font-mono">{r.wd} / {r.su}</td>
                        <td className="px-2 py-2 font-mono">{hhmm(r.first)}–{hhmm(r.last)}</td>
                        <td className="px-2 py-2 font-mono">{durText(r.med, en)}</td>
                        <td className="px-2 py-2">
                          <FareLines r={r} en={en} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <p className="mt-6 text-xs font-light leading-[2.4] text-(--muted)">
              {fareNote}{" "}
              {en ? (
                <>
                  Terms: <TermHint term="full fare">The adult one-way fare filed by the operator.</TermHint> <TermHint term="half fare">A half-price ticket for children and other eligible groups; eligibility is set by the operator.</TermHint>{" "}
                  <TermHint term="promo">A lower filed price in the data, such as an e-ticket price. Not every route has one.</TermHint> <TermHint term="route number">The operator&apos;s own route code. Numbers are not shared between operators.</TermHint>{" "}
                  <TermHint term="seat layout">Seats per row. Fewer seats per row means wider seats.</TermHint>
                </>
              ) : (
                <>
                  名詞：<TermHint term="全票">業者申報的成人單程票價。</TermHint> <TermHint term="半票">兒童與其他符合資格者的半價票；資格以業者規定為準。</TermHint>{" "}
                  <TermHint term="優惠價">資料裡另外標示的較低價格，例如電子票證價；不是每條路線都有。</TermHint> <TermHint term="路線編號">業者自己的路線代號，不同業者的號碼不通用。</TermHint>{" "}
                  <TermHint term="座位排列">一排幾個座位；排數少的座位比較寬。</TermHint>
                </>
              )}
            </p>
            <p className="mt-2 text-sm font-light text-(--text)">
              {en ? "Operator sites: " : "業者官網："}
              {withSite.map((o, i) => (
                <span key={o.op}>
                  {i > 0 && (en ? ", " : "、")}
                  <a href={o.site!} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-(--accent) underline underline-offset-4">
                    <OpName r={o} en={en} />
                  </a>
                </span>
              ))}
              {ops.length > withSite.length && <span className="text-(--muted)">{en ? "; other operators: ask them directly" : "；其他業者請洽業者"}</span>}
            </p>
          </>
        )}
      </div>
    </QueryLayout>
  );
}
