"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { twClock, twStamp } from "@/lib/format";
import type { AnswerEvent, CrossingAnswer } from "@/lib/tra/crossing-answer";
import { crossingErrorLead, crossingLead, delayLabel, eventCounts, hhmm } from "@/lib/tra/lead";
import type { Locale } from "@/lib/i18n/config";
import AnswerLead from "@/components/transport/AnswerLead";
import ChartFigure from "@/components/transport/ChartFigure";
import ChoiceGroup from "@/components/transport/ChoiceGroup";
import QueryLayout from "@/components/transport/QueryLayout";
import ResultList from "@/components/transport/ResultList";
import RouteStrip, { type DiagramStation, type RouteMark } from "@/components/transport/RouteStrip";
import SortBar from "@/components/transport/SortBar";
import TermHint from "@/components/transport/TermHint";
import TimeSpaceChart from "@/components/transport/TimeSpaceChart";
import TrainButton from "@/components/transport/TrainButton";
import TrainInput from "@/components/transport/TrainInput";
import LoadingBlock from "@/components/ui/LoadingBlock";
import { goToHash, useHashSync, writeHash } from "@/components/transport/hash";
import { nm, useDebounced, useFetched, useVisible } from "@/components/tra/shared";

// 台鐵交會查詢（2026-12-02；12-03 改交通共用版型 parts/18.md §10，原本是 TraCrossing.tsx）：輸入自己搭的車次 → 一句結論、
// 路線條（點一段只看那一段的交會）、時空圖（每條線一班車，交叉＝相遇）、沿途事件清單（點對方車次改查那班）。
// 計算在伺服器（/api/tra/crossing，班表 2 MB 不送到瀏覽器）。查今天的車，伺服器已套上 TDX 即時誤點。網址 #crossing/<車次>/<日期偏移 0-2 或 YYYY-MM-DD>。
type Resp = CrossingAnswer & { date: string; updated: string; stale: boolean; live?: { used: boolean; applied: number; dataTime: number | null; stale: boolean } };
type Kind = "all" | "cross" | "pass";

const EXAMPLES = ["111", "408", "3132"];
const NEXT_MIN = 10;
const MAX_LINES = 60; // 時空圖最多畫幾班對方的車（快車優先）；清單一定是全部
const SEGMENTS = 12; // 路線條最多幾站
const KIND_ICON = { cross: "⇄", overtaken: "↤", overtakes: "↦" } as const;
const KIND_LABEL = {
  cross: { zh: "交會", en: "Crossing" },
  overtaken: { zh: "被超車（待避）", en: "Overtaken" },
  overtakes: { zh: "超過對方", en: "Overtakes" },
} as const;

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

const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** 選的班表日 0 點（台灣時間）到現在的分鐘數 */
const minutesSince = (date: string, nowMs: number) => (nowMs - Date.parse(`${date}T00:00:00+08:00`)) / 60_000;

const where = (e: AnswerEvent, en: boolean) => (e.at ? (en ? e.at.en : `${e.at.zh}站`) : en ? `${e.between![0].en} – ${e.between![1].en}` : `${e.between![0].zh} ～ ${e.between![1].zh} 之間`);

function KindPill({ kind, en }: { kind: AnswerEvent["kind"]; en: boolean }) {
  return (
    <span className="inline-flex min-h-8 items-center gap-1 rounded-sm border border-(--border) px-1.5 font-mono text-xs text-(--muted)">
      <span aria-hidden>{KIND_ICON[kind]}</span>
      {en ? KIND_LABEL[kind].en : KIND_LABEL[kind].zh}
    </span>
  );
}

export default function CrossingTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const root = useRef<HTMLDivElement>(null);
  const visible = useVisible(root);
  const [no, setNo] = useState("111");
  const [offset, setOffset] = useState(0);
  const [custom, setCustom] = useState("");
  const now = useSyncExternalStore(subscribeClock, readClock, noClock);
  const today = now === null ? "" : twStamp(now).slice(0, 10); // 掛載後才有今天（伺服器端沒有訪客的時鐘）
  const [kind, setKind] = useState<Kind>("all");
  const [sort, setSort] = useState<{ key: "time" | "class"; desc: boolean }>({ key: "time", desc: false });
  const [selKey, setSelKey] = useState<string | null>(null);
  const [seg, setSeg] = useState<number | null>(null);

  useHashSync("crossing", ([n, d]) => {
    if (/^\d{1,4}$/.test(n ?? "")) setNo(n);
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
      setCustom(d);
      setOffset(-1);
    } else if (d === "1" || d === "2") {
      setOffset(Number(d));
      setCustom("");
    } else if (d === "0") {
      setOffset(0);
      setCustom("");
    }
  });
  const dateParam = custom || (offset > 0 && today ? addDays(today, offset) : "");
  const save = (n: string, o: number, c: string) => n && writeHash("crossing", [n, c || o]);
  const setTrain = (v: string) => {
    setNo(v);
    setSelKey(null);
    setSeg(null);
    save(v, offset, custom);
  };

  const dno = useDebounced(no);
  const valid = /^\d{1,4}$/.test(dno) && dno === no;
  const url = valid ? `/api/tra/crossing?train=${dno}${dateParam ? `&date=${dateParam}` : ""}` : null;
  const f = useFetched<Resp>(url, visible, null);
  const res = f.data;

  const dayOptions = [0, 1, 2].map((d) => ({ value: d, label: d === 0 ? (en ? "Today" : "今天") : d === 1 ? (en ? "Tomorrow" : "明天") : en ? "In 2 days" : "後天" }));

  // ── 輸入區 ───────────────────────────────────────────────────────────────────────
  const train = res?.train;
  const hint = !valid || (f.err && !res) ? undefined : train ? `${nm(train.origin, en)} ${hhmm(train.start)} → ${nm(train.dest, en)} ${hhmm(train.end)}` : undefined;
  const query = (
    <>
      <TrainInput
        id="cx-no"
        label={en ? "The train you are on (on your ticket)" : "你搭的車次（車票上有）"}
        value={no}
        onChange={setTrain}
        hint={hint}
                chips={EXAMPLES.map((v) => ({ value: v }))}
        chipsLabel={en ? "Examples" : "範例"}
        describedBy="cx-out"
      />
      <ChoiceGroup
        id="cx-day"
        label={en ? "Date (Taipei time)" : "日期（台灣時間）"}
        options={dayOptions}
        value={custom ? -1 : offset}
        onChange={(d) => {
          setOffset(d);
          setCustom("");
          setSelKey(null);
          save(no, d, "");
        }}
      />
      <div>
        <label htmlFor="cx-date" className="mb-1.5 block text-xs font-mono tracking-wide text-(--muted)">
          {en ? "Or another date (next 59 days)" : "或選其他日期（60 天內）"}
        </label>
        <input
          id="cx-date"
          type="date"
          value={custom}
          min={today || undefined}
          max={today ? addDays(today, 59) : undefined}
          onChange={(e) => {
            setCustom(e.target.value);
            setOffset(-1);
            setSelKey(null);
            if (e.target.value) save(no, 0, e.target.value);
          }}
          className="min-h-11 w-full rounded-sm border border-(--field-border) bg-transparent px-3 text-base font-light text-(--text) focus:border-(--accent) focus:outline-hidden"
        />
      </div>
    </>
  );

  // ── 結果 ─────────────────────────────────────────────────────────────────────────
  let body: React.ReactNode;
  if (!valid) {
    body = <AnswerLead tone="empty">{no === "" ? (en ? "Type the train number on your ticket, for example 111." : "輸入車票上的車次，例如 111。") : en ? "A train number is 1 to 4 digits." : "車次要 1～4 位數字。"}</AnswerLead>;
  } else if (f.loading || (!visible && !res)) {
    body = <LoadingBlock label={en ? "Working out the crossings…" : "計算交會中…"} minHeight={320} />;
  } else if (!res) {
    const l = crossingErrorLead(en, f.err ?? "network");
    body = (
      <>
        <AnswerLead tone={l.tone}>{l.text}</AnswerLead>
        {l.tone === "error" && (
          <button type="button" onClick={f.reload} className="min-h-11 rounded-sm border border-(--accent) px-5 text-sm font-light text-(--accent)">
            {en ? "Try again" : "重試"}
          </button>
        )}
      </>
    );
  } else {
    body = <Result res={res} en={en} now={now} today={today} kind={kind} setKind={setKind} sort={sort} setSort={setSort} selKey={selKey} setSelKey={setSelKey} seg={seg} setSeg={setSeg} onTrain={setTrain} failed={!!f.err} at={f.at} />;
  }

  const requery = res ? (en ? `Train ${res.train.no} · ${res.date}` : `${res.train.no} 次・${res.date}`) : valid ? (en ? `Train ${no}` : `${no} 次`) : undefined;
  return (
    <div ref={root}>
      <QueryLayout query={query} requery={requery} requeryLabel={en ? "Change" : "改查詢"}>
        <div id="cx-out" aria-live="polite" className="min-h-80">
          {body}
        </div>
      </QueryLayout>
    </div>
  );
}

function Result({
  res,
  en,
  now,
  today,
  kind,
  setKind,
  sort,
  setSort,
  selKey,
  setSelKey,
  seg,
  setSeg,
  onTrain,
  failed,
  at,
}: {
  res: Resp;
  en: boolean;
  now: number | null;
  today: string;
  kind: Kind;
  setKind: (k: Kind) => void;
  sort: { key: "time" | "class"; desc: boolean };
  setSort: (s: { key: "time" | "class"; desc: boolean }) => void;
  selKey: string | null;
  setSelKey: (k: string | null) => void;
  seg: number | null;
  setSeg: (s: number | null) => void;
  onTrain: (no: string) => void;
  failed: boolean;
  at: number;
}) {
  const { train, route } = res;
  const lead = crossingLead(en, res);
  const liveUsed = res.live?.used === true;
  const counts = eventCounts(res.events);

  // 路線條：這班車的停靠站，最多 SEGMENTS 站（頭尾一定有，中間平均取）；每一站到下一站之間的事件數標在那一站
  const stopIdx = route.flatMap((r, i) => (r.stop ? [i] : []));
  const samples = stopIdx.length <= SEGMENTS ? stopIdx : Array.from({ length: SEGMENTS }, (_, k) => stopIdx[Math.round((k * (stopIdx.length - 1)) / (SEGMENTS - 1))]);
  const segRange = (k: number): [number, number] => [route[samples[k]].pos, k + 1 < samples.length ? route[samples[k + 1]].pos : Infinity];
  const inSeg = (e: AnswerEvent, k: number) => {
    const [a, b] = segRange(k);
    return e.pos >= a && (k + 1 >= samples.length ? e.pos <= b : e.pos < b);
  };
  const segCount = samples.slice(0, -1).map((_, k) => res.events.filter((e) => inSeg(e, k)).length);
  const stripStations: DiagramStation[] = samples.map((ri, k) => ({ name: nm(route[ri].name, en), short: en ? String(k + 1) : route[ri].name.zh }));
  const marks: RouteMark[] = segCount.flatMap((c, k) => (c > 0 ? [{ at: k, kind: "cross" as const, label: en ? `${c} events to the next station` : `到下一站之間有 ${c} 次` }] : []));
  const legend = en ? samples.map((ri, k) => `${k + 1} ${route[ri].name.en}`).join(" · ") : undefined;

  // 篩選：種類＋路線段
  const filtered = res.events.filter((e) => (kind === "all" || (kind === "cross" ? e.kind === "cross" : e.kind !== "cross")) && (seg === null || inSeg(e, seg)));
  const sorted = filtered.toSorted((a, b) => (sort.key === "class" ? a.other.rank - b.other.rank || a.time - b.time : a.time - b.time) * (sort.desc ? -1 : 1));

  // 時空圖：同一班車只畫一條線；超過 MAX_LINES 時快車優先（清單照樣全部）
  const byKey = new Map<string, AnswerEvent>();
  for (const e of filtered.toSorted((a, b) => a.other.rank - b.other.rank || a.time - b.time)) if (!byKey.has(e.key) && res.lines[e.key]) byKey.set(e.key, e);
  const drawn = [...byKey.values()].slice(0, MAX_LINES);
  const drawnKeys = new Set(drawn.map((e) => e.key));
  const hidden = byKey.size - drawn.length;

  // 橫軸的站名：站與站依里程排，擠在一起（臺北都會區）的站名會疊在一起，所以照畫出來的像素間距挑要標的站（中文直排 11px 字要 14px、英文橫排要 44px）
  const chartMin = en ? 480 : stopIdx.length > 10 ? 640 : 380;
  const total = route.at(-1)!.pos - route[0].pos || 1;
  const gap = en ? 44 : 14;
  const labeled = new Set<number>();
  let lastPx = -Infinity;
  route.forEach((r, i) => {
    const px = ((r.pos - route[0].pos) / total) * (chartMin - 54);
    if (r.stop && px - lastPx >= gap) {
      labeled.add(i);
      lastPx = px;
    }
  });
  const tsStations = route.map((r, i) => ({ short: labeled.has(i) ? (en ? r.name.en.replace(/_.+$/, "").slice(0, 7) : r.name.zh) : "", pos: r.pos }));
  const span = train.end - train.start;
  const ppm = span > 240 ? 2 : 3;
  const evText = (e: AnswerEvent) => `${en ? "about " : "約 "}${hhmm(e.time)}`;
  const sel = selKey ? res.events.find((e) => e.key === selKey) : undefined;

  // 「現在」：查今天、這班車在行駛中 → 接下來 10 分鐘
  const nowMin = now !== null && res.date === today ? minutesSince(res.date, now) : null;
  const running = nowMin !== null && nowMin >= train.start && nowMin <= train.end;
  const soon = running ? res.events.filter((e) => e.time >= nowMin! - 0.5 && e.time <= nowMin! + NEXT_MIN) : [];
  const nextOne = running && soon.length === 0 ? res.events.find((e) => e.time > nowMin!) : undefined;

  const liveNote =
    res.date !== today
      ? en ? "Scheduled times (other dates have no live data)" : "表定時刻（其他日期沒有即時資料）"
      : liveUsed && res.live?.dataTime
        ? en
          ? `Live delays applied (data time ${twClock(res.live.dataTime)}); ${train.delay === undefined ? "this train is not on the live board, so its own times are scheduled" : `this train: ${delayLabel(train.delay, true).toLowerCase()}`}`
          : `已套用即時誤點（資料時間 ${twClock(res.live.dataTime)}）；${train.delay === undefined ? "這班車不在看板上，它自己的時間是表定" : `這班車${delayLabel(train.delay, false)}`}`
        : en ? "Live delays unavailable right now, so these are scheduled times" : "即時誤點暫時抓不到，這是表定時刻";

  return (
    <>
      <AnswerLead tone={lead.tone} sub={`${res.date}・${liveNote}${failed && at > 0 ? (en ? `. Refresh failed; showing ${twClock(at)} data` : `。更新失敗，顯示 ${twClock(at)} 的資料`) : ""}`}>
        {lead.text}
      </AnswerLead>
      <p className="-mt-3 mb-6 text-xs font-light leading-relaxed text-(--muted)">
        {en ? "What is a " : "什麼是"}
        <TermHint term={en ? "crossing" : "交會"}>
          {en ? "Two trains going opposite ways pass each other on the line. On double track it is just the moment the other train flashes past the window; on single track it can only happen at a station." : "兩班反方向的車在同一段軌道上錯身而過，也就是對面那班車從窗外一閃而過的那一刻。單線區間只能在車站會車。"}
        </TermHint>
        {en ? " and " : "、"}
        <TermHint term={en ? "waiting for a faster train" : "待避"}>
          {en ? "A slower train stops in a station to let a faster one go first. The fast train catches up and overtakes it there." : "慢車停在車站，讓後面追上來的快車先通過。"}
        </TermHint>
        {en ? "?" : "？"}
      </p>

      {running && (
        <section className="mb-6 rounded-sm border border-(--accent) p-3">
          <h3 className="text-sm font-light text-(--accent)">{en ? `Now ${hhmm(nowMin!)}: next ${NEXT_MIN} minutes` : `現在 ${hhmm(nowMin!)}：接下來 ${NEXT_MIN} 分鐘`}</h3>
          {soon.length > 0 ? (
            <ul className="mt-1 divide-y divide-(--border)">
              {soon.map((e) => (
                <li key={`${e.time}-${e.other.no}-${e.kind}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2 text-sm font-light">
                  <span className="font-mono text-(--text)">{hhmm(e.time)}</span>
                  <KindPill kind={e.kind} en={en} />
                  <span className="text-(--text)">{where(e, en)}</span>
                  <span className="text-xs text-(--muted)">{en ? `Train ${e.other.no} ${e.other.clsName.en}` : `${e.other.no} 次${e.other.clsName.zh}`}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm font-light text-(--text)">
              {nextOne ? (en ? `Nothing in the next ${NEXT_MIN} minutes. Next: ${hhmm(nextOne.time)}, train ${nextOne.other.no}.` : `${NEXT_MIN} 分鐘內沒有。下一個是 ${hhmm(nextOne.time)}，${nextOne.other.no} 次。`) : en ? "No more crossings on this trip." : "這趟後面沒有了。"}
            </p>
          )}
        </section>
      )}

      {res.events.length > 0 && (
        <>
          <ChartFigure
            title={en ? "Where along the line?" : "交會集中在哪一段"}
            caption={
              en ? (
                <>
                  The line shows the stops of train {train.no}. A diamond marks a stretch where it meets other trains. Tap a station to list only the meetings between that station and the next; tap it again to clear.
                </>
              ) : (
                <>
                  這條線是 {train.no} 次的停靠站，菱形表示那一站到下一站之間有交會或超車。點一站只看那一站到下一站之間的事件，再點一次取消。
                </>
              )
            }
          >
            <RouteStrip
              en={en}
              stations={stripStations}
              marks={marks}
              from={seg ?? undefined}
              to={seg !== null ? Math.min(seg + 1, samples.length - 1) : undefined}
              vertical={!en}
              legend={legend}
              label={en ? `Stops of train ${train.no}; ${res.events.length} events along the way.` : `${train.no} 次的停靠站，沿途 ${res.events.length} 筆事件。`}
              actionLabel={() => (en ? "Show events after: " : "只看這站之後的事件：")}
              onStationClick={(k) => setSeg(seg === k || k >= samples.length - 1 ? null : k)}
            />
          </ChartFigure>

          <ChartFigure
            scroll
            scrollHint={en ? "Scroll sideways to see the whole line" : "往左右滑看完整路線"}
            title={en ? "Who you meet, and when" : "會在什麼時候遇到誰"}
            caption={
              en ? (
                <>
                  Stations left to right (by distance), time runs downward. The dark thick line is train {train.no}; each blue line is another train (dashed = opposite direction). Where two lines cross they meet. Tap a line to follow that train.
                  {hidden > 0 && ` The chart draws ${drawn.length} of ${byKey.size} trains (fast trains first); the list below has all of them.`}
                </>
              ) : (
                <>
                  橫軸是車站（依里程），往下時間越晚。黑色粗線是 {train.no} 次，每條藍線是另一班車（虛線＝反方向），線交叉的地方就是相遇。點一條線看那一班。
                  {hidden > 0 && `圖上畫了 ${byKey.size} 班中的 ${drawn.length} 班（快車優先），下面的清單有全部。`}
                </>
              )
            }
          >
            <TimeSpaceChart
              stations={tsStations}
              trains={[
                { id: "self", label: en ? `Train ${train.no} (yours)` : `${train.no} 次（你搭的）`, points: route.map((r, i) => [i, r.t] as const), self: true },
                ...drawn.map((e) => ({
                  id: e.key,
                  label: en ? `Train ${e.other.no} ${e.other.clsName.en}: ${KIND_LABEL[e.kind].en.toLowerCase()} ${evText(e)}, ${where(e, true)}` : `${e.other.no} 次${e.other.clsName.zh}：${evText(e)} ${where(e, false)}${KIND_LABEL[e.kind].zh}`,
                  points: res.lines[e.key],
                  dashed: e.kind === "cross",
                })),
              ]}
              events={filtered.filter((e) => drawnKeys.has(e.key)).map((e) => ({ pos: e.pos, t: e.time, trainId: e.key }))}
              t0={Math.floor(train.start / 5) * 5 - 5}
              t1={Math.ceil(train.end / 5) * 5 + 5}
              selected={selKey}
              onSelect={(id) => setSelKey(id === selKey || id === "self" ? null : String(id))}
              onActivate={(id) => id !== "self" && onTrain(String(id).replace(/~$/, ""))}
              fmtTime={hhmm}
              verticalLabels={!en}
              pxPerMin={ppm}
              minWidth={chartMin}
              label={en ? `Time-space chart: train ${train.no} and ${drawn.length} trains it meets.` : `時空圖：${train.no} 次與沿途遇到的 ${drawn.length} 班車。`}
            />
            {sel && (
              <p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm font-light text-(--text)">
                <span>
                  {en
                    ? `${evText(sel)}, ${where(sel, true)}: train ${sel.other.no} ${sel.other.clsName.en} to ${sel.other.dest.en}`
                    : `${evText(sel)} ${where(sel, false)}：${sel.other.no} 次${sel.other.clsName.zh}往${sel.other.dest.zh}`}
                </span>
                <button type="button" onClick={() => onTrain(sel.other.no)} className="min-h-11 text-sm text-(--accent) underline underline-offset-4">
                  {en ? "Look up this train" : "改查這班"}
                </button>
                {res.date === today && (
                  <button type="button" onClick={() => goToHash("live", ["train", sel.other.no])} className="min-h-11 text-sm text-(--accent) underline underline-offset-4">
                    {en ? "Where is it now?" : "看這班現在在哪"}
                  </button>
                )}
              </p>
            )}
          </ChartFigure>

          <div className="mt-6 space-y-3">
            <ChoiceGroup
              id="cx-kind"
              label={en ? `Show (${res.events.length} along the way)` : `看哪一種（沿途共 ${res.events.length} 筆）`}
              options={[
                { value: "all" as const, label: en ? "All" : "全部" },
                { value: "cross" as const, label: `${en ? "Crossings" : "交會"} ${counts.cross}` },
                { value: "pass" as const, label: `${en ? "Overtaking" : "超車・待避"} ${counts.overtaken + counts.overtakes}` },
              ]}
              value={kind}
              onChange={setKind}
            />
            <SortBar
              en={en}
              options={[
                { key: "time" as const, label: en ? "Time" : "時間" },
                { key: "class" as const, label: en ? "Train type" : "車種" },
              ]}
              sortKey={sort.key}
              desc={sort.desc}
              onChange={(key, desc) => setSort({ key, desc })}
              descLabel={sort.key === "time" ? (en ? "Latest first" : "晚到早") : en ? "Slow trains first" : "慢車優先"}
              ascLabel={sort.key === "time" ? (en ? "Earliest first" : "早到晚") : en ? "Fast trains first" : "快車優先"}
            />
          </div>
          {seg !== null && (
            <p className="mt-3 flex flex-wrap items-center gap-x-3 text-sm font-light text-(--text)">
              {en ? `Only after ${route[samples[seg]].name.en} (${filtered.length})` : `只看「${route[samples[seg]].name.zh}」之後那一段（${filtered.length} 筆）`}
              <button type="button" onClick={() => setSeg(null)} className="min-h-11 text-sm text-(--accent) underline underline-offset-4">
                {en ? "Show all" : "看全部"}
              </button>
            </p>
          )}
          {sorted.length === 0 ? (
            <p className="mt-4 text-sm font-light text-(--muted)">{en ? "Nothing matches this filter." : "這個篩選沒有項目。"}</p>
          ) : (
            <ResultList<AnswerEvent>
              label={en ? "Crossings and overtaking" : "交會與超車"}
              rows={sorted}
              rowKey={(e) => `${e.time}-${e.other.no}-${e.kind}`}
              initial={8}
              moreLabel={(n) => (en ? `Show ${n} more` : `再顯示 ${n} 筆`)}
              columns={[
                { key: "time", header: en ? "Time" : "時間", primary: true, width: "6rem", cell: (e) => <span className="font-mono text-lg text-(--text) lg:text-base">{hhmm(e.time)}{e.time >= 1440 && <span className="ml-1 text-xs text-(--muted)">{en ? "+1" : "隔日"}</span>}</span> },
                { key: "kind", header: en ? "What" : "事件", bare: true, width: "9rem", cell: (e) => <KindPill kind={e.kind} en={en} /> },
                {
                  key: "where",
                  header: en ? "Where" : "地點",
                  bare: true,
                  width: "minmax(0,1.2fr)",
                  cell: (e) => (
                    <span className="text-sm font-light text-(--text)">
                      {where(e, en)}
                      {e.at && <span className="ml-2 text-xs text-(--muted)">{`${e.xStops ? (en ? "you stop" : "你這班有停") : en ? "you pass" : "你這班通過"}・${e.yStops ? (en ? "they stop" : "對方有停") : en ? "they pass" : "對方通過"}`}</span>}
                    </span>
                  ),
                },
                {
                  key: "train",
                  header: en ? "Other train" : "對方車次",
                  break: true,
                  width: "minmax(0,1.6fr)",
                  cell: (e) => (
                    <span className="inline-flex flex-wrap items-baseline gap-x-2">
                      <TrainButton no={e.other.no} onClick={() => onTrain(e.other.no)} label={en ? ": look up this train" : " 次：改查這班"} />
                      <span className="text-xs font-light text-(--muted)">
                        {en ? `${e.other.clsName.en} to ${e.other.dest.en}` : `${e.other.clsName.zh}往${e.other.dest.zh}`}
                        {liveUsed && e.other.delay !== undefined && e.other.delay > 0 && <span className="ml-2 font-mono">{delayLabel(e.other.delay, en)}</span>}
                        {e.other.ghost && (en ? " · from the previous or next day's timetable" : "・用前一天或後一天的班表近似")}
                      </span>
                    </span>
                  ),
                },
              ]}
            />
          )}
        </>
      )}

      <details className="group mt-6 border-y border-(--border)">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-light text-(--text) [&::-webkit-details-marker]:hidden">
          <span>
            {en ? `Train ${train.no} · ${train.clsName.en} · ${train.stops.length} stops` : `${train.no} 次・${train.clsName.zh}・停靠 ${train.stops.length} 站`}
            <span className="ml-2 text-xs text-(--muted)">{nm(train.origin, en)} {hhmm(train.start)} → {nm(train.dest, en)} {hhmm(train.end)}</span>
          </span>
          <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
        </summary>
        <ol className="grid gap-x-6 pb-4 text-sm font-light sm:grid-cols-2">
          {train.stops.map((s, i) => (
            <li key={i} className="flex min-h-8 items-center justify-between gap-3">
              <span>{nm(s.name, en)}</span>
              <span className="font-mono text-(--muted)">{hhmm(s.dep)}</span>
            </li>
          ))}
        </ol>
      </details>
      <p className="mt-4 text-xs font-light leading-relaxed text-(--muted)">
        {en
          ? `Timetable for ${res.date}, TRA file updated ${res.updated || "unknown"} (Taipei time); compared with ${res.compared} trains.${res.stale ? " TRA's server could not be reached just now, so this is the last copy I fetched." : ""} Worked out from scheduled times, so it is only a guide.`
          : `資料日期 ${res.date}，台鐵檔案更新時間 ${res.updated || "不明"}（台北時間）；比對 ${res.compared} 班車。${res.stale ? "剛剛連不上台鐵，這是我上次抓到的版本。" : ""}依表定時刻推算，僅供參考。`}
      </p>
    </>
  );
}
