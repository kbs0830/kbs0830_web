"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import TraSortBar from "@/components/tools/TraSortBar";
import { twClock, twStamp } from "@/lib/format";
import type { AnswerEvent, CrossingAnswer, Name } from "@/lib/tra/crossing-answer";
import type { Locale } from "@/lib/i18n/config";

// 台鐵交會查詢（2026-12-02，使用者：「幾點幾分會在哪裡交會什麼列車，刷一下想知道是什麼車」）。
// 計算在伺服器（/api/tra/crossing，班表 2 MB 不送到瀏覽器），這支只管輸入、「現在」提示、排序與清單。
// 手機優先：車次輸入框在第一屏，一列一筆，時間大字、點擊範圍 ≥44px。

type Resp = CrossingAnswer & { date: string; updated: string; stale: boolean; live?: { used: boolean; applied: number; dataTime: number | null; stale: boolean } };
type Err = "bad-train" | "bad-date" | "no-train" | "unavailable" | "network";

const KIND_FILTERS = [
  { key: "all" as const, zh: "全部", en: "All" },
  { key: "cross" as const, zh: "交會", en: "Crossings" },
  { key: "pass" as const, zh: "超車・待避", en: "Overtaking" },
];
type Filter = (typeof KIND_FILTERS)[number]["key"];
const SORTS = [
  { key: "time" as const, zh: "時間", en: "Time" },
  { key: "class" as const, zh: "車種", en: "Train type" },
];
type SortKey = (typeof SORTS)[number]["key"];

const NEXT_MIN = 10;

// 現在時刻（毫秒）：伺服器端與水合時是 null，掛載後才有；每 20 秒更新一次，背景分頁不更新（回到前景立刻更新）
let tick = 0;
function subscribeClock(cb: () => void) {
  const update = () => {
    if (document.hidden) return;
    tick = Date.now();
    cb();
  };
  tick = Date.now();
  const id = setInterval(update, 20_000);
  document.addEventListener("visibilitychange", update);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", update);
  };
}
const readClock = () => tick || null;
const noClock = () => null;

/** 分鐘 → "07:32"；超過午夜標「隔日」 */
const hm = (t: number, en: boolean) => {
  const r = Math.round(t);
  const clock = `${String(Math.floor(r / 60) % 24).padStart(2, "0")}:${String(((r % 60) + 60) % 60).padStart(2, "0")}`;
  return { clock, next: r >= 1440, label: r >= 1440 ? `${clock} ${en ? "(+1)" : "（隔日）"}` : clock };
};

const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const nm = (n: Name, en: boolean) => (en ? n.en : n.zh);

/** 選的班表日 0 點（台灣時間）到現在的分鐘數 */
const minutesSince = (date: string, nowMs: number) => (nowMs - Date.parse(`${date}T00:00:00+08:00`)) / 60_000;

const KIND_LABEL = {
  cross: { zh: "交會", en: "Crossing" },
  overtaken: { zh: "被超車（待避）", en: "Overtaken" },
  overtakes: { zh: "超過對方", en: "Overtakes" },
} as const;

function Place({ e, en }: { e: AnswerEvent; en: boolean }) {
  if (e.at) {
    const stops = e.xStops ? (en ? "you stop" : "你這班有停") : en ? "you pass" : "你這班通過";
    const them = e.yStops ? (en ? "they stop" : "對方有停") : en ? "they pass" : "對方通過";
    return (
      <>
        <span className="text-(--text)">{en ? `${e.at.en} station` : `${e.at.zh}站`}</span>
        <span className="ml-2 text-xs text-(--muted)">
          {stops}・{them}
        </span>
      </>
    );
  }
  const [a, b] = e.between!;
  return <span className="text-(--text)">{en ? `between ${a.en} and ${b.en}` : `${a.zh} ～ ${b.zh} 之間`}</span>;
}

function Row({ e, en, past, live }: { e: AnswerEvent; en: boolean; past: boolean; live: boolean }) {
  const t = hm(e.time, en);
  return (
    <li className={`grid grid-cols-[4.25rem_1fr] gap-x-3 py-3 ${past ? "opacity-50" : ""}`}>
      <div>
        <p className="font-mono text-xl font-light leading-none text-(--accent)">{t.clock}</p>
        {t.next && <p className="mt-1 text-[11px] text-(--muted)">{en ? "next day" : "隔日"}</p>}
      </div>
      <div className="min-w-0">
        <p className="text-[15px] font-light leading-snug text-pretty">
          <Place e={e} en={en} />
        </p>
        <p className="mt-1 text-sm font-light leading-snug text-(--text)">
          <span className="font-mono">{e.other.no}</span> {en ? "" : "次 "}
          <span className={e.other.group === "express" ? "text-(--accent)" : ""}>{nm(e.other.clsName, en)}</span>
          <span className="text-(--muted)"> {en ? "to" : "往"} {nm(e.other.dest, en)}</span>
          {live && e.other.delay !== undefined && e.other.delay > 0 && <span className="ml-2 font-mono text-xs text-(--accent)">{en ? `+${e.other.delay} min` : `誤點 ${e.other.delay} 分`}</span>}
        </p>
        <p className="mt-1 text-xs text-(--muted)">
          {en ? KIND_LABEL[e.kind].en : KIND_LABEL[e.kind].zh}
          {e.other.ghost && (en ? " · from the previous or next day's timetable" : "・用前一天或後一天的班表近似")}
        </p>
      </div>
    </li>
  );
}

const ERR_TEXT: Record<Err, { zh: string; en: string }> = {
  "bad-train": { zh: "車次要 1～4 位數字。", en: "A train number is 1 to 4 digits." },
  "bad-date": { zh: "日期格式不對。", en: "That date is not valid." },
  "no-train": { zh: "這一天的時刻表裡沒有這班車（沒開、車次打錯，或當天沒有這個車次）。", en: "That train is not in the timetable for this date (not running, a typo, or a different number that day)." },
  unavailable: { zh: "這天的班表抓不到：可能超過台鐵公布的 60 天範圍，或台鐵開放資料暫時連不上。換一天或稍後再試。", en: "The timetable for that date could not be loaded: it may be beyond the 60 days TRA publishes, or TRA's open-data server is down. Try another date or later." },
  network: { zh: "連不上伺服器，稍後再試。", en: "Could not reach the server. Try again shortly." },
};

export default function TraCrossing({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [no, setNo] = useState("");
  const [picked, setPicked] = useState("");
  const [res, setRes] = useState<Resp | null>(null);
  const [err, setErr] = useState<Err | null>(null);
  const [busy, setBusy] = useState(false);
  const now = useSyncExternalStore(subscribeClock, readClock, noClock);
  const today = now === null ? "" : twStamp(now).slice(0, 10); // 掛載後才有今天（伺服器端沒有訪客的時鐘）
  const date = picked || today;
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<SortKey>("time");
  const [desc, setDesc] = useState(false);
  const abort = useRef<AbortController | null>(null);

  async function query() {
    const n = no.trim();
    if (!/^\d{1,4}$/.test(n)) {
      setErr("bad-train");
      setRes(null);
      return;
    }
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/tra/crossing?train=${encodeURIComponent(n)}${date ? `&date=${encodeURIComponent(date)}` : ""}`, { signal: ctl.signal });
      const body = (await r.json()) as Resp | { error: string };
      if (ctl.signal.aborted) return;
      if (!r.ok || "error" in body) {
        setRes(null);
        const code = "error" in body ? body.error : "network";
        setErr((["bad-train", "bad-date", "no-train", "unavailable"] as const).find((c) => c === code) ?? "network");
      } else {
        setRes(body);
      }
    } catch {
      if (!ctl.signal.aborted) {
        setRes(null);
        setErr("network");
      }
    } finally {
      if (!ctl.signal.aborted) setBusy(false);
    }
  }

  const nowMin = res && now !== null ? minutesSince(res.date, now) : null;
  const running = res && nowMin !== null && nowMin >= res.train.start && nowMin <= res.train.end;
  const soon = running ? res.events.filter((e) => e.time >= nowMin! - 0.5 && e.time <= nowMin! + NEXT_MIN) : [];
  const nextOne = running && soon.length === 0 ? res.events.find((e) => e.time > nowMin!) : undefined;

  const shown = (() => {
    if (!res) return [];
    const list = res.events.filter((e) => filter === "all" || (filter === "cross" ? e.kind === "cross" : e.kind !== "cross"));
    const dir = desc ? -1 : 1;
    return list.toSorted((a, b) => (sort === "class" ? a.other.rank - b.other.rank || a.time - b.time : a.time - b.time) * dir);
  })();
  const liveUsed = res?.live?.used === true;
  const counts = res ? { cross: res.events.filter((e) => e.kind === "cross").length, pass: res.events.filter((e) => e.kind !== "cross").length } : null;

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void query();
        }}
      >
        <label htmlFor="tra-x-no" className="block text-xs text-(--muted) tracking-wide">
          {en ? "The train you are on" : "你搭的車次"}
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="tra-x-no"
            value={no}
            onChange={(e) => setNo(e.target.value)}
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            placeholder={en ? "e.g. 111" : "例：111"}
            className="min-h-12 w-full min-w-0 rounded-sm border border-(--border) bg-(--bg) px-4 text-3xl font-light tracking-wider text-(--text) font-mono focus:border-(--accent) outline-hidden"
          />
          <button type="submit" disabled={busy} className="min-h-12 shrink-0 rounded-sm border border-(--accent) px-5 text-sm text-(--accent) transition-colors hover:bg-(--accent-light) disabled:opacity-50">
            {busy ? (en ? "…" : "查詢中") : en ? "Search" : "查詢"}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          <label htmlFor="tra-x-date" className="text-xs text-(--muted)">
            {en ? "Date" : "日期"}
          </label>
          <input
            id="tra-x-date"
            type="date"
            value={date}
            min={today || undefined}
            max={today ? addDays(today, 59) : undefined}
            onChange={(e) => setPicked(e.target.value)}
            className="min-h-11 rounded-sm border border-(--border) bg-(--bg) px-3 text-sm text-(--text) font-mono focus:border-(--accent) outline-hidden"
          />
          <span className="text-xs text-(--muted)">{en ? "Today and the next 59 days" : "今天起 60 天內"}</span>
        </div>
      </form>

      <p className="mt-3 text-xs text-(--muted) font-light leading-relaxed text-pretty">
        {en ? "Today's trains are worked out from the scheduled timetable plus each train's live delay (TDX); other dates use the schedule only. For reference only." : "查今天的車：依表定時刻加上各車目前的即時誤點（TDX）推算；其他日期只有表定。僅供參考。"}
      </p>

      <div className="mt-6" aria-live="polite">
        {err && <p className="text-sm text-(--warn) text-pretty">{en ? ERR_TEXT[err].en : ERR_TEXT[err].zh}</p>}
        {res && (
          <>
            {running && (
              <section className="mb-4 rounded-sm border border-(--accent) bg-(--accent-light) px-4 py-4">
                <h3 className="text-sm font-normal text-(--text)">{en ? `Next ${NEXT_MIN} minutes · it's ${hm(nowMin!, en).clock} now` : `接下來 ${NEXT_MIN} 分鐘 · 現在 ${hm(nowMin!, en).clock}`}</h3>
                {soon.length > 0 ? (
                  <ul className="mt-1 divide-y divide-(--border)">
                    {soon.map((e) => (
                      <Row key={`${e.time}-${e.other.no}`} e={e} en={en} past={false} live={liveUsed} />
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm font-light text-(--muted) text-pretty">
                    {nextOne ? (en ? `Nothing in the next ${NEXT_MIN} minutes. Next: ${hm(nextOne.time, en).clock}, No. ${nextOne.other.no}.` : `${NEXT_MIN} 分鐘內沒有。下一個是 ${hm(nextOne.time, en).clock}，${nextOne.other.no} 次。`) : en ? "No more crossings on this trip." : "這趟後面沒有了。"}
                  </p>
                )}
              </section>
            )}
            <section className="rounded-sm border border-(--border) bg-(--surface) px-4 py-4">
              <p className="text-xs text-(--muted) font-mono">
                {res.date} {en ? "" : "· "}
                {en ? `No. ${res.train.no}` : `${res.train.no} 次`}
              </p>
              <p className="mt-1 text-2xl font-light leading-snug text-(--text)">
                <span className={res.train.group === "express" ? "text-(--accent)" : ""}>{nm(res.train.clsName, en)}</span>
              </p>
              <p className="mt-1 text-base font-light text-(--text) text-pretty">
                {nm(res.train.origin, en)} {hm(res.train.start, en).clock} → {nm(res.train.dest, en)} {hm(res.train.end, en).label}
              </p>
              {res.date === today && (
                <p className="mt-2 text-xs font-light text-(--muted) text-pretty">
                  {liveUsed && res.live?.dataTime
                    ? en
                      ? `Based on live delays (data time ${twClock(res.live.dataTime)}); ${res.train.delay === undefined ? "this train is not on the live board, so its own times are scheduled" : res.train.delay > 0 ? `this train is ${res.train.delay} min late` : "this train is on time"}. Trains not on the board use the schedule.`
                      : `依即時誤點推算（資料時間 ${twClock(res.live.dataTime)}）；${res.train.delay === undefined ? "這班車不在即時看板上，它自己的時間是表定" : res.train.delay > 0 ? `這班車誤點 ${res.train.delay} 分` : "這班車準點"}。沒在看板上的車照表定。`
                    : en
                      ? "Live delays are unavailable right now, so this uses the scheduled timetable."
                      : "即時誤點暫時抓不到，這是依表定時刻推算。"}
                </p>
              )}
              <details className="mt-3">
                <summary className="min-h-11 cursor-pointer list-none py-2 text-xs text-(--muted) hover:text-(--accent) [&::-webkit-details-marker]:hidden">
                  {en ? `Stops (${res.train.stops.length}) +` : `停靠站（${res.train.stops.length}）＋`}
                </summary>
                <ol className="grid gap-x-6 gap-y-1 text-sm font-light sm:grid-cols-2">
                  {res.train.stops.map((s, i) => (
                    <li key={i} className="flex justify-between gap-3">
                      <span>{nm(s.name, en)}</span>
                      <span className="font-mono text-(--muted)">{hm(s.dep, en).clock}</span>
                    </li>
                  ))}
                </ol>
              </details>
            </section>

            {!running && nowMin !== null && res.date === today && (
              <p className="mt-4 text-xs text-(--muted) font-light">{en ? "This train is not running right now, so the “next 10 minutes” box is hidden." : "這班車現在不在行駛中，所以沒有「接下來 10 分鐘」。"}</p>
            )}

            <h3 className="mt-8 text-sm font-normal text-(--text) tracking-wide">
              {en ? `All along the way (${res.events.length})` : `沿途全部（${res.events.length}）`}
            </h3>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={en ? "Filter" : "篩選"}>
              {KIND_FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={filter === f.key}
                  onClick={() => setFilter(f.key)}
                  className={`min-h-11 rounded-sm border px-3 text-sm transition-colors ${filter === f.key ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:border-(--accent) hover:text-(--accent)"}`}
                >
                  {en ? f.en : f.zh}
                  {counts && f.key !== "all" && <span className="ml-1 font-mono text-xs">{counts[f.key]}</span>}
                </button>
              ))}
            </div>
            <TraSortBar en={en} options={SORTS} value={sort} desc={desc} onChange={(k, d) => { setSort(k); setDesc(d); }} ascLabel={sort === "time" ? ["早到晚 ↑", "Earliest first ↑"] : ["快車優先 ↑", "Fast trains first ↑"]} descLabel={sort === "time" ? ["晚到早 ↓", "Latest first ↓"] : ["慢車優先 ↓", "Slow trains first ↓"]} />
            {shown.length === 0 ? (
              <p className="mt-4 text-sm text-(--muted) font-light">{en ? "Nothing in this filter." : "這個篩選沒有項目。"}</p>
            ) : (
              <ul className="mt-2 divide-y divide-(--border) border-y border-(--border)">
                {shown.map((e) => (
                  <Row key={`${e.time}-${e.other.no}-${e.kind}`} e={e} en={en} past={running === true && e.time < nowMin! - 0.5} live={liveUsed} />
                ))}
              </ul>
            )}
            <p className="mt-4 text-xs text-(--muted) font-light leading-relaxed text-pretty">
              {en
                ? `Timetable for ${res.date}, TRA file updated ${res.updated || "unknown"} (Taipei time); compared with ${res.compared} trains.${res.stale ? " TRA's server could not be reached just now, so this is the last copy I fetched." : ""}`
                : `資料日期 ${res.date}，台鐵檔案更新時間 ${res.updated || "不明"}（台北時間）；比對 ${res.compared} 班車。${res.stale ? "剛剛連不上台鐵，這是我上次抓到的版本。" : ""}`}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
