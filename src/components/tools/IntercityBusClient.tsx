"use client";

import { useState } from "react";
import { durText, hhmm, type ExplorerData, type RouteRow } from "@/lib/tools/intercity-bus";

// 國道客運：選出發、目的城市 → 總覽卡、一天班次長條圖、路線清單（可排序）。整頁只有這一個互動元件，資料由 server 端整理好傳進來。
const selectCls =
  "min-h-11 w-full rounded-sm border border-(--border) bg-(--bg) px-3 text-base font-light text-(--text) outline-hidden focus-visible:border-(--accent) focus-visible:ring-2 focus-visible:ring-(--accent)/30";
const btn = (active: boolean) =>
  `inline-flex min-h-11 items-center justify-center rounded-sm border px-4 text-sm transition-colors ${active ? "border-(--accent) bg-(--accent-light) text-(--text)" : "border-(--border) bg-(--surface) text-(--muted) hover:border-(--accent)"}`;

type SortKey = "wd" | "med" | "fare" | "first" | "last";
const SORTS: { key: SortKey; zh: string; en: string }[] = [
  { key: "wd", zh: "班次多寡", en: "Departures" },
  { key: "med", zh: "行車時間", en: "Travel time" },
  { key: "fare", zh: "票價", en: "Fare" },
  { key: "first", zh: "首班時間", en: "First bus" },
  { key: "last", zh: "末班時間", en: "Last bus" },
];
const DEFAULT_DESC: Record<SortKey, boolean> = { wd: true, med: false, fare: false, first: false, last: true };

function sortValue(r: RouteRow, k: SortKey): number | null {
  return k === "wd" ? r.wd : k === "med" ? r.med : k === "fare" ? r.minFare : k === "first" ? r.first : r.last;
}

function Zh({ children, en }: { children: string; en: boolean }) {
  return <span lang={en ? "zh-Hant" : undefined}>{children}</span>;
}

const SEAT: Record<string, { zh: string; en: string }> = {
  s4: { zh: "四排座", en: "4-across seats" },
  s3: { zh: "三排座", en: "3-across seats" },
  s2: { zh: "兩排座", en: "2-across seats" },
};

function RouteCard({ r, en }: { r: RouteRow; en: boolean }) {
  return (
    <li className="rounded-sm border border-(--border) bg-(--surface) px-4 py-4">
      <p className="text-[11px] tracking-[0.2em] uppercase text-(--muted) font-mono">
        {en ? "Route" : "路線"} {r.no}
      </p>
      <h3 className="mt-0.5 text-sm font-normal text-(--text)">{r.opZh ? <Zh en={en}>{r.op}</Zh> : r.op}</h3>
      <p className="mt-1 text-sm font-light text-(--text) leading-snug">
        <Zh en={en}>{r.from}</Zh> → <Zh en={en}>{r.to}</Zh>
      </p>
      {r.via.length > 0 && (
        <p className="mt-0.5 text-xs font-light text-(--muted) leading-relaxed">
          {en ? "Via " : "途經 "}
          {r.via.map((v, i) => (
            <span key={`${v}${i}`}>
              {i > 0 && (en ? ", " : "、")}
              <Zh en={en}>{v}</Zh>
            </span>
          ))}
        </p>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm font-light">
        <div>
          <dt className="text-xs text-(--muted)">{en ? "Weekday / Sunday" : "平日／假日班次"}</dt>
          <dd className="font-mono tabular-nums text-(--text)">
            {r.wd} / {r.su}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-(--muted)">{en ? "Travel time" : "行車時間"}</dt>
          <dd className="font-mono tabular-nums text-(--text)">{durText(r.med, en)}</dd>
        </div>
        <div>
          <dt className="text-xs text-(--muted)">{en ? "First–last (weekday)" : "首末班（平日）"}</dt>
          <dd className="font-mono tabular-nums text-(--text)">
            {hhmm(r.first)}–{hhmm(r.last)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-(--muted)">{en ? "Fare (NT$)" : "票價（元）"}</dt>
          <dd className="text-(--text)">
            {r.fare ? (
              <ul className="font-mono tabular-nums text-xs leading-relaxed">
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
            ) : (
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
            )}
          </dd>
        </div>
      </dl>
    </li>
  );
}

/** 一天 24 小時每小時發車班數：長條高度＝班數，平日／假日切換 */
function DayTimeline({ wd, su, en, name }: { wd: number[]; su: number[]; en: boolean; name: string }) {
  const [day, setDay] = useState<"wd" | "su">("wd");
  const hist = day === "wd" ? wd : su;
  const max = Math.max(1, ...wd, ...su);
  const total = hist.reduce((a, b) => a + b, 0);
  const peakH = hist.reduce((best, n, h) => (n > hist[best] ? h : best), 0);
  const hh = String(peakH).padStart(2, "0");
  return (
    <div>
      <div className="flex gap-2">
        <button type="button" aria-pressed={day === "wd"} onClick={() => setDay("wd")} className={btn(day === "wd")}>
          {en ? "Weekday" : "平日"}
        </button>
        <button type="button" aria-pressed={day === "su"} onClick={() => setDay("su")} className={btn(day === "su")}>
          {en ? "Sunday" : "假日（週日）"}
        </button>
      </div>
      <figure className="mt-3">
        <div
          role="img"
          aria-label={en ? `${name}: departures per hour, ${total} in total, busiest hour ${hh}:00 with ${hist[peakH]}` : `${name}：每小時發車班數，共 ${total} 班，最密是 ${peakH} 點的 ${hist[peakH]} 班`}
          className="relative flex h-32 items-end gap-0.5 border-b border-(--border) pt-5"
        >
          <span className="absolute left-0 top-0 text-[10px] font-mono text-(--muted)">{max}</span>
          {hist.map((n, h) => (
            <div key={h} className="flex h-full min-w-0 flex-1 items-end">
              <div
                className={`w-full rounded-t-[1px] ${n === hist[peakH] && n > 0 ? "bg-(--accent)" : "bg-(--accent)/55"}`}
                style={{ height: `${(n / max) * 100}%`, minHeight: n > 0 ? 2 : 0 }}
              />
            </div>
          ))}
        </div>
        <div aria-hidden className="mt-1 grid grid-cols-4 text-[10px] font-mono text-(--muted)">
          {[0, 6, 12, 18].map((h) => (
            <span key={h}>{String(h).padStart(2, "0")}:00</span>
          ))}
        </div>
        <figcaption className="mt-2 text-sm font-light text-(--text)">
          {en ? `Busiest hour: ${hh}:00 with ${hist[peakH]} departures. ${total} in total.` : `最密的一小時：${peakH} 點，${hist[peakH]} 班；全天共 ${total} 班。`}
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

export default function BusExplorer({ data, en }: { data: ExplorerData; en: boolean }) {
  const [from, setFrom] = useState("TPE");
  const [to, setTo] = useState("TXG");
  const [sort, setSort] = useState<SortKey>("wd");
  const [desc, setDesc] = useState(true);
  const [all, setAll] = useState(false);
  const label = (c: string) => data.cities.find((x) => x.code === c)?.label ?? c;
  const pair = from !== to ? data.pairs[`${from}>${to}`] : undefined;
  const choose = (f: string, t: string) => {
    setFrom(f);
    setTo(t);
    setAll(false);
  };
  const pickSort = (k: SortKey) => {
    setSort(k);
    setDesc(DEFAULT_DESC[k]);
  };
  const rows = pair
    ? pair.routes.toSorted((a, b) => {
        const x = sortValue(a, sort);
        const y = sortValue(b, sort);
        if (x === null && y === null) return 0;
        if (x === null) return 1; // 沒有票價的永遠排後面
        if (y === null) return -1;
        return desc ? y - x : x - y;
      })
    : [];
  const shown = all ? rows : rows.slice(0, 8);
  const wd = pair ? pair.hourWd.reduce((a, b) => a + b, 0) : 0;
  const su = pair ? pair.hourSu.reduce((a, b) => a + b, 0) : 0;
  const wdRoutes = pair ? pair.routes.filter((r) => r.wd > 0) : [];
  const ops = [...new Map(rows.map((r) => [r.op, r])).values()];
  const withSite = ops.filter((o) => o.site);
  const dirLabel = (d: boolean) => (en ? (d ? "High to low" : "Low to high") : d ? "大 → 小" : "小 → 大");

  return (
    <div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <label className="block">
          <span className="mb-1 block text-[11px] tracking-[0.2em] uppercase text-(--muted) font-mono">{en ? "From" : "出發 · From"}</span>
          <select value={from} onChange={(e) => choose(e.target.value, to)} className={selectCls}>
            {data.cities.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => choose(to, from)}
          aria-label={en ? "Swap origin and destination" : "對調出發與目的"}
          className="inline-flex size-11 items-center justify-center rounded-sm border border-(--border) bg-(--surface) text-(--muted) hover:border-(--accent) hover:text-(--accent) transition-colors"
        >
          <span aria-hidden>⇄</span>
        </button>
        <label className="block">
          <span className="mb-1 block text-[11px] tracking-[0.2em] uppercase text-(--muted) font-mono">{en ? "To" : "目的 · To"}</span>
          <select value={to} onChange={(e) => choose(from, e.target.value)} className={selectCls}>
            {data.cities.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div aria-live="polite" className="mt-4 rounded-sm border border-(--border) bg-(--surface) px-4 py-4">
        {from === to ? (
          <p className="text-sm font-light text-(--muted)">{en ? "Pick two different cities." : "請選兩個不同的城市。"}</p>
        ) : pair && wd > 0 ? (
          <>
            <p className="text-sm font-light text-(--muted)">
              {label(from)} → {label(to)}
            </p>
            <p className="mt-1 text-3xl font-light text-(--text) font-mono tabular-nums">
              {durText(Math.min(...wdRoutes.map((r) => r.med)), en)}
              <span className="text-lg text-(--muted)"> – {durText(Math.max(...wdRoutes.map((r) => r.med)), en)}</span>
            </p>
            <p className="text-xs font-light text-(--muted)">{en ? "scheduled travel time across routes" : "各路線的表定行車時間"}</p>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-sm bg-(--bg) px-2 py-2">
                <dt className="text-[11px] text-(--muted)">{en ? "Weekday" : "平日"}</dt>
                <dd className="text-lg font-light text-(--text) font-mono tabular-nums">
                  {wd}
                  <span className="text-xs text-(--muted)">{en ? "/day" : " 班"}</span>
                </dd>
              </div>
              <div className="rounded-sm bg-(--bg) px-2 py-2">
                <dt className="text-[11px] text-(--muted)">{en ? "Sunday" : "假日"}</dt>
                <dd className="text-lg font-light text-(--text) font-mono tabular-nums">
                  {su}
                  <span className="text-xs text-(--muted)">{en ? "/day" : " 班"}</span>
                </dd>
              </div>
              <div className="rounded-sm bg-(--bg) px-2 py-2">
                <dt className="text-[11px] text-(--muted)">{en ? "Routes" : "路線"}</dt>
                <dd className="text-lg font-light text-(--text) font-mono tabular-nums">{pair.routes.length}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm font-light text-(--text) leading-relaxed">
              {en
                ? `First ${hhmm(Math.min(...wdRoutes.map((r) => r.first)))}, last ${hhmm(Math.max(...wdRoutes.map((r) => r.last)))} on weekdays. Peak (07–09, 17–19) about every ${gap(pair.hourWd, PEAK) || "–"} min; off-peak (10–16) about every ${gap(pair.hourWd, OFFPEAK) || "–"} min.`
                : `平日首班 ${hhmm(Math.min(...wdRoutes.map((r) => r.first)))}、末班 ${hhmm(Math.max(...wdRoutes.map((r) => r.last)))}。尖峰（07–09、17–19 點）約每 ${gap(pair.hourWd, PEAK) || "–"} 分一班，離峰（10–16 點）約每 ${gap(pair.hourWd, OFFPEAK) || "–"} 分一班。`}
            </p>
          </>
        ) : (
          <p className="text-sm font-light text-(--text) leading-relaxed text-pretty">
            {en
              ? `No scheduled highway-coach departures from ${label(from)} to ${label(to)} in this data. The tool does not fill the gap with other services.`
              : `這份資料裡沒有 ${label(from)} → ${label(to)} 的國道客運表定班次，不拿別的路線湊數。`}
          </p>
        )}
      </div>

      {pair && wd > 0 && (
        <>
          <section className="mt-10">
            <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{en ? "When do buses leave?" : "幾點最密？"}</h2>
            <DayTimeline key={`${from}${to}`} wd={pair.hourWd} su={pair.hourSu} en={en} name={`${label(from)} → ${label(to)}`} />
          </section>

          <section className="mt-10">
            <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
              {en ? `Routes (${pair.routes.length})` : `包含的路線（${pair.routes.length} 條）`}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 whitespace-nowrap text-sm font-light text-(--muted)">
                {en ? "Sort by" : "排序"}
                <select value={sort} onChange={(e) => pickSort(e.target.value as SortKey)} className={`${selectCls} w-auto`}>
                  {SORTS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {en ? s.en : s.zh}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={() => setDesc((d) => !d)} className={btn(false)}>
                {en ? "Order: " : "順序："}
                {dirLabel(desc)}
                <span aria-hidden className="ml-2">
                  {desc ? "↓" : "↑"}
                </span>
              </button>
            </div>
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {shown.map((r) => (
                <RouteCard key={`${r.op}${r.no}${r.from}${r.to}`} r={r} en={en} />
              ))}
            </ul>
            {rows.length > 8 && (
              <button type="button" onClick={() => setAll((a) => !a)} className={`${btn(false)} mt-3`}>
                {all ? (en ? "Show fewer" : "收合") : en ? `Show all ${rows.length} routes` : `顯示全部 ${rows.length} 條`}
              </button>
            )}
            <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">
              {en
                ? "Fares are the filed full and half fares in the data, by seat layout. Student, senior and round-trip tickets are not in the data, so they are not shown: check the operator."
                : "票價是資料裡申報的全票、半票（依座位排列分列）。學生票、敬老票、來回優惠資料裡沒有，所以不寫，請查業者官網。"}
            </p>
            <p className="mt-2 text-sm font-light text-(--text)">
              {en ? "Operator sites: " : "業者官網："}
              {withSite.map((o, i) => (
                <span key={o.op}>
                  {i > 0 && (en ? ", " : "、")}
                  <a href={o.site!} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-(--accent) underline underline-offset-4">
                    {o.op}
                  </a>
                </span>
              ))}
              {ops.length > withSite.length && <span className="text-(--muted)">{en ? "; other operators: ask them directly" : "；其他業者請洽業者"}</span>}
            </p>
          </section>
        </>
      )}
    </div>
  );
}
