"use client";

import { useEffect, useState, type MouseEvent } from "react";
import SortControl, { type SortOption } from "@/shared/ui/SortControl";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import { nf } from "@/shared/format";
import { compareBy, useSortState } from "@/shared/client/use-sort";
import { loadAccidents } from "@/features/kaohsiung-accidents/lib/loader";
import { AGE_EN, CAUSE_EN, KIND_EN, TOWN_EN, hasHan, splitSpot } from "@/features/kaohsiung-accidents/lib/labels-en";
import type { Locale } from "@/shared/i18n/config";
import { argMax, cellValue, hotspotKey, hourSeries, mergeBy, periodIdx, periodTotals, rank, sevTotal, sumAt, type AccidentData, type Period, type Sev, type Totals } from "@/features/kaohsiung-accidents/lib/model";
import { HourBars } from "./AccidentCharts";
import { breakLabels, CELL_UNITS, classBreaks, classOf, heatBins, MERGE, pathBBox, rampFill, spotKind } from "./AccidentHeat";

// 高雄交通事故探索器（2026-11-30）：年份、嚴重度、範圍三個篩選，一起帶動熱點地圖、熱點排行、時段、肇因、車種、年齡。
// 資料（約 540 KB）進頁面後才抓；頁面外殼與全年統計是伺服器畫好的（AccidentsView），這裡只放要互動的部分。
// 2026-12-03 全站 UI/UX 健檢包 F：
// - 最上面一句結論（事故最多的路口、最常發生在幾點）＋四個數字的白話解讀。預設狀態（全部年份、傷亡事故）的數字由伺服器算好當 initial 傳進來，
//   資料還沒到就已經在 HTML 裡：原本 LCP 要等 540 KB 的 JSON 抓完、四個大數字畫出來（實驗室 2.06 秒，全站最慢）。
// - 地圖：上萬個圓點疊成一片看不出熱點 → 「熱度格」（約 600 公尺一格、5 級）或「行政區」加總；點行政區看那一區的數字。
// - 篩選與選到的行政區寫進網址（?y=2025&sev=a1&map=district&d=苓雅區&area=all）。
// - 小字一律 ≥ 12px（原本 99 處 11px）。

/** 伺服器算好的預設狀態（全部年份、傷亡事故），資料到之前先畫這個 */
export interface AccidentInitial {
  years: number[];
  totals: Totals;
  top: { name: string; n: number } | null;
  peak: { h: number; n: number; pct: number };
  /** 底圖（行政區界與名稱，約 40 KB）與「市區」範圍：資料到之前就先畫出地圖外框，地圖區塊不會從空白跳出來 */
  geo: AccidentData["geo"];
  core: [number, number, number, number];
}

const chip =
  "inline-flex items-center min-h-11 pill-4/11 text-sm font-light rounded-full border border-(--border) text-(--text) cursor-pointer whitespace-nowrap transition-colors hover:border-(--accent) aria-pressed:bg-(--accent) aria-pressed:border-(--accent) aria-pressed:text-(--bg) disabled:cursor-default disabled:opacity-60";
type SpotSort = "n" | "inj" | "a1";
const SPOT_SORT_KEYS: readonly SpotSort[] = ["n", "inj", "a1"];
const spotSortOptions = (en: boolean): SortOption<SpotSort>[] => [
  { key: "n", label: en ? "Crash count" : "事故件數", asc: en ? "Fewest first" : "少 → 多", desc: en ? "Most first" : "多 → 少" },
  { key: "inj", label: en ? "People injured" : "受傷人數", asc: en ? "Fewest first" : "少 → 多", desc: en ? "Most first" : "多 → 少" },
  { key: "a1", label: en ? "Fatal crashes" : "死亡事故", asc: en ? "Fewest first" : "少 → 多", desc: en ? "Most first" : "多 → 少" },
];
const h3 = "mt-10 mb-3 text-xs text-(--muted) font-mono tracking-[0.2em] uppercase";
const small = "text-xs text-(--muted) font-light leading-relaxed";
type MapMode = "heat" | "district";

/** 排行條：標籤欄夠寬、可以換行（共用的 ShareList 標籤欄只有 7rem 會截斷，「未保持行車安全距離／間隔」兩個會變成同一個樣子） */
function RankList({ rows, total, en = false }: { rows: [string, number][]; total: number; en?: boolean }) {
  return (
    <ul className="border-y border-(--border) divide-y divide-(--border)">
      {rows.map(([label, n]) => {
        const pct = total > 0 ? (n / total) * 100 : 0;
        return (
          <li key={label} className="grid grid-cols-[minmax(0,11rem)_1fr_5.5rem] items-center gap-3 py-2">
            <span className="text-[15px] sm:text-sm font-light text-(--text) leading-snug" lang={en && hasHan(label) ? "zh-Hant" : undefined}>
              {label}
            </span>
            <span className="h-1.5 bg-(--surface) rounded-full overflow-hidden">
              <span className="block h-full bg-(--accent) rounded-full" style={{ width: `${Math.min(100, pct)}%` }} />
            </span>
            <span className="text-xs text-(--muted) font-mono text-right">
              {nf.format(n)} <span>{pct.toFixed(0)}%</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** 一句結論＋四個數字的解讀（伺服器的 initial 與資料到之後的篩選結果共用） */
function Headline({ part, en, periodLabel, sev, totals, days, top, peak }: { part: "sentence" | "stats"; en: boolean; periodLabel: string; sev: Sev; totals: Totals; days: number; top: { name: string; n: number } | null; peak: { h: number; n: number; pct: number } }) {
  const what = en ? (sev === "a1" ? "fatal crashes" : "crashes with deaths or injuries") : sev === "a1" ? "死亡事故" : "傷亡事故";
  const denom = sevTotal(totals, sev);
  const perDay = denom / days;
  const topName = top ? (en ? <span lang="zh-Hant">{top.name.replace(/\s*\/\s*/, " / ")}</span> : top.name) : null;
  // 結論句與四個數字分開兩塊：桌機一前一後照舊；手機（< 640px）都排到地圖之後（AccidentExplorer 根節點的 order，2026-12-10）
  if (part === "sentence")
    return (
      <div className="max-sm:order-4 max-sm:mt-6">
        <p className="font-serif text-lg sm:text-xl leading-relaxed text-(--text) text-pretty">
          {en ? (
            <>
              {periodLabel}: the {top ? spotKind(top.name, true) : "place"} with the most {what} is {topName ?? "—"}
              {top ? ` (${nf.format(top.n)})` : ""}, and they happen most often between {peak.h}:00 and {peak.h + 1}:00 ({peak.pct.toFixed(1)}% of the day&rsquo;s total).
            </>
          ) : (
            <>
              {periodLabel} 年{what}最多的{top ? spotKind(top.name, false) : "地點"}是<b className="font-medium">{topName ?? "—"}</b>一帶{top ? `（${nf.format(top.n)} 起）` : ""}，一天裡最常發生在 <b className="font-medium">{peak.h} 點到 {peak.h + 1} 點</b>（占全天 {peak.pct.toFixed(1)}%）。
            </>
          )}
        </p>
      </div>
    );
  return (
    <div className="mt-4 mb-8 max-sm:order-5">
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-4 border-y border-(--border) py-4">
        <div>
          <dt className="text-xs text-(--muted)">{en ? "Crashes (A1 + A2)" : "傷亡事故（A1＋A2）"}</dt>
          <dd className="font-mono text-xl text-(--text)">{nf.format(totals.accidents)}</dd>
          <dd className={small}>{en ? `about ${nf.format(Math.round(totals.accidents / days))} a day` : `平均每天約 ${nf.format(Math.round(totals.accidents / days))} 起`}</dd>
        </div>
        <div>
          <dt className="text-xs text-(--muted)">{en ? "Fatal (A1)" : "死亡事故（A1）"}</dt>
          <dd className="font-mono text-xl text-(--text)">{nf.format(totals.a1)}</dd>
          <dd className={small}>{en ? `${totals.accidents ? ((totals.a1 / totals.accidents) * 100).toFixed(2) : 0}% of all crashes` : `每 ${totals.a1 ? nf.format(Math.round(totals.accidents / totals.a1)) : "—"} 起有 1 起`}</dd>
        </div>
        <div>
          <dt className="text-xs text-(--muted)">{en ? "Deaths (within 24 h)" : "死亡人數（24 小時內）"}</dt>
          <dd className="font-mono text-xl text-(--text)">{nf.format(totals.dead)}</dd>
          <dd className={small}>{en ? `about ${(totals.dead / (days / 7)).toFixed(1)} a week` : `平均每週約 ${(totals.dead / (days / 7)).toFixed(1)} 人`}</dd>
        </div>
        <div>
          <dt className="text-xs text-(--muted)">{en ? "Injured" : "受傷人數"}</dt>
          <dd className="font-mono text-xl text-(--text)">{nf.format(totals.injured)}</dd>
          <dd className={small}>{en ? `about ${nf.format(Math.round(totals.injured / days))} a day` : `平均每天約 ${nf.format(Math.round(totals.injured / days))} 人`}</dd>
        </div>
      </dl>
      {sev === "a1" && perDay > 0 && (
        <p className={`${small} mt-2`}>{en ? `Fatal crashes: about one every ${(1 / perDay).toFixed(1)} days.` : `死亡事故平均約每 ${(1 / perDay).toFixed(1)} 天 1 起。`}</p>
      )}
    </div>
  );
}

const PX = 560; // 地圖在桌機大約這麼寬（CSS px）；字級用 px 設計、換成地圖座標單位

/** 篩選與選取帶在網址上 */
function readUrl(years: number[]) {
  const p = new URLSearchParams(location.search);
  const yi = years.indexOf(Number(p.get("y")));
  return {
    year: yi >= 0 ? yi : null,
    sev: (p.get("sev") === "a1" ? "a1" : "all") as Sev,
    mode: (p.get("map") === "district" ? "district" : "heat") as MapMode,
    dist: p.get("d"),
    core: p.get("area") !== "all",
  };
}

export default function AccidentExplorer({ locale = "zh-Hant", initial }: { locale?: Locale; initial: AccidentInitial }) {
  const en = locale === "en";
  const tr = (map: Record<string, string>, s: string) => (en ? (map[s] ?? s) : s);
  const [d, setD] = useState<AccidentData | null>(null);
  const [failed, setFailed] = useState(false);
  const [year, setYear] = useState<Period>(null);
  const [sev, setSev] = useState<Sev>("all");
  const [core, setCore] = useState(true);
  const [mode, setMode] = useState<MapMode>("heat");
  const [dist, setDist] = useState<string | null>(null);
  const [allDist, setAllDist] = useState(false);
  const [sel, setSel] = useState<number | null>(null);
  const [urlRead, setUrlRead] = useState(false);
  /** 手機（< 640px）篩選抽屜是否展開；桌機一律展開（toggle 按鈕只在手機出現） */
  const [fOpen, setFOpen] = useState(false);
  /** 地圖實際的寬（CSS px）：字級、外框粗細用 px 設計，要換成地圖座標單位（手機上地圖只有桌機的六成寬） */
  const [pxW, setPxW] = useState(PX);
  const measure = (el: SVGSVGElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e.contentRect.width > 0) setPxW(e.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  };
  // 熱點排序（2026-12-02，使用者要求所有排名清單都能切換方向）：預設事故件數多 → 少；名次數字永遠是件數排名，selected 用原始索引
  const [spotSort, setSpotSort] = useSortState<SpotSort>("sort", SPOT_SORT_KEYS, { key: "n", dir: "desc" });

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const data = await loadAccidents();
        if (!live) return;
        const u = readUrl(data.years);
        setYear(u.year);
        setSev(u.sev);
        setMode(u.mode);
        setCore(u.core);
        if (u.dist && data.geo.towns.some((t) => t.n === u.dist)) setDist(u.dist);
        setD(data);
        setUrlRead(true);
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!urlRead || !d) return;
    const p = new URLSearchParams(location.search);
    for (const k of ["y", "sev", "map", "d", "area"]) p.delete(k);
    if (year !== null) p.set("y", String(d.years[year]));
    if (sev === "a1") p.set("sev", "a1");
    if (mode === "district") p.set("map", "district");
    if (mode === "district" && dist) p.set("d", dist);
    if (!core) p.set("area", "all");
    const qs = p.toString();
    history.replaceState(history.state, "", `${location.pathname}${qs ? `?${qs}` : ""}${location.hash}`);
  }, [urlRead, d, year, sev, mode, dist, core]);

  // 每個格子屬於哪一區：用瀏覽器的 Path2D＋isPointInPath 判斷（先用外框過濾），資料載入後算一次
  const cellTown = (() => {
    if (!d) return null;
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) return null;
    const vb = d.geo.vb;
    const towns = d.geo.towns.map((t) => ({ p: new Path2D(t.d), b: pathBBox(t.d) }));
    const half = CELL_UNITS / 2000;
    return d.cells.map((c) => {
      const x = vb[0] + c[0] / 1000 + half;
      const y = vb[1] + c[1] / 1000 + half;
      for (let i = 0; i < towns.length; i++) {
        const { p, b } = towns[i];
        if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
        if (ctx.isPointInPath(p, x, y, "evenodd")) return i;
      }
      return -1;
    });
  })();

  const days = (year === null ? initial.years.length : 1) * 365;
  const yearChips = (
    <div id="acc-year-filters" className={`grid gap-3 mb-6 max-sm:order-1 ${fOpen ? "" : "max-sm:hidden"}`} aria-label={en ? "Filters" : "篩選"}>
      {/* 320px（2026-11-30，e2e/overflow-320.spec.ts 抓到，整頁多 26px）：「嚴重度」兩顆按鈕不換行會把篩選格線撐寬，所以按鈕群組要 flex-wrap。
          年份列是 overflow-x-auto 的捲動容器，flex 子項的自動最小寬度本來就是 0。文章 overflow-320-every-page */}
      <div className="flex items-center gap-3 min-w-0">
        <span className={`shrink-0 ${en ? "w-16" : "w-12"} text-xs text-(--muted) font-mono tracking-wide`}>{en ? "Year" : "年份"}</span>
        <div role="group" aria-label={en ? "Year" : "年份"} className="filter-scroll flex gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none]">
          <button type="button" className={chip} aria-pressed={year === null} disabled={!d} onClick={() => (setYear(null), setSel(null))}>
            {en ? "All" : "全部"}
          </button>
          {initial.years.map((y, i) => (
            <button key={y} type="button" className={chip} aria-pressed={year === i} disabled={!d} onClick={() => (setYear(i), setSel(null))}>
              {y}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        <span className={`shrink-0 ${en ? "w-16" : "w-12"} text-xs text-(--muted) font-mono tracking-wide`}>{en ? "Severity" : "嚴重度"}</span>
        <div role="group" aria-label={en ? "Severity" : "嚴重度"} className="flex flex-wrap gap-1.5">
          <button type="button" className={chip} aria-pressed={sev === "all"} disabled={!d} onClick={() => (setSev("all"), setSel(null))}>
            {en ? "Fatal + injury (A1 + A2)" : "傷亡事故（A1＋A2）"}
          </button>
          <button type="button" className={chip} aria-pressed={sev === "a1"} disabled={!d} onClick={() => (setSev("a1"), setSel(null))}>
            {en ? "Fatal only (A1)" : "只看死亡事故（A1）"}
          </button>
        </div>
      </div>
    </div>
  );

  /** 手機的篩選列：一行摘要＋「篩選」鈕，點開才看到年份、嚴重度、地圖呈現與範圍（地圖要在第一屏；改前 320×568 地圖頂端在 975px）。桌機不顯示 */
  const filterBar = (summary: string) => (
    <button type="button" aria-expanded={fOpen} aria-controls="acc-year-filters" onClick={() => setFOpen((o) => !o)} className="group sm:hidden max-sm:order-0 mb-3 w-full flex items-center justify-between gap-3 min-h-14 pl-4 pr-1.5 text-left border border-(--border) rounded-[10px] bg-(--bg) cursor-pointer">
      <span className="min-w-0 line-clamp-2 text-sm text-(--text)">{summary}</span>
      <span className="shrink-0 inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full border border-(--accent) text-sm text-(--accent) group-aria-expanded:bg-(--accent) group-aria-expanded:text-(--bg)">
        {en ? "Filters" : "篩選"}
        <span aria-hidden="true" className="text-[10px] transition-transform group-aria-expanded:rotate-180">▼</span>
      </span>
    </button>
  );
  if (failed)
    return (
      <p role="alert" className="text-sm text-(--warn)">
        {en ? "Failed to load the data. Please refresh and try again." : "資料載入失敗，請重新整理再試一次。"}
      </p>
    );
  const allLabel = `${initial.years[0]}–${initial.years.at(-1)}`;
  const tName = (n: string) => (en ? (TOWN_EN[n] ?? n.replace(/區$/, "")) : n.replace(/區$/, ""));
  if (!d) {
    const v0 = initial.core;
    const u0 = v0[2] / PX;
    return (
      <div data-acc="" className="max-sm:flex max-sm:flex-col">
        {filterBar(`${allLabel}${en ? "" : " 年"} · ${en ? "Fatal + injury" : "傷亡事故"} · ${en ? "Heat grid" : "熱度格"} · ${en ? "Urban" : "市區"}`)}
        {yearChips}
        <Headline part="sentence" en={en} periodLabel={allLabel} sev="all" totals={initial.totals} days={days} top={initial.top} peak={initial.peak} />
        <Headline part="stats" en={en} periodLabel={allLabel} sev="all" totals={initial.totals} days={days} top={initial.top} peak={initial.peak} />
        <div className="h-11 mb-4 max-sm:hidden" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] items-start max-sm:contents">
          <figure className="min-w-0 max-sm:order-3">
            <svg viewBox={v0.join(" ")} className="w-full max-w-xl h-auto rounded-sm bg-(--surface)" role="img" aria-label={en ? "Kaohsiung district map (crash data loading)" : "高雄行政區底圖（事故資料載入中）"} aria-busy="true">
              {initial.geo.towns.map((t) => (
                <path key={t.n} d={t.d} fill="var(--bg)" stroke="var(--border)" strokeWidth={0.8} vectorEffect="non-scaling-stroke" fillRule="evenodd" />
              ))}
              {initial.geo.towns.map((t) => (
                <text key={`l${t.n}`} x={t.a[0]} y={t.a[1]} fontSize={12 * u0} textAnchor="middle" style={{ fill: "var(--text)", paintOrder: "stroke", stroke: "var(--bg)", strokeWidth: 3 * u0, strokeOpacity: 0.85 }}>
                  {tName(t.n)}
                </text>
              ))}
            </svg>
          </figure>
          <div className="max-sm:order-6 max-sm:mt-6">
            <LoadingBlock label={en ? "Loading crash data…" : "載入事故資料…"} />
          </div>
        </div>
        {/* 佔位高度＝資料到之後「地圖以下」的高度（2026-12-03 量的），資料到了才不會把下面的說明往下推 */}
        <div className="min-h-[2400px] sm:min-h-[1700px] max-sm:order-7" />
      </div>
    );
  }

  const ny = d.years.length;
  const idx = periodIdx(ny, year);
  const totals = periodTotals(d, idx);
  const denom = sevTotal(totals, sev);
  const spots = d.hotspots[hotspotKey(d, year, sev)] ?? [];
  const periodLabel = year === null ? allLabel : String(d.years[year]);
  const sevLabel = en ? (sev === "a1" ? "fatal crashes (A1)" : "fatal and injury crashes (A1 + A2)") : sev === "a1" ? "死亡事故（A1）" : "傷亡事故（A1＋A2）";
  const what = en ? (sev === "a1" ? "fatal crashes" : "crashes") : sev === "a1" ? "死亡事故" : "傷亡事故";

  const hours = hourSeries(d, idx, sev);
  const hPeak = argMax(hours);
  const peak = { h: hPeak, n: hours[hPeak], pct: denom ? (hours[hPeak] / denom) * 100 : 0 };

  const vbAll = d.geo.vb;
  const view = core ? initial.core : vbAll;
  const unit = view[2] / pxW; // 1 CSS px ＝ 多少地圖座標單位
  const inView = (x: number, y: number, pad = 0) => x >= view[0] - pad && x <= view[0] + view[2] + pad && y >= view[1] - pad && y <= view[1] + view[3] + pad;

  // 熱度格
  const binSize = (CELL_UNITS * MERGE) / 1000;
  const bins = mode === "heat" ? heatBins(d.cells, ny, idx, sev).filter((b) => inView(vbAll[0] + b.bx * binSize, vbAll[1] + b.by * binSize, binSize)) : [];
  const heatBr = classBreaks(bins.map((b) => b.v));
  // 行政區
  const townN = d.geo.towns.map(() => ({ n: 0, a1: 0 }));
  if (cellTown)
    d.cells.forEach((c, i) => {
      const t = cellTown[i];
      if (t < 0) return;
      townN[t].n += cellValue(c, ny, idx, sev);
      townN[t].a1 += cellValue(c, ny, idx, "a1");
    });
  const mappedTotal = townN.reduce((s, x) => s + x.n, 0);
  const townRank = d.geo.towns.map((t, i) => ({ name: t.n, i, ...townN[i] })).toSorted((a, b) => b.n - a.n);
  const labelSet = new Set(townRank.slice(0, 10).map((x) => x.name));
  const distBr = classBreaks(townN.map((x) => x.n).filter((n) => n > 0));
  const br = mode === "heat" ? heatBr : distBr;
  const legend = breakLabels(br);
  const pickedDist = mode === "district" && dist ? townRank.find((x) => x.name === dist) : undefined;
  const picked = sel !== null ? spots[sel] : undefined;
  // 手機（粗指標）點熱度格：格子只有約 5～6 px 點不到，改選離點擊位置最近的熱點（24 CSS px 內）；桌機不變
  const tapHeat = (e: MouseEvent<SVGSVGElement>) => {
    if (mode !== "heat" || !matchMedia("(pointer: coarse)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = r.width / view[2];
    let best = -1;
    let bd = 24;
    spots.forEach((s, i) => {
      const dx = (vbAll[0] + s.xy[0] / 1000 - view[0]) * px - (e.clientX - r.left);
      const dy = (vbAll[1] + s.xy[1] / 1000 - view[1]) * px - (e.clientY - r.top);
      const dist = Math.hypot(dx, dy);
      if (dist < bd) {
        bd = dist;
        best = i;
      }
    });
    if (best >= 0) setSel(best);
  };

  const causeRows = rank(mergeBy(d.causes, sev), idx, denom, 10);
  const kindRows = rank(mergeBy(d.involve, sev), idx, denom, 7).filter((r) => r.label !== "未填");
  const first = rank(mergeBy(d.firstKind, sev), idx, denom, 6).filter((r) => r.label !== "未填");
  const ageSrc = sev === "a1" ? [d.ages.A1] : [d.ages.A1, d.ages.A2];
  const ageRows: [string, number][] = d.ages.A1.labels.map((l, i) => [l, ageSrc.reduce((s, a) => s + sumAt(a.counts[i], idx), 0)]);
  const ageTotal = ageRows.reduce((s, r) => s + r[1], 0);
  const usable = year === null ? null : d.geoUsable[String(d.years[year])];
  const distRows = allDist ? townRank : townRank.slice(0, 10);

  return (
    <div data-acc="" className="max-sm:flex max-sm:flex-col">
      {filterBar(`${periodLabel}${en ? "" : " 年"} · ${sev === "a1" ? (en ? "Fatal only" : "死亡事故") : en ? "Fatal + injury" : "傷亡事故"} · ${mode === "heat" ? (en ? "Heat grid" : "熱度格") : en ? "By district" : "依行政區"} · ${core ? (en ? "Urban" : "市區") : en ? "Whole city" : "全市"}`)}
      {yearChips}
      <Headline part="sentence" en={en} periodLabel={periodLabel} sev={sev} totals={totals} days={days} top={spots[0] ? { name: spots[0].name, n: spots[0].n } : null} peak={peak} />
      <Headline part="stats" en={en} periodLabel={periodLabel} sev={sev} totals={totals} days={days} top={spots[0] ? { name: spots[0].name, n: spots[0].n } : null} peak={peak} />

      <div id="acc-map-opts" className={`flex flex-wrap items-center gap-x-6 gap-y-3 mb-4 max-sm:order-2 ${fOpen ? "" : "max-sm:hidden"}`}>
        <div className="flex items-center gap-3">
          <span className={`shrink-0 ${en ? "w-16" : "w-12"} text-xs text-(--muted) font-mono tracking-wide`}>{en ? "Map" : "地圖"}</span>
          <div role="group" aria-label={en ? "Map style" : "地圖呈現"} className="flex gap-1.5">
            <button type="button" className={chip} aria-pressed={mode === "heat"} onClick={() => setMode("heat")}>
              {en ? "Heat grid" : "熱度格"}
            </button>
            <button type="button" className={chip} aria-pressed={mode === "district"} onClick={() => setMode("district")}>
              {en ? "By district" : "依行政區"}
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <span className={`shrink-0 ${en ? "w-16" : "w-12"} text-xs text-(--muted) font-mono tracking-wide`}>{en ? "Area" : "範圍"}</span>
          <div role="group" aria-label={en ? "Map area" : "地圖範圍"} className="flex gap-1.5">
            <button type="button" className={chip} aria-pressed={core} onClick={() => setCore(true)}>
              {en ? "Urban" : "市區"}
            </button>
            <button type="button" className={chip} aria-pressed={!core} onClick={() => setCore(false)}>
              {en ? "Whole city" : "全市（含山區）"}
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] items-start max-sm:contents">
        <figure className="min-w-0 max-sm:order-3">
          <svg
            ref={measure}
            onClick={tapHeat}
            viewBox={view.join(" ")}
            className="w-full max-w-xl h-auto rounded-sm bg-(--surface) touch-manipulation"
            role="img"
            aria-label={
              en
                ? `${mode === "heat" ? "Heat grid" : "District map"} of ${sevLabel} in ${core ? "urban" : "all of"} Kaohsiung, ${periodLabel}: ${nf.format(denom)} crashes; the rankings are in the lists beside and below it`
                : `高雄${core ? "市區" : "全市"}${periodLabel}年${sevLabel}${mode === "heat" ? "熱度格" : "依行政區"}熱點地圖，共 ${nf.format(denom)} 起；排行在旁邊與下面的清單`
            }
          >
            {d.geo.towns.map((t, i) => {
              const v = townN[i].n;
              const fill = mode === "district" ? (v > 0 ? rampFill(classOf(v, distBr), distBr.length) : "var(--bg)") : "var(--bg)";
              return (
                <path
                  key={t.n}
                  d={t.d}
                  style={{ fill, cursor: mode === "district" ? "pointer" : undefined }}
                  stroke="var(--border)"
                  strokeWidth={0.8}
                  vectorEffect="non-scaling-stroke"
                  fillRule="evenodd"
                  onClick={mode === "district" ? () => setDist(dist === t.n ? null : t.n) : undefined}
                >
                  {mode === "district" && <title>{en ? `${tName(t.n)}: ${nf.format(v)} ${what}` : `${t.n}：${nf.format(v)} 起`}</title>}
                </path>
              );
            })}
            {mode === "heat" &&
              bins.map((b) => (
                <rect key={`${b.bx},${b.by}`} x={vbAll[0] + b.bx * binSize} y={vbAll[1] + b.by * binSize} width={binSize} height={binSize} style={{ fill: rampFill(classOf(b.v, heatBr), heatBr.length), pointerEvents: "none" }} />
              ))}
            {/* 名稱只標事故最多的 10 區（手機上 38 區全標會疊成一團）；行政區模式在市區範圍另外寫件數 */}
            {d.geo.towns.map((t, i) =>
              (core || mode === "district") && labelSet.has(t.n) ? (
                <text key={`l${t.n}`} x={t.a[0]} y={t.a[1]} fontSize={12 * unit} textAnchor="middle" style={{ fill: "var(--text)", pointerEvents: "none", paintOrder: "stroke", stroke: "var(--bg)", strokeWidth: 3 * unit, strokeOpacity: 0.85 }}>
                  {tName(t.n)}
                  {mode === "district" && core ? ` ${nf.format(townN[i].n)}` : ""}
                </text>
              ) : null,
            )}
            {pickedDist && <path d={d.geo.towns[pickedDist.i].d} fill="none" style={{ stroke: "var(--text)", pointerEvents: "none" }} strokeWidth={2.5} vectorEffect="non-scaling-stroke" fillRule="evenodd" />}
            {picked && (
              <circle cx={vbAll[0] + picked.xy[0] / 1000} cy={vbAll[1] + picked.xy[1] / 1000} r={11 * unit} fill="none" style={{ stroke: "var(--text)" }} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
            )}
          </svg>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-(--text)" aria-label={en ? "Legend" : "圖例"}>
            <span className="text-(--muted)">{mode === "heat" ? (en ? "Crashes per ~600 m cell" : "每格（約 600 公尺）事故數") : en ? "Crashes per district" : "每區事故數"}</span>
            {legend.map((l, i) => (
              <span key={l} className="inline-flex items-center gap-1">
                <i className="inline-block w-3 h-3 rounded-sm border border-(--border)" style={{ background: rampFill(i, legend.length) }} />
                {l}
              </span>
            ))}
          </div>
          <figcaption className={`${small} mt-2`}>
            {en ? (
              <>
                {mode === "heat"
                  ? "Each square merges 3 × 3 cells of about 200 m; darker means more crashes, and the legend gives the number range for each shade."
                  : "Each district's total; tap a district (or use the list) for its numbers."}{" "}
                {periodLabel}: {nf.format(denom)} {what}
                {usable !== null
                  ? `; ${((1 - usable) * 100).toFixed(0)}% of crashes in this year have unusable coordinates (default values or out of range) and are not on the map or in the rankings`
                  : "; crashes with unusable coordinates (default values or out of range, roughly 10–20% in each year) are not drawn on the map"}
                .
              </>
            ) : (
              <>
                {mode === "heat" ? "一格＝3 × 3 個約 200 公尺的格子併起來，越深＝事故越多，圖例寫每個深淺的件數範圍。" : "每一區的加總；點行政區（或用下面的清單）看那一區的數字。"}
                {periodLabel} 年共 {nf.format(denom)} 起{what}
                {usable !== null ? `；這一年有 ${((1 - usable) * 100).toFixed(0)}% 的事故座標不可用（填成預設值或範圍外），地圖與排行沒有算進去` : "；座標不可用（填成預設值或範圍外，各年約一到兩成）的事故沒有畫在地圖上"}。
              </>
            )}
          </figcaption>

          {mode === "district" && (
            <div className="mt-6">
              {pickedDist ? (
                <div className="border-t-2 border-(--accent) bg-(--surface) px-4 py-3 mb-4" aria-live="polite">
                  <p className="font-serif text-lg text-(--text)" lang={en ? "zh-Hant" : undefined}>
                    {en ? tName(pickedDist.name) : pickedDist.name}
                  </p>
                  <p className="text-sm font-light text-(--text) leading-relaxed">
                    {en
                      ? `${nf.format(pickedDist.n)} ${what} (${mappedTotal ? ((pickedDist.n / mappedTotal) * 100).toFixed(1) : 0}% of those on the map), #${townRank.indexOf(pickedDist) + 1} of ${townRank.length} districts; ${nf.format(pickedDist.a1)} fatal.`
                      : `${nf.format(pickedDist.n)} 起${what}（占地圖上的 ${mappedTotal ? ((pickedDist.n / mappedTotal) * 100).toFixed(1) : 0}%），${townRank.length} 區中第 ${townRank.indexOf(pickedDist) + 1} 多；其中死亡事故 ${nf.format(pickedDist.a1)} 起。`}
                  </p>
                  {(() => {
                    const mine = spots.filter((s) => s.name.startsWith(pickedDist.name));
                    return mine.length ? (
                      <p className={`${small} mt-1`}>
                        {en ? "In the city's top hotspots: " : "全市熱點排行裡這一區有："}
                        <span lang={en ? "zh-Hant" : undefined}>{mine.map((s) => `${s.name.replace(pickedDist.name, "")}（${s.n}）`).join("、")}</span>
                      </p>
                    ) : null;
                  })()}
                </div>
              ) : (
                <p className={`${small} mb-3`}>{en ? "Tap a district on the map or in the list." : "點地圖上的行政區，或下面清單的一列。"}</p>
              )}
              <p className="text-xs text-(--muted) font-mono tracking-wide mb-2">{en ? `Districts · ${periodLabel} · ${sevLabel}` : `行政區排行 · ${periodLabel} · ${sevLabel}`}</p>
              <ol className="divide-y divide-(--border) border-y border-(--border)">
                {distRows.map((x) => {
                  const pct = townRank[0].n ? (x.n / townRank[0].n) * 100 : 0;
                  return (
                    <li key={x.name}>
                      <button
                        type="button"
                        aria-pressed={dist === x.name}
                        onClick={() => setDist(dist === x.name ? null : x.name)}
                        className="w-full min-h-11 grid grid-cols-[1.75rem_6rem_1fr_4rem] gap-x-2 items-center text-left py-1.5 cursor-pointer hover:bg-(--surface) aria-pressed:bg-(--surface) aria-pressed:shadow-[inset_3px_0_0_var(--accent)]"
                      >
                        <span className="text-xs text-(--muted) font-mono text-right">{townRank.indexOf(x) + 1}</span>
                        <span className="text-sm font-light text-(--text) truncate" lang={en && !TOWN_EN[x.name] ? "zh-Hant" : undefined}>
                          {en ? tName(x.name) : x.name}
                        </span>
                        <span className="h-1.5 bg-(--surface) rounded-full overflow-hidden">
                          <span className="block h-full bg-(--accent) rounded-full" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="text-sm font-mono text-(--text) text-right">{nf.format(x.n)}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              {townRank.length > 10 && (
                <button type="button" className={`${chip} mt-3`} aria-expanded={allDist} onClick={() => setAllDist((v) => !v)}>
                  {allDist ? (en ? "Show top 10 only" : "只看前 10 區") : en ? `Show all ${townRank.length} districts` : `顯示全部 ${townRank.length} 區`}
                </button>
              )}
            </div>
          )}
        </figure>

        <div className="max-sm:order-6 max-sm:mt-6">
          <p className="text-xs text-(--muted) font-mono tracking-wide mb-2">
            {en ? `Hotspot ranking · ${periodLabel} · ${sevLabel}` : `熱點排行 · ${periodLabel} · ${sevLabel}`}
          </p>
          <SortControl options={spotSortOptions(en)} value={spotSort} onChange={setSpotSort} locale={en ? "en" : "zh-Hant"} className="mb-2" />
          <ol className="divide-y divide-(--border) border-y border-(--border)">
            {spots
              .map((s, oi) => ({ s, i: oi }))
              .toSorted(compareBy(({ s }) => s[spotSort.key], spotSort.dir))
              .map(({ s, i }) => (
                <li key={`${s.name}-${i}`}>
                  <button
                    type="button"
                    aria-pressed={sel === i}
                    onClick={() => setSel(sel === i ? null : i)}
                    className="w-full min-h-11 grid grid-cols-[1.5rem_1fr_auto] gap-x-2 items-baseline text-left py-2.5 cursor-pointer hover:bg-(--surface) aria-pressed:bg-(--surface) aria-pressed:shadow-[inset_3px_0_0_var(--accent)]"
                  >
                    <span className="text-xs text-(--muted) font-mono">{i + 1}</span>
                    <span className="min-w-0">
                      {en ? (
                        <>
                          <span className="block text-sm font-light text-(--text) truncate">
                            Near <span lang="zh-Hant">{splitSpot(s.name).road}</span>
                            {splitSpot(s.name).town ? `, ${splitSpot(s.name).town}` : ""}
                          </span>
                          <span className="block text-xs text-(--muted) font-light truncate">
                            {s.a1 > 0 ? `${s.a1} fatal · ` : ""}
                            {nf.format(s.inj)} injured · <span lang={hasHan(tr(CAUSE_EN, s.cause)) ? "zh-Hant" : undefined}>{tr(CAUSE_EN, s.cause)}</span>
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="block text-sm font-light text-(--text) truncate">{s.name} 一帶</span>
                          <span className="block text-xs text-(--muted) font-light truncate">
                            {s.a1 > 0 ? `死亡事故 ${s.a1} 起 · ` : ""}受傷 {nf.format(s.inj)} 人 · {s.cause}
                          </span>
                        </>
                      )}
                    </span>
                    <span className="text-sm font-mono text-(--text)">{nf.format(s.n)}</span>
                  </button>
                </li>
              ))}
          </ol>
          <p className={`${small} mt-2`}>
            {en
              ? `The right-hand number is the crash count (${what}). Tap a row to circle it on the map. Places with many crashes are usually places with a lot of traffic, and this data has no traffic volumes, so it means "many crashes", not "more dangerous". Place names are shown as they appear in the police data.`
              : `右欄是事故件數（${what}），點一列會在地圖上圈出位置。件數多的地方通常也是車流量大的地方，這份資料沒有車流量，所以是「事故多」，不是「比較危險」。`}
          </p>
        </div>
      </div>

      {/* 手機是 flex 直欄：地圖以下的段落包成一塊排最後（order 7） */}
      <div className="max-sm:order-7">
        <h3 className={h3}>{en ? "By hour of the day" : "一天裡的哪個時段 · By hour"}</h3>
        <HourBars hours={hours} en={en} label={en ? `${sevLabel} by hour, ${periodLabel}` : `${periodLabel} 年${sevLabel}各小時事故數`} />
        <p className="mt-3 text-sm text-(--text) font-light leading-relaxed">
          {en
            ? `The busiest hour is ${peak.h}:00 to ${peak.h + 1}:00, with ${nf.format(peak.n)} crashes (${peak.pct.toFixed(1)}%).`
            : `最多的是 ${peak.h} 點到 ${peak.h + 1} 點，${nf.format(peak.n)} 起（${peak.pct.toFixed(1)}%）。`}
        </p>

        <h3 className={h3}>{en ? "Main cause, as first assessed by police" : "警方初判的主要肇因 · Main cause"}</h3>
        <RankList rows={causeRows.map((r) => [tr(CAUSE_EN, r.label), r.n])} total={denom} en={en} />
        <p className={`${small} mt-2`}>
          {en ? "The cause is the preliminary assessment of the police who handled the crash, not a final finding of fault; each crash counts one main cause, taken from the first party." : "肇因是處理事故的警方「初步研判」，不等於最後的責任認定；一起事故只算一個主要肇因（第 1 當事者的）。"}
        </p>

        <h3 className={h3}>{en ? "Vehicle types involved" : "涉入的車種 · Who was involved"}</h3>
        <RankList rows={kindRows.map((r) => [tr(KIND_EN, r.label), r.n])} total={denom} en={en} />
        <p className={`${small} mt-2`}>
          {en ? "\"Involved\" means someone in the crash belongs to this category. One crash can involve several types, so the percentages add up to more than 100%." : "「涉入」＝這起事故的當事者裡有這個類別，一起事故可以同時涉入好幾種，所以比例加起來會超過 100%。"}
        </p>

        <h3 className={h3}>{en ? "First party" : "第 1 當事者 · First party"}</h3>
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-xs text-(--muted) font-mono tracking-wide mb-1">{en ? "Vehicle type" : "車種"}</p>
            <RankList rows={first.map((r) => [tr(KIND_EN, r.label), r.n])} total={denom} en={en} />
          </div>
          <div>
            <p className="text-xs text-(--muted) font-mono tracking-wide mb-1">{en ? "Age" : "年齡"}</p>
            <RankList rows={ageRows.map(([l, n]) => [tr(AGE_EN, l), n])} total={ageTotal} en={en} />
          </div>
        </div>
        <p className={`${small} mt-2`}>
          {en
            ? "The \"first party\" is the person the police registered as number 1 (usually the party with greater responsibility, but not always) and is not necessarily the person at fault; ages only count those recorded."
            : "「第 1 當事者」是警方登記的順位 1（通常是肇事責任較重的一方，但不一定），不等於肇事者；年齡只統計有填的。"}
        </p>
      </div>
    </div>
  );
}
