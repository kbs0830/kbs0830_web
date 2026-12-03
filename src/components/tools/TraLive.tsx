"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import TraSortBar from "@/components/tools/TraSortBar";
import { twClock } from "@/lib/format";
import type { Name } from "@/lib/tra/crossing-answer";
import type { BoardRow, RunningTrain, TrainLive } from "@/lib/tra/live-answer";
import type { Locale } from "@/lib/i18n/config";

// 台鐵即時誤點（2026-12-03，使用者：「TDX可以讓你多研究一些了!」）：三種看法——車次（現在在哪、誤點幾分）、車站（接下來的車）、全線誤點清單。
// 資料在伺服器（/api/tra/live：TDX TrainLiveBoard 快取 3 分鐘＋今天班表），這支只管輸入、排序與清單；頁面開著時每 3 分鐘更新（背景分頁不更新）。
// 預計時間＝表定＋目前誤點分鐘（推算）。

type Mode = "train" | "station" | "list";
type Meta = { date: string; live: boolean; dataTime: number | null; stale: boolean; scheduleStale: boolean; nowMin: number };
type TrainResp = Meta & TrainLive & { train: { no: string; clsName: Name; group: string; origin: Name; dest: Name; delay?: number } };
type StationResp = Meta & { station: Name; rows: BoardRow[] };
type ListResp = Meta & { trains: RunningTrain[] };
type Err = "bad-train" | "no-train" | "bad-station" | "no-live" | "unavailable" | "network";

const ERR_TEXT: Record<Err, { zh: string; en: string }> = {
  "bad-train": { zh: "車次要 1～4 位數字。", en: "A train number is 1 to 4 digits." },
  "no-train": { zh: "今天的時刻表裡沒有這班車。", en: "That train is not in today's timetable." },
  "bad-station": { zh: "找不到這個車站，請從建議清單選。", en: "Station not found. Pick one from the suggestions." },
  "no-live": { zh: "TDX 的即時資料暫時抓不到（或超過 10 分鐘沒更新）。稍後再試。", en: "Live data from TDX is unavailable right now (or older than 10 minutes). Try again shortly." },
  unavailable: { zh: "今天的班表暫時抓不到，稍後再試。", en: "Today's timetable could not be loaded. Try again shortly." },
  network: { zh: "連不上伺服器，稍後再試。", en: "Could not reach the server. Try again shortly." },
};

const MODES = [
  { key: "train" as const, zh: "車次", en: "Train" },
  { key: "station" as const, zh: "車站", en: "Station" },
  { key: "list" as const, zh: "誤點清單", en: "Delays" },
];
const hm = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(Math.round(min) % 60).padStart(2, "0")}`;
const nm = (n: Name, en: boolean) => (en ? n.en : n.zh);
const STATUS = [
  { zh: "進站中", en: "arriving at" },
  { zh: "停在", en: "at" },
  { zh: "已離開", en: "left" },
] as const;

function Delay({ d, en }: { d: number | undefined; en: boolean }) {
  if (d === undefined) return <span className="text-xs text-(--muted)">{en ? "scheduled" : "表定"}</span>;
  if (d === 0) return <span className="text-xs text-(--muted)">{en ? "on time" : "準點"}</span>;
  return <span className={`font-mono text-sm ${d >= 15 ? "text-(--warn)" : "text-(--accent)"}`}>{en ? `+${d} min` : `誤點 ${d} 分`}</span>;
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<{ ok: true; body: T } | { ok: false; err: Err }> {
  try {
    const r = await fetch(url, { signal });
    const body = (await r.json()) as T | { error: string };
    if (!r.ok || (body && typeof body === "object" && "error" in body)) {
      const code = (body as { error?: string }).error;
      return { ok: false, err: (Object.keys(ERR_TEXT) as Err[]).find((c) => c === code) ?? "network" };
    }
    return { ok: true, body: body as T };
  } catch {
    return { ok: false, err: "network" };
  }
}

const inputCls = "min-h-12 w-full min-w-0 rounded-sm border border-(--border) bg-(--bg) px-4 text-(--text) focus:border-(--accent) outline-hidden";
const btnCls = "min-h-12 shrink-0 rounded-sm border border-(--accent) px-5 text-sm text-(--accent) transition-colors hover:bg-(--accent-light) ";

export default function TraLive({ locale = "zh-Hant", stations }: { locale?: Locale; stations: [string, string, string][] }) {
  const en = locale === "en";
  const [mode, setMode] = useState<Mode>("list");
  const [no, setNo] = useState("");
  const [stQ, setStQ] = useState("");
  const [q, setQ] = useState<{ mode: Mode; arg: string } | null>({ mode: "list", arg: "" });
  const [res, setRes] = useState<{ mode: Mode; body: TrainResp | StationResp | ListResp } | null>(null);
  const [err, setErr] = useState<Err | null>(null);
  const abort = useRef<AbortController | null>(null);

  const run = useCallback(async (query: { mode: Mode; arg: string }) => {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    const url = query.mode === "train" ? `/api/tra/live?train=${encodeURIComponent(query.arg)}` : query.mode === "station" ? `/api/tra/live?station=${encodeURIComponent(query.arg)}` : "/api/tra/live";
    const r = await getJson<TrainResp | StationResp | ListResp>(url, ctl.signal);
    if (ctl.signal.aborted) return;
    if (r.ok && query.mode === "list" && !r.body.live) {
      setErr("no-live");
      setRes(null);
    } else if (r.ok) {
      setErr(null);
      setRes({ mode: query.mode, body: r.body });
    } else {
      setErr(r.err);
      setRes(null);
    }
  }, []);

  useEffect(() => {
    if (!q) return;
    const first = setTimeout(() => void run(q), 0); // 外部資料來源：effect 裡只排程、不同步 setState
    const id = setInterval(() => {
      if (!document.hidden) void run(q);
    }, 180_000); // 跟伺服器快取一樣 3 分鐘，再快也只會拿到同一份
    return () => {
      clearTimeout(first);
      clearInterval(id);
      abort.current?.abort();
    };
  }, [q, run]);

  const stationCode = (v: string) => {
    const s = v.trim().toLowerCase();
    return stations.find(([c, zh, e]) => c === s || zh === v.trim() || e.toLowerCase() === s)?.[0] ?? null;
  };

  function submit(e: React.SyntheticEvent) {
    e.preventDefault();
    if (mode === "train") {
      const n = no.trim().replace(/^0+(?=\d)/, "");
      if (!/^\d{1,4}$/.test(n)) {
        setErr("bad-train");
        setRes(null);
        return;
      }
      setQ({ mode, arg: n });
    } else if (mode === "station") {
      const c = stationCode(stQ);
      if (!c) {
        setErr("bad-station");
        setRes(null);
        return;
      }
      setQ({ mode, arg: c });
    } else setQ({ mode: "list", arg: "" });
  }

  const meta = res?.body;
  const stamp = meta?.dataTime ? twClock(meta.dataTime) : null;

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={en ? "View" : "看法"}>
        {MODES.map((m) => (
          <button
            key={m.key}
            type="button"
            aria-pressed={mode === m.key}
            onClick={() => {
              setMode(m.key);
              setErr(null);
              if (m.key === "list") setQ({ mode: "list", arg: "" });
              else setRes(null);
            }}
            className={`min-h-11 rounded-sm border px-4 text-sm transition-colors ${mode === m.key ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:border-(--accent) hover:text-(--accent)"}`}
          >
            {en ? m.en : m.zh}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-4">
        {mode === "train" && (
          <>
            <label htmlFor="tra-l-no" className="block text-xs tracking-wide text-(--muted)">{en ? "Train number" : "車次"}</label>
            <div className="mt-1 flex gap-2">
              <input id="tra-l-no" value={no} onChange={(e) => setNo(e.target.value)} inputMode="numeric" autoComplete="off" maxLength={4} placeholder={en ? "e.g. 111" : "例：111"} className={`${inputCls} font-mono text-3xl font-light tracking-wider`} />
              <button type="submit" className={btnCls}>{en ? "Search" : "查詢"}</button>
            </div>
          </>
        )}
        {mode === "station" && (
          <>
            <label htmlFor="tra-l-st" className="block text-xs tracking-wide text-(--muted)">{en ? "Station" : "車站"}</label>
            <div className="mt-1 flex gap-2">
              <input id="tra-l-st" value={stQ} onChange={(e) => setStQ(e.target.value)} list="tra-l-stations" autoComplete="off" placeholder={en ? "e.g. Taichung" : "例：臺中"} className={`${inputCls} text-xl font-light`} />
              <datalist id="tra-l-stations">
                {stations.map(([c, zh, e]) => <option key={c} value={en ? e : zh} aria-label={en ? e : zh} />)}
              </datalist>
              <button type="submit" className={btnCls}>{en ? "Show" : "看板"}</button>
            </div>
          </>
        )}
      </form>

      <div className="mt-5" aria-live="polite">
        {err && <p className="text-sm text-(--warn) text-pretty">{en ? ERR_TEXT[err].en : ERR_TEXT[err].zh}</p>}
        {res && res.mode === "train" && <TrainView r={res.body as TrainResp} en={en} />}
        {res && res.mode === "station" && <StationView r={res.body as StationResp} en={en} />}
        {res && res.mode === "list" && <ListView r={res.body as ListResp} en={en} />}
        {res && !res.body.live && <p className="mt-3 text-sm text-(--muted) font-light">{en ? "Live data is unavailable, so times are the scheduled ones." : "即時資料暫時抓不到，以下是表定時間。"}</p>}
        {stamp && (
          <p className="mt-4 text-xs text-(--muted) font-light leading-relaxed text-pretty">
            {en
              ? `Live data time ${stamp} (Taipei).${meta?.stale ? " TDX could not be reached just now, so this is the last copy." : ""} Estimated time = scheduled + current delay; catching up or further delays are not reflected. Source: Ministry of Transportation and Communications TDX transport data service.`
              : `即時資料時間 ${stamp}（台北時間）。${meta?.stale ? "剛剛連不上 TDX，這是上次抓到的。" : ""}預計時間＝表定＋目前誤點分鐘，趕點或再延誤都沒反映。資料來源：交通部 TDX 運輸資料流通服務。`}
          </p>
        )}
      </div>
    </div>
  );
}

function TrainView({ r, en }: { r: TrainResp; en: boolean }) {
  const run = r.running;
  return (
    <section>
      <div className="rounded-sm border border-(--border) bg-(--surface) px-4 py-4">
        <p className="font-mono text-xs text-(--muted)">{en ? `No. ${r.train.no}` : `${r.train.no} 次`}</p>
        <p className="mt-1 text-2xl font-light leading-snug"><span className={r.train.group === "express" ? "text-(--accent)" : ""}>{nm(r.train.clsName, en)}</span></p>
        <p className="mt-1 text-base font-light text-pretty">{nm(r.train.origin, en)} → {nm(r.train.dest, en)}</p>
        {run ? (
          <div className="mt-3 border-t border-(--border) pt-3">
            <p className="text-lg font-light text-pretty">
              {en ? `${STATUS[run.status].en} ${run.at.en}` : `${STATUS[run.status].zh}${run.at.zh}`} · <Delay d={run.delay} en={en} />
            </p>
            {run.next && <p className="mt-1 text-sm font-light text-(--muted)">{en ? `Next stop ${run.next.name.en}, about ${hm(run.next.eta)}` : `下一站 ${run.next.name.zh}，預計 ${hm(run.next.eta)}`}</p>}
          </div>
        ) : (
          <p className="mt-3 border-t border-(--border) pt-3 text-sm font-light text-(--muted) text-pretty">{en ? "Not on the live board right now (not departed yet, already finished, or not running today)." : "現在不在即時看板上（還沒發車、已到終點，或今天沒開）。"}</p>
        )}
      </div>
      <h3 className="mt-6 text-sm font-normal tracking-wide">{en ? `Stops (${r.stops.length})` : `停靠站（${r.stops.length}）`}</h3>
      <ul className="mt-2 divide-y divide-(--border) border-y border-(--border)">
        {r.stops.map((s, i) => (
          <li key={i} className={`flex items-baseline justify-between gap-3 py-2 ${s.passed ? "opacity-50" : ""}`}>
            <span className="font-light">{nm(s.name, en)}</span>
            <span className="font-mono text-sm">
              {Math.round(s.est) !== Math.round(s.sched) && <span className="mr-2 text-xs text-(--muted) line-through">{hm(s.sched)}</span>}
              <span className={Math.round(s.est) !== Math.round(s.sched) ? "text-(--accent)" : ""}>{hm(s.est)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const ROW_SORTS = [
  { key: "time" as const, zh: "時間", en: "Time" },
  { key: "delay" as const, zh: "誤點", en: "Delay" },
  { key: "class" as const, zh: "車種", en: "Train type" },
];
type RowSort = (typeof ROW_SORTS)[number]["key"];

function StationView({ r, en }: { r: StationResp; en: boolean }) {
  const [sort, setSort] = useState<RowSort>("time");
  const [desc, setDesc] = useState(false);
  const dir = desc ? -1 : 1;
  const rows = r.rows.toSorted((a, b) => (sort === "delay" ? (b.delay ?? -1) - (a.delay ?? -1) || a.est - b.est : sort === "class" ? a.rank - b.rank || a.est - b.est : a.est - b.est) * dir);
  return (
    <section>
      <h3 className="text-lg font-light">{en ? `${r.station.en} station · next 90 minutes (${rows.length})` : `${r.station.zh}站 · 接下來 90 分鐘（${rows.length}）`}</h3>
      <TraSortBar en={en} options={ROW_SORTS} value={sort} desc={desc} onChange={(k, d) => { setSort(k); setDesc(d); }} ascLabel={sort === "delay" ? ["誤點少到多 ↑", "Least delayed first ↑"] : undefined} descLabel={sort === "delay" ? ["誤點多到少 ↓", "Most delayed first ↓"] : undefined} />
      {rows.length === 0 ? (
        <p className="mt-4 text-sm font-light text-(--muted)">{en ? "No trains in the next 90 minutes." : "接下來 90 分鐘沒有車。"}</p>
      ) : (
        <ul className="mt-2 divide-y divide-(--border) border-y border-(--border)">
          {rows.map((x) => (
            <li key={x.no} className="grid grid-cols-[4.25rem_1fr] gap-x-3 py-3">
              <div>
                <p className="font-mono text-xl font-light leading-none text-(--accent)">{hm(x.est)}</p>
                {Math.round(x.est) !== Math.round(x.sched) && <p className="mt-1 font-mono text-[11px] text-(--muted) line-through">{hm(x.sched)}</p>}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-light leading-snug">
                  <span className="font-mono">{x.no}</span> {en ? "" : "次 "}
                  <span className={x.group === "express" ? "text-(--accent)" : ""}>{nm(x.clsName, en)}</span>
                  <span className="text-(--muted)"> {x.terminal ? (en ? "terminates here" : "終點") : `${en ? "to" : "往"} ${nm(x.dest, en)}`}</span>
                </p>
                <p className="mt-1"><Delay d={x.delay} en={en} /></p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const LIST_SORTS = [
  { key: "delay" as const, zh: "誤點", en: "Delay" },
  { key: "no" as const, zh: "車次", en: "Number" },
  { key: "class" as const, zh: "車種", en: "Train type" },
];
type ListSort = (typeof LIST_SORTS)[number]["key"];

function ListView({ r, en }: { r: ListResp; en: boolean }) {
  const [sort, setSort] = useState<ListSort>("delay");
  const [desc, setDesc] = useState(true);
  const [onlyLate, setOnlyLate] = useState(false);
  const late = r.trains.filter((t) => t.delay > 0).length;
  const dir = desc ? -1 : 1;
  const list = r.trains
    .filter((t) => !onlyLate || t.delay > 0)
    .toSorted((a, b) => (sort === "delay" ? a.delay - b.delay || Number(a.no) - Number(b.no) : sort === "class" ? a.rank - b.rank || Number(a.no) - Number(b.no) : Number(a.no) - Number(b.no)) * dir);
  return (
    <section>
      <h3 className="text-lg font-light">{en ? `${r.trains.length} trains running, ${late} late` : `現在在跑 ${r.trains.length} 班，誤點 ${late} 班`}</h3>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={onlyLate} onClick={() => setOnlyLate((v) => !v)} className={`min-h-11 rounded-sm border px-3 text-sm transition-colors ${onlyLate ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:border-(--accent) hover:text-(--accent)"}`}>
          {en ? "Late only" : "只看誤點"}
        </button>
      </div>
      <TraSortBar en={en} options={LIST_SORTS} value={sort} desc={desc} onChange={(k, d) => { setSort(k); setDesc(d); }} ascLabel={sort === "delay" ? ["誤點少到多 ↑", "Least delayed first ↑"] : undefined} descLabel={sort === "delay" ? ["誤點多到少 ↓", "Most delayed first ↓"] : undefined} />
      <ul className="mt-2 divide-y divide-(--border) border-y border-(--border)">
        {list.map((t) => (
          <li key={t.no} className="grid grid-cols-[4.25rem_1fr] gap-x-3 py-3">
            <p className="font-mono text-xl font-light leading-none">{t.no}</p>
            <div className="min-w-0">
              <p className="text-sm font-light leading-snug">
                <span className={t.group === "express" ? "text-(--accent)" : ""}>{nm(t.clsName, en)}</span>
                <span className="text-(--muted)"> {en ? "to" : "往"} {nm(t.dest, en)}</span>
              </p>
              <p className="mt-1 text-sm font-light text-(--muted)">{en ? `${STATUS[t.status].en} ${t.at.en}` : `${STATUS[t.status].zh}${t.at.zh}`} · <Delay d={t.delay} en={en} /></p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
