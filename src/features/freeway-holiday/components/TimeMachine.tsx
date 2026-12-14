"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useSortState, type SortState } from "@/shared/client/use-sort";
import type { SortOption } from "@/shared/ui/SortControl";
import HeatGrid from "@/features/freeway-holiday/components/HeatGrid";
import ShareCard from "@/features/freeway-holiday/components/ShareCard";
import { HOLIDAYS, dayLabel, dayName, type HolidayKind } from "@/features/freeway-holiday/lib/holidays";
import { ROUTES, fileUrl, isHolidayFile, routeLabel, type HolidayFile } from "@/features/freeway-holiday/lib/routes";
import { HEAT_FILL, HEAT_TEXT, dateText, landmarkRows, sectionName } from "@/features/freeway-holiday/lib/routes-ui";
import { dayView, findDay, keysOf, peakSpread, rankSlots, sameDayYears, slotRange, slotTime, speedLevel, type DayView, type RankKey } from "@/features/freeway-holiday/lib/view";

// 國道連假塞車時光機的互動本體（2026-12-14）。
// 第一屏：server 先給「預設那一份檔、只留預設那一天（各年份）」，所以沒有 JS 也看得到答案；
// 換連假／路／日子時才去抓 public/freeway-holiday/<檔>.json 整份（一次一份，抓過的留在記憶體）。
// 選項帶在網址（?h=cny&r=1-s&d=2&y=2026），用 history.replaceState 改，不觸發換頁；水合前一律用預設值（同 use-sort.ts）。

export interface Choice {
  kind: HolidayKind;
  code: string;
  dir: string;
  key: number;
  year: number | null;
}

const DEFAULT_KEY: Record<HolidayKind, number> = { cny: 2, "228": 1 };
const noop = () => () => {};
const ROUTE_OPTS = ROUTES.flatMap((r) => r.dirs.map((d) => ({ value: `${r.code}-${d.dir.toLowerCase()}`, label: `${r.name} ${d.label}`, code: r.code, dir: d.dir })));

function parseUrl(qs: string | null): Partial<Choice> {
  if (!qs) return {};
  const q = new URLSearchParams(qs);
  const out: Partial<Choice> = {};
  const h = q.get("h");
  if (h === "cny" || h === "228") out.kind = h;
  const r = ROUTE_OPTS.find((o) => o.value === q.get("r"));
  if (r) Object.assign(out, { code: r.code, dir: r.dir });
  const d = Number(q.get("d"));
  if (q.get("d") !== null && Number.isInteger(d)) out.key = d;
  const y = Number(q.get("y"));
  if (Number.isInteger(y) && y > 2000) out.year = y;
  return out;
}

function writeUrl(c: Choice, def: Choice) {
  const q = new URLSearchParams(window.location.search);
  const set = (k: string, v: string, dv: string) => (v === dv ? q.delete(k) : q.set(k, v));
  set("h", c.kind, def.kind);
  set("r", `${c.code}-${c.dir.toLowerCase()}`, `${def.code}-${def.dir.toLowerCase()}`);
  set("d", String(c.key), String(def.key));
  set("y", String(c.year ?? ""), String(def.year ?? ""));
  const qs = q.toString();
  history.replaceState(history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
}

/** 抓整份檔；抓過的留著。回傳 url → 檔／"error" */
function useFiles(url: string, enabled: boolean) {
  const [files, setFiles] = useState<Record<string, HolidayFile | "error">>({});
  const have = files[url] !== undefined;
  useEffect(() => {
    if (have || !enabled) return;
    const ctrl = new AbortController();
    void (async () => {
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok) {
          await res.body?.cancel().catch(() => {});
          throw new Error(`HTTP ${res.status}`);
        }
        const json: unknown = await res.json();
        if (!isHolidayFile(json)) throw new Error("unexpected shape");
        setFiles((f) => ({ ...f, [url]: json }));
      } catch (e) {
        if ((e as Error).name !== "AbortError") setFiles((f) => ({ ...f, [url]: "error" }));
      }
    })();
    return () => ctrl.abort();
  }, [url, have, enabled]);
  return files[url];
}

const btn = (on: boolean) =>
  `h-11 rounded-sm border px-3 text-sm font-light transition-colors ${on ? "border-(--accent) bg-(--accent-light) text-(--accent)" : "border-(--border) text-(--text) hover:border-(--accent)"}`;

function Block({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-sm font-normal tracking-wide text-(--text)">{title}</h2>
      {hint && <p className="mt-1 text-xs font-light text-(--muted) text-pretty">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const RANK_OPTS: readonly SortOption<RankKey>[] = [
  { key: "jam", label: "塞車公里數", asc: "少 → 多", desc: "多 → 少" },
  { key: "avg", label: "整條平均時速", asc: "慢 → 快", desc: "快 → 慢" },
];
const RANK_N = 10;

// 跟國道下拉同一組外觀（h-11＋py-2，字與 ▼ 置中）。共用的 SortControl 還是舊的 min-h-11 沒有 py，這頁先自己畫，不動別的工具
const FIELD = "h-11 min-h-11 min-w-0 rounded-sm border border-(--field-border) bg-transparent px-3 py-2 text-base text-(--text) hover:border-(--accent) focus:border-(--accent) focus:outline-hidden sm:text-sm";

function RankSort({ value, onChange }: { value: SortState<RankKey>; onChange: (v: SortState<RankKey>) => void }) {
  const cur = RANK_OPTS.find((o) => o.key === value.key) ?? RANK_OPTS[0];
  const dirText = value.dir === "asc" ? cur.asc : cur.desc;
  return (
    <div role="group" aria-label="排序" className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-xs font-light text-(--muted)">
        <span>排序</span>
        <select value={value.key} onChange={(e) => onChange({ key: e.target.value as RankKey, dir: value.dir })} className={FIELD}>
          {RANK_OPTS.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={() => onChange({ key: value.key, dir: value.dir === "asc" ? "desc" : "asc" })}
        aria-label={`切換排序方向：${dirText}`}
        className={`inline-flex items-center gap-2 font-light ${FIELD}`}
      >
        <span aria-hidden="true" className="font-mono text-xs">
          {value.dir === "asc" ? "↑" : "↓"}
        </span>
        <span>{dirText}</span>
      </button>
    </div>
  );
}

function jamLevel(km: number) {
  return km <= 0 ? 1 : km < 10 ? 2 : km < 30 ? 3 : km < 60 ? 4 : 5;
}

function sentence(v: DayView, where: (idx: number) => string): string {
  if (!v.slowest) return "這一天沒有可用的車速資料。";
  if (!v.peak) return `這一天整條路都沒有時速不到 40 的路段；最慢是 ${slotRange(v.slowest.slot)} 的${where(v.slowest.idx)}，時速約 ${v.slowest.speed}。`;
  const w = v.peak.worst!;
  return `最塞在 ${slotRange(v.peak.i)}：共 ${Math.round(v.peak.jamKm)} 公里時速不到 40，最慢是${where(w.idx)}，時速約 ${w.speed}。`;
}

export default function TimeMachine({ initial, initialKeys, def }: { initial: HolidayFile; initialKeys: { key: number; years: number[] }[]; def: Choice }) {
  const urlRaw = useSyncExternalStore(noop, () => window.location.search, () => null);
  const [mine, setMine] = useState<Choice | null>(null);
  const c: Choice = mine ?? { ...def, ...parseUrl(urlRaw) };
  const url = fileUrl(c.kind, c.code, c.dir);
  const isDefaultFile = c.kind === def.kind && c.code === def.code && c.dir === def.dir;
  // server 給的那幾天夠用（預設檔、預設那一天）就不抓整份；換到別的才抓
  const initialFits = isDefaultFile && initial.days.some((d) => d.key === c.key);
  const fetched = useFiles(url, !initialFits);
  const file: HolidayFile | null = fetched && fetched !== "error" ? fetched : initialFits ? initial : null;
  const [rank, setRank] = useSortState<RankKey>("rank", ["jam", "avg"], { key: "jam", dir: "desc" });
  const [pickedRaw, setPicked] = useState<{ row: number; col: number; at: string } | null>(null);
  // 日子那排在手機上會超出畫面：選中的那顆捲到中間（只捲這一排，不動整頁）
  const dayRow = useRef<HTMLDivElement>(null);

  const choose = (next: Partial<Choice>) => {
    const n = { ...c, ...next };
    setMine(n);
    setPicked(null);
    writeUrl(n, def);
  };

  const holidayName = HOLIDAYS[c.kind].name;
  const route = routeLabel(c.code, c.dir);
  const keys = fetched && fetched !== "error" ? keysOf(fetched) : isDefaultFile ? initialKeys : [];
  useEffect(() => {
    const row = dayRow.current;
    const on = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && on) row.scrollLeft = on.offsetLeft - row.clientWidth / 2 + on.clientWidth / 2;
  }, [c.kind, c.key, keys.length]);
  const keyInfo = keys.find((k) => k.key === c.key) ?? null;
  const year = keyInfo ? (c.year !== null && keyInfo.years.includes(c.year) ? c.year : keyInfo.years[0]) : null;
  const day = file && year !== null ? findDay(file, year, c.key) : null;
  const view = file && day ? dayView(file, day) : null;
  const where = (idx: number) => (file ? sectionName(file.sections[idx][1], file.sections[idx][2]) : "");
  const years = file ? sameDayYears(file, c.key) : [];
  const spread = peakSpread(years);
  const lms = file ? landmarkRows(c.code, file.sections) : [];
  const picked = pickedRaw && pickedRaw.at === `${url}|${year}|${c.key}` ? pickedRaw : view?.slowest ? { row: view.slowest.idx, col: view.slowest.slot, at: "" } : null;
  const pickedSpeed = view && picked ? view.grid[picked.row]?.[picked.col] : null;
  const allYears = HOLIDAYS[c.kind].years.map((y) => y.year);
  const span = `${Math.min(...allYears)}～${Math.max(...allYears)}`;
  const title = `${year ?? ""} ${dayName(c.kind, c.key)}・${route}`;

  return (
    <div>
      {/* 控制列 */}
      <div className="space-y-4" data-controls>
        <div className="flex flex-wrap gap-2" role="group" aria-label="連假">
          {(["cny", "228"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={c.kind === k} className={btn(c.kind === k)} onClick={() => choose({ kind: k, key: DEFAULT_KEY[k], year: null })}>
              {k === "cny" ? "春節連假" : "228 連假"}
            </button>
          ))}
          <label className="flex items-center gap-2 text-sm font-light text-(--muted) sm:ml-auto">
            <span className="sr-only sm:not-sr-only">國道</span>
            <select
              value={`${c.code}-${c.dir.toLowerCase()}`}
              onChange={(e) => {
                const o = ROUTE_OPTS.find((x) => x.value === e.target.value);
                if (o) choose({ code: o.code, dir: o.dir });
              }}
              className={FIELD}
              aria-label="國道與方向"
            >
              {ROUTE_OPTS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div ref={dayRow} className="relative -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="連假哪一天">
          {(keys.length ? keys : [{ key: c.key, years: [] }]).map((k) => (
            <button key={k.key} type="button" aria-pressed={c.key === k.key} className={`${btn(c.key === k.key)} shrink-0 px-2.5`} onClick={() => choose({ key: k.key })}>
              {dayLabel(c.kind, k.key)}
            </button>
          ))}
        </div>
        {keyInfo && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="年份">
            {keyInfo.years.map((y) => (
              <button key={y} type="button" aria-pressed={year === y} className={`${btn(year === y)} px-2.5 tabular-nums`} onClick={() => choose({ year: y })}>
                {y}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 答案 */}
      <div className="mt-8 min-h-28" aria-live="polite" data-answer>
        {fetched === "error" && !file ? (
          <p className="text-sm font-light text-(--warn)">這份資料讀不到，重新整理再試一次。</p>
        ) : !file ? (
          <p className="text-sm font-light text-(--muted) animate-pulse motion-reduce:animate-none">讀取 {holidayName}・{route} 的歷年資料…</p>
        ) : !view ? (
          <p className="text-sm font-light text-(--muted)">這條路這一天沒有資料。</p>
        ) : (
          <>
            <p className="text-xs font-light tracking-wide text-(--muted)">
              {year} {dayName(c.kind, c.key)}・{dateText(view.day.date)}・{route}
              {!view.day.off && <span className="ml-1 text-(--text)">（還在上班，連假前一天）</span>}
            </p>
            <p className="mt-2 font-serif text-2xl leading-snug text-(--text) text-pretty [font-feature-settings:'halt'] sm:text-3xl" data-headline>
              {sentence(view, where)}
            </p>
            <p className="mt-3 text-xs font-light text-(--muted) text-pretty">
              {spread
                ? `過去 ${spread.of} 年的${dayName(c.kind, c.key)}，有 ${spread.years} 年塞過，最塞的時段落在 ${slotTime(spread.from)}～${slotRange(spread.to).split("–")[1]} 之間。`
                : `過去 ${years.length} 年的${dayName(c.kind, c.key)}都看得到，下面可以逐年比。`}
              這是 {span} 年同一天的實測，不是預報。
            </p>
          </>
        )}
      </div>

      {file && view && (
        <>
          <Block title="熱度格：哪一段、幾點塞" hint={<>由上往下是行車方向，左邊 0 點、右邊 24 點，一格 30 分鐘；顏色越深越慢，空白是那時段車太少沒有資料。點任一格看時速。</>}>
            <HeatGrid
              grid={view.grid}
              landmarks={lms}
              picked={picked}
              onPick={(row, col) => setPicked({ row, col, at: `${url}|${year}|${c.key}` })}
              label={`${title} 熱度格：${sentence(view, where)}`}
            />
            <p className="mt-3 min-h-10 text-sm font-light text-(--text) text-pretty" data-picked>
              {picked && (
                <>
                  <span className="tabular-nums">{slotRange(picked.col)}</span> {where(picked.row)}：
                  {pickedSpeed == null ? "這格車太少，沒有資料" : `時速約 ${pickedSpeed}（${HEAT_TEXT[speedLevel(pickedSpeed)]}）`}
                </>
              )}
            </p>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-light text-(--muted)" aria-label="圖例">
              {[1, 2, 3, 4, 5].map((lv) => (
                <li key={lv} className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-4 rounded-xs" style={{ background: HEAT_FILL[lv] }} aria-hidden />
                  {["80 以上", "60～79", "40～59", "25～39", "不到 25"][lv - 1]}
                </li>
              ))}
            </ul>
          </Block>

          <Block title="最塞的時段排行" hint="塞車公里數＝這 30 分鐘裡時速不到 40 的路段加起來多長。可以切成「少 → 多」找最順的出發時間。">
            <RankSort value={rank} onChange={setRank} />
            <ol className="mt-4 divide-y divide-(--border) border-y border-(--border)" data-rank>
              {rankSlots(view.slots, rank.key, rank.dir)
                .slice(0, RANK_N)
                .map((s) => (
                  <li key={s.i} className="py-3">
                    <div className="flex items-baseline justify-between gap-4">
                      <p className="text-sm font-light tabular-nums text-(--text)">{slotRange(s.i)}</p>
                      <p className="shrink-0 text-sm font-light tabular-nums text-(--text)">
                        {s.jamKm > 0 ? (
                          <>
                            塞 <b className="font-medium">{Math.round(s.jamKm)}</b> 公里
                          </>
                        ) : (
                          "沒有壅塞"
                        )}
                        ・均速 {Math.round(s.avg ?? 0)}
                      </p>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-(--surface)" aria-hidden>
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, s.avg ?? 0)}%`, background: HEAT_FILL[speedLevel(s.avg ?? 0)] }} />
                    </div>
                    {s.worst && (
                      <p className="mt-1.5 text-xs font-light text-(--muted)">
                        最慢 {where(s.worst.idx)}，時速 {s.worst.speed}
                      </p>
                    )}
                  </li>
                ))}
            </ol>
          </Block>

          <Block title={`歷年同一天：${dayName(c.kind, c.key)}`} hint="每一條是一年的同一天，顏色越深表示那 30 分鐘塞車的公里數越多。點一年切過去看熱度格。">
            <ul className="space-y-3" data-years>
              {years.map((y) => (
                <li key={y.day.year}>
                  <button type="button" onClick={() => choose({ year: y.day.year })} className="group block w-full text-left" aria-pressed={y.day.year === year}>
                    <span className="flex items-baseline justify-between gap-3 text-sm font-light">
                      <span className={y.day.year === year ? "text-(--accent)" : "text-(--text) group-hover:text-(--accent)"}>
                        {y.day.year}・{dateText(y.day.date)}
                        {!y.day.off && "・上班日"}
                      </span>
                      <span className="text-xs text-(--muted) tabular-nums">{y.peak ? `最塞 ${slotTime(y.peak.i)}，${Math.round(y.peak.jamKm)} 公里` : "沒有壅塞"}</span>
                    </span>
                    <svg viewBox="0 0 48 1" preserveAspectRatio="none" className="mt-1.5 h-3 w-full rounded-xs" aria-hidden>
                      {y.slots.map((s) => (
                        <rect key={s.i} x={s.i} y={0} width={1} height={1} fill={s.avg === null ? "var(--bg)" : HEAT_FILL[jamLevel(s.jamKm)]} shapeRendering="crispEdges" />
                      ))}
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs font-light text-(--muted)">顏色：沒有壅塞／不到 10 公里／10～30／30～60／60 公里以上，越深越塞。</p>
          </Block>

          <Block title="分享卡">
            <ShareCard
              title={title}
              headline={view.peak ? `最塞 ${slotRange(view.peak.i)}，${Math.round(view.peak.jamKm)} 公里時速不到 40` : "這一天沒有壅塞路段"}
              sub={view.peak?.worst ? `最慢：${where(view.peak.worst.idx)}，時速約 ${view.peak.worst.speed}` : `${dateText(view.day.date)}`}
              grid={view.grid}
              file={`freeway-holiday-${c.kind}-${c.code}-${c.dir.toLowerCase()}-${year}-${c.key}`}
              years={span}
            />
          </Block>
        </>
      )}
    </div>
  );
}
