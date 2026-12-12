"use client";

import { useRef, useState } from "react";
import { twClock } from "@/shared/format";
import { bucketCounts, bucketOf, DELAY_BUCKETS, delayLabel, delayTone, hhmm, liveListLead, liveStationLead, liveTrainLead, statusText, type BucketKey, type Lead } from "@/features/tra/lib/lead";
import type { BoardRow, RunningTrain } from "@/features/tra/lib/live-answer";
import type { LiveListResp, LiveStationResp, LiveTrainResp } from "@/features/tra/lib/live-types";
import type { Locale } from "@/shared/i18n/config";
import { TDX_SOURCE } from "@/shared/tdx/attribution";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import AnswerLead from "@/shared/transport/AnswerLead";
import ChartFigure from "@/shared/transport/ChartFigure";
import ChoiceGroup from "@/shared/transport/ChoiceGroup";
import CompareBars from "@/shared/transport/CompareBars";
import QueryLayout from "@/shared/transport/QueryLayout";
import ResultList from "@/shared/transport/ResultList";
import RouteTimeline, { type TimelineRow } from "@/shared/transport/RouteTimeline";
import SortBar from "@/shared/transport/SortBar";
import StationPicker from "@/shared/transport/StationPicker";
import StatusPill from "@/shared/transport/StatusPill";
import TermHint from "@/shared/transport/TermHint";
import TrainButton from "@/shared/transport/TrainButton";
import TrainInput from "@/shared/transport/TrainInput";
import { tdxSavingNote } from "@/shared/tdx/saving";
import { useHashSync, writeHash } from "@/shared/transport/hash";
import { codeOfName, nm, PICK_STATIONS, PICK_STATIONS_EN, stationCode, useDebounced, useFetched, useVisible, validStation } from "@/features/tra/components/shared";

// 台鐵即時誤點（2026-12-03 改交通共用版型 parts/18.md §10；原本是 TraLive.tsx）。三種看法：全線概況（預設，不用輸入）、一班車、一個車站。
// 資料在伺服器（/api/tra/live：TDX TrainLiveBoard 快取 3 分鐘＋今天班表），這支每 3 分鐘重抓一次（背景分頁、沒選中的分頁不抓）。
// 預計時間＝表定＋目前誤點分鐘（推算：趕點、再延誤都沒反映）。網址 #live/list、#live/train/<車次>、#live/station/<站號>。
type View = "list" | "train" | "station";
const EXAMPLES = ["111", "408", "3132"];
const DEFAULT_STATION = 1000; // 臺北
const SLOT_MIN = 15;
const LIST_URL = "/api/tra/live";

const ERR_LEAD: Record<string, { zh: string; en: string; tone: Lead["tone"] }> = {
  "bad-train": { zh: "車次要 1～4 位數字。", en: "A train number is 1 to 4 digits.", tone: "empty" },
  "no-train": { zh: "今天的時刻表裡沒有這班車（沒開、或車次打錯了）。", en: "That train is not in today's timetable (not running today, or a typo).", tone: "empty" },
  "bad-station": { zh: "找不到這個車站。", en: "Station not found.", tone: "empty" },
  unavailable: { zh: "今天的班表暫時抓不到。", en: "Today's timetable could not be loaded.", tone: "error" },
  network: { zh: "連不上伺服器。", en: "Could not reach the server.", tone: "error" },
};

function DelayPill({ d, en }: { d: number | undefined; en: boolean }) {
  return <StatusPill tone={delayTone(d)}>{delayLabel(d, en)}</StatusPill>;
}

/** 資料時間＋來源（結論句下面那一行）；抓不到最新的時候說明這是上次的 */
function Stamp({ meta, en, failed, at }: { meta: { live: boolean; dataTime: number | null; stale: boolean }; en: boolean; failed: boolean; at: number }) {
  const t = meta.dataTime ? twClock(meta.dataTime) : null;
  return (
    <>
      {t ? (en ? `Live data time ${t} (Taipei)` : `即時資料時間 ${t}（台北時間）`) : en ? "No live data, scheduled times only" : "沒有即時資料，只有表定時間"}
      {tdxSavingNote(en) ? ` · ${tdxSavingNote(en)} · ` : en ? " · refreshed every 3 minutes · " : "・每 3 分鐘自動更新・"}
      {en ? "source: " : "來源："}
      <a href={TDX_SOURCE.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">
        {en ? "MOTC TDX" : "交通部 TDX"}
      </a>
      {meta.stale && (en ? ". TDX could not be reached just now, so this is the last copy" : "。剛剛連不上 TDX，這是上次抓到的")}
      {failed && at > 0 && (en ? `. Refresh failed; showing data from ${twClock(at)}` : `。更新失敗，顯示的是 ${twClock(at)} 抓到的資料`)}
    </>
  );
}

/** initial：伺服器先算好的全線概況（TraView 的 Suspense 裡；at＝伺服器算的時間）。沒有就跟以前一樣，水合後自己抓 */
export default function LiveTool({ locale = "zh-Hant", initial }: { locale?: Locale; initial?: { data: LiveListResp; at: number } }) {
  const en = locale === "en";
  const root = useRef<HTMLDivElement>(null);
  const visible = useVisible(root);
  const [view, setView] = useState<View>("list");
  const [no, setNo] = useState("");
  const [station, setStation] = useState(DEFAULT_STATION);
  const stations = en ? PICK_STATIONS_EN : PICK_STATIONS;

  // 網址 → 狀態（載入、上一頁、別的分頁跳過來）
  useHashSync("live", ([v, a]) => {
    if (v === "train" && /^\d{1,4}$/.test(a ?? "")) {
      setView("train");
      setNo(a);
    } else if (v === "station" && validStation(Number(a))) {
      setView("station");
      setStation(Number(a));
    } else if (v === "list") setView("list");
  });
  const pickView = (v: View) => {
    setView(v);
    writeHash("live", v === "train" ? [v, ...(no ? [no] : [])] : v === "station" ? [v, stationCode(station)] : [v]);
  };
  const openTrain = (n: string) => {
    setNo(n);
    setView("train");
    writeHash("live", ["train", n]);
  };
  const openStation = (v: number) => {
    setStation(v);
    setView("station");
    writeHash("live", ["station", stationCode(v)]);
  };

  const dno = useDebounced(no);
  const trainOk = /^\d{1,4}$/.test(dno) && dno === no;
  const url = view === "list" ? LIST_URL : view === "train" ? (trainOk ? `/api/tra/live?train=${dno}` : null) : `/api/tra/live?station=${stationCode(station)}`;
  const f = useFetched<LiveListResp | LiveTrainResp | LiveStationResp>(url, visible, undefined, initial && { url: LIST_URL, ...initial });

  const stName = (v: number): string => stations.find((s) => s.value === v)?.name ?? "";
  const requery = view === "list" ? (en ? "Whole network" : "全線概況") : view === "train" ? (no ? (en ? `Train ${no}` : `${no} 次`) : undefined) : en ? stName(station) : `${stName(station)}站`;

  const query = (
    <>
      <ChoiceGroup
        id="lv-view"
        label={en ? "What to look at" : "看什麼"}
        options={[
          { value: "list" as const, label: en ? "Network" : "全線概況" },
          { value: "train" as const, label: en ? "One train" : "一班車" },
          { value: "station" as const, label: en ? "One station" : "一個車站" },
        ]}
        value={view}
        onChange={pickView}
      />
      {view === "train" && (
        <TrainInput
          id="lv-no"
          label={en ? "Train number (on your ticket)" : "車次（車票上有）"}
          value={no}
          onChange={(v) => {
            setNo(v);
            if (v) writeHash("live", ["train", v]);
          }}
          chips={EXAMPLES.map((v) => ({ value: v }))}
          chipsLabel={en ? "Examples" : "範例"}
          describedBy="lv-out"
        />
      )}
      {view === "station" && <StationPicker id="lv-st" label={en ? "Station" : "車站"} stations={stations} value={station} onChange={openStation} en={en} />}
      {view === "list" && <p className="text-xs font-light leading-relaxed text-(--muted)">{en ? "Nothing to type: this is every train on the network right now. Tap a train number in the list to follow that train." : "不用輸入：這是全線現在在跑的每一班車。點清單裡的車次看那一班；想看某一站的看板，點上面的「一個車站」。"}</p>}
    </>
  );

  let body: React.ReactNode;
  if (url === null) {
    body = <AnswerLead tone="empty">{en ? "Type the train number on your ticket, for example 111." : "輸入車票上的車次，例如 111。"}</AnswerLead>;
  } else if (f.loading || (!visible && !f.data)) {
    body = <LoadingBlock label={en ? "Loading…" : "讀取中…"} minHeight={320} />;
  } else if (!f.data) {
    const e = ERR_LEAD[f.err ?? "network"] ?? ERR_LEAD.network;
    body = (
      <div>
        <AnswerLead tone={e.tone === "empty" ? "empty" : "error"}>{en ? e.en : e.zh}</AnswerLead>
        {e.tone === "error" && (
          <button type="button" onClick={f.reload} className="min-h-11 rounded-sm border border-(--accent) px-5 text-sm font-light text-(--accent)">
            {en ? "Try again" : "重試"}
          </button>
        )}
      </div>
    );
  } else if (view === "list") {
    body = <ListResult r={f.data as LiveListResp} en={en} onTrain={openTrain} failed={!!f.err} at={f.at} reload={f.reload} />;
  } else if (view === "train") {
    body = <TrainResult r={f.data as LiveTrainResp} en={en} onStation={(code) => openStation(Number(code))} failed={!!f.err} at={f.at} />;
  } else {
    body = <StationResult r={f.data as LiveStationResp} en={en} onTrain={openTrain} failed={!!f.err} at={f.at} />;
  }

  return (
    <div ref={root}>
      <QueryLayout query={query} requery={requery} requeryLabel={en ? "Change" : "改查詢"}>
        <div id="lv-out" aria-live="polite" className="min-h-80">
          {body}
        </div>
      </QueryLayout>
    </div>
  );
}

// ── 全線概況 ─────────────────────────────────────────────────────────────────────────────
type ListSort = "delay" | "no" | "class";
function ListResult({ r, en, onTrain, failed, at, reload }: { r: LiveListResp; en: boolean; onTrain: (no: string) => void; failed: boolean; at: number; reload: () => void }) {
  const [sort, setSort] = useState<{ key: ListSort; desc: boolean }>({ key: "delay", desc: true });
  const [bucket, setBucket] = useState<BucketKey | null>(null);
  const lead = liveListLead(en, r.trains, r.live);
  const counts = bucketCounts(r.trains);
  const list = r.trains
    .filter((t) => !bucket || bucketOf(t.delay) === bucket)
    .toSorted((a, b) => (sort.key === "delay" ? a.delay - b.delay || Number(a.no) - Number(b.no) : sort.key === "class" ? a.rank - b.rank || Number(a.no) - Number(b.no) : Number(a.no) - Number(b.no)) * (sort.desc ? -1 : 1));
  const picked = bucket ? DELAY_BUCKETS.find((b) => b.key === bucket)! : null;

  return (
    <>
      <AnswerLead tone={lead.tone} sub={<Stamp meta={r} en={en} failed={failed} at={at} />}>
        {lead.text}
      </AnswerLead>
      {!r.live && (
        <button type="button" onClick={reload} className="mb-6 min-h-11 rounded-sm border border-(--accent) px-5 text-sm font-light text-(--accent)">
          {en ? "Try again" : "重試"}
        </button>
      )}
      {r.trains.length > 0 && (
        <>
          <ChartFigure
            title={en ? "How late are the trains?" : "誤點的班次有多少"}
            caption={
              en ? (
                <>
                  Each bar counts the trains in one delay range. Tap a bar to list only those trains. Delay is minutes behind the schedule;{" "}
                  <TermHint term="on time">TDX reports a delay of 0 minutes. A train 1 to 5 minutes late is still counted as a small delay.</TermHint>.
                </>
              ) : (
                <>
                  每條長條是一種誤點程度的班數，點一條就只列那一組。誤點是比表定晚幾分鐘；
                  <TermHint term="準點">TDX 回報誤點 0 分。晚 1～5 分算小誤點，超過 5 分算大誤點。</TermHint>
                  。
                </>
              )
            }
          >
            <CompareBars
              label={en ? "Number of trains by delay" : "各誤點程度的班數"}
              items={DELAY_BUCKETS.map((b) => ({ key: b.key, label: en ? b.en : b.zh, value: counts[b.key], display: en ? `${counts[b.key]}` : `${counts[b.key]} 班` }))}
              selected={bucket}
              onSelect={(k) => setBucket((cur) => (cur === k ? null : (k as BucketKey)))}
            />
          </ChartFigure>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
            <SortBar
              en={en}
              options={[
                { key: "delay" as const, label: en ? "Delay" : "誤點" },
                { key: "no" as const, label: en ? "Number" : "車次" },
                { key: "class" as const, label: en ? "Type" : "車種" },
              ]}
              sortKey={sort.key}
              desc={sort.desc}
              onChange={(key, desc) => setSort({ key, desc })}
              descLabel={sort.key === "delay" ? (en ? "Most late first" : "晚最多在前") : undefined}
              ascLabel={sort.key === "delay" ? (en ? "Least late first" : "晚最少在前") : undefined}
            />
          </div>
          {picked && (
            <p className="mt-3 flex flex-wrap items-center gap-x-3 text-sm font-light text-(--text)">
              {en ? `Showing only: ${picked.en} (${list.length})` : `只列：${picked.zh}（${list.length} 班）`}
              <button type="button" onClick={() => setBucket(null)} className="min-h-11 text-sm text-(--accent) underline underline-offset-4">
                {en ? "Show all" : "看全部"}
              </button>
            </p>
          )}
          <ResultList<RunningTrain>
            label={en ? "Trains running now" : "現在在跑的列車"}
            rows={list}
            rowKey={(t) => t.no}
            initial={8}
            moreLabel={(n) => (en ? `Show ${n} more` : `再顯示 ${n} 班`)}
            columns={[
              { key: "no", header: en ? "Train" : "車次", primary: true, width: "5rem", cell: (t) => <TrainButton no={t.no} onClick={() => onTrain(t.no)} label={en ? ": follow this train" : " 次：看這班車"} /> },
              { key: "type", header: en ? "Type, to" : "車種・開往", bare: true, width: "minmax(0,1.2fr)", cell: (t) => <span className="text-sm font-light text-(--text)">{en ? `${t.clsName.en} to ${t.dest.en}` : `${t.clsName.zh}・往${t.dest.zh}`}</span> },
              { key: "at", header: en ? "Now" : "目前位置", bare: true, break: true, width: "minmax(0,1fr)", cell: (t) => <span className="text-xs font-light text-(--muted)">{statusText(t.status, t.at, en)}</span> },
              { key: "delay", header: en ? "Status" : "狀態", bare: true, width: "8.5rem", align: "right", cell: (t) => <DelayPill d={t.delay} en={en} /> },
            ]}
          />
        </>
      )}
    </>
  );
}

// ── 一班車 ───────────────────────────────────────────────────────────────────────────────
function TrainResult({ r, en, onStation, failed, at }: { r: LiveTrainResp; en: boolean; onStation: (code: string) => void; failed: boolean; at: number }) {
  const lead = liveTrainLead(en, r);
  const stops = r.stops;
  const nPassed = stops.filter((s) => s.passed).length;
  const here = r.running ? Math.max(0, nPassed - 1) : -1;
  const delay = r.running?.delay;
  const row = (s: (typeof stops)[number], i: number): TimelineRow => {
    const code = codeOfName(s.name);
    const changed = Math.round(s.est) !== Math.round(s.sched);
    return {
      key: i,
      station: nm(s.name, en),
      time: hhmm(s.est),
      stopped: true,
      end: i === 0 ? "from" : i === stops.length - 1 ? "to" : undefined,
      mark: i === here ? "here" : undefined,
      note: (
        <span className="flex flex-wrap items-center gap-x-3">
          {changed && <span>{en ? `Scheduled ${hhmm(s.sched)}` : `表定 ${hhmm(s.sched)}`}</span>}
          {i === here && <span className="text-(--text)">{en ? "Train is here" : "車在這一帶"}</span>}
          {s.passed && i !== here && <span>{en ? "Passed" : "已過"}</span>}
          {code && (
            <button type="button" onClick={() => onStation(code)} className="inline-flex min-h-11 items-center text-(--accent) underline underline-offset-4">
              {en ? "Trains at this station" : "看這站的車"}
            </button>
          )}
        </span>
      ),
    };
  };
  const rows = stops.map(row);
  const upcoming = rows.slice(Math.max(0, here));
  return (
    <>
      <AnswerLead tone={lead.tone} sub={<Stamp meta={r} en={en} failed={failed} at={at} />}>
        {lead.text}
      </AnswerLead>
      {r.running && (
        <p className="-mt-3 mb-6">
          <DelayPill d={delay} en={en} />
        </p>
      )}
      <ChartFigure
        title={en ? "Progress along the run" : "行進到哪了"}
        caption={
          en ? (
            <>
              The bar shows how many of the {stops.length} stops the train has passed ({nPassed} so far). Estimated time = scheduled time + the train&apos;s current delay; <TermHint term="estimate">It is a projection: if the driver makes up time or the delay grows, the real time will differ.</TermHint>.
            </>
          ) : (
            <>
              長條是 {stops.length} 個停靠站已經過幾站（目前 {nPassed} 站）。預計時間＝表定時間＋這班車目前的誤點分鐘；
              <TermHint term="預計">這是推算：駕駛趕點或再延誤，實際時間會不一樣。</TermHint>
              。
            </>
          )
        }
      >
        <div role="img" aria-label={en ? `${nPassed} of ${stops.length} stops passed` : `${stops.length} 站已過 ${nPassed} 站`}>
          <div className="h-2 rounded-sm bg-(--surface)">
            <div className="h-full rounded-sm bg-(--accent)" style={{ width: `${stops.length ? (nPassed / stops.length) * 100 : 0}%` }} />
          </div>
          <p className="mt-1.5 flex justify-between gap-4 text-xs font-light text-(--muted)">
            <span>{stops[0] ? nm(stops[0].name, en) : ""}</span>
            <span>{stops.at(-1) ? nm(stops.at(-1)!.name, en) : ""}</span>
          </p>
        </div>
      </ChartFigure>
      <h3 className="mb-3 text-sm font-normal text-(--text)">{r.running ? (en ? "Next stops" : "接下來的站") : en ? "Scheduled stops" : "表定停靠站"}</h3>
      <RouteTimeline rows={upcoming.slice(0, 6)} label={en ? "Next stops" : "接下來的停靠站"} />
      {rows.length > 6 && (
        <details className="group mt-3 border-y border-(--border)">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-light text-(--text) [&::-webkit-details-marker]:hidden">
            <span>{en ? `All ${rows.length} stops` : `看完整沿途（${rows.length} 站）`}</span>
            <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
          </summary>
          <div className="pb-4">
            <RouteTimeline rows={rows} label={en ? "All stops" : "完整沿途"} />
          </div>
        </details>
      )}
    </>
  );
}

// ── 一個車站 ─────────────────────────────────────────────────────────────────────────────
type RowSort = "time" | "delay" | "class";
function StationResult({ r, en, onTrain, failed, at }: { r: LiveStationResp; en: boolean; onTrain: (no: string) => void; failed: boolean; at: number }) {
  const [sort, setSort] = useState<{ key: RowSort; desc: boolean }>({ key: "time", desc: false });
  const [slot, setSlot] = useState<number | null>(null);
  const lead = liveStationLead(en, r.station, r.rows, r.live);
  const slotOf = (x: BoardRow) => Math.max(0, Math.min(5, Math.floor((x.est - r.nowMin) / SLOT_MIN)));
  const slots = Array.from({ length: 6 }, (_, i) => ({ i, n: r.rows.filter((x) => slotOf(x) === i).length }));
  const rows = r.rows
    .filter((x) => slot === null || slotOf(x) === slot)
    .toSorted((a, b) => (sort.key === "delay" ? (b.delay ?? -1) - (a.delay ?? -1) || a.est - b.est : sort.key === "class" ? a.rank - b.rank || a.est - b.est : a.est - b.est) * (sort.desc ? -1 : 1));
  const slotLabel = (i: number) => (en ? `${i * SLOT_MIN}–${(i + 1) * SLOT_MIN} min from now` : `${i * SLOT_MIN}～${(i + 1) * SLOT_MIN} 分鐘後`);
  return (
    <>
      <AnswerLead tone={lead.tone} sub={<Stamp meta={r} en={en} failed={failed} at={at} />}>
        {lead.text}
      </AnswerLead>
      {r.rows.length > 0 && (
        <>
          <ChartFigure
            title={en ? "How busy is the next 90 minutes?" : "接下來 90 分鐘有多密"}
            caption={en ? "Each bar counts the trains due in a 15-minute slot, by estimated time (schedule plus current delay). Tap a bar to list only that slot." : "每條長條是一個 15 分鐘的時段裡預計停靠的班數（表定加目前誤點）。點一條只列那個時段。"}
          >
            <CompareBars
              label={en ? "Trains per 15 minutes" : "每 15 分鐘的班數"}
              items={slots.map((s) => ({ key: s.i, label: slotLabel(s.i), value: s.n, display: en ? `${s.n}` : `${s.n} 班` }))}
              selected={slot}
              onSelect={(k) => setSlot((cur) => (cur === k ? null : Number(k)))}
            />
          </ChartFigure>
          <SortBar
            en={en}
            options={[
              { key: "time" as const, label: en ? "Time" : "時間" },
              { key: "delay" as const, label: en ? "Delay" : "誤點" },
              { key: "class" as const, label: en ? "Type" : "車種" },
            ]}
            sortKey={sort.key}
            desc={sort.desc}
            onChange={(key, desc) => setSort({ key, desc })}
            descLabel={sort.key === "time" ? (en ? "Latest first" : "晚到早") : sort.key === "delay" ? (en ? "Most late first" : "晚最多在前") : undefined}
            ascLabel={sort.key === "time" ? (en ? "Earliest first" : "早到晚") : sort.key === "delay" ? (en ? "Least late first" : "晚最少在前") : undefined}
          />
          {slot !== null && (
            <p className="mt-3 flex flex-wrap items-center gap-x-3 text-sm font-light text-(--text)">
              {en ? `Showing only: ${slotLabel(slot)} (${rows.length})` : `只列：${slotLabel(slot)}（${rows.length} 班）`}
              <button type="button" onClick={() => setSlot(null)} className="min-h-11 text-sm text-(--accent) underline underline-offset-4">
                {en ? "Show all" : "看全部"}
              </button>
            </p>
          )}
          <ResultList<BoardRow>
            label={en ? "Trains due" : "接下來的列車"}
            rows={rows}
            rowKey={(x) => x.no}
            initial={8}
            moreLabel={(n) => (en ? `Show ${n} more` : `再顯示 ${n} 班`)}
            columns={[
              {
                key: "time",
                header: en ? "Time" : "預計",
                primary: true,
                width: "6rem",
                cell: (x) => (
                  <span className="font-mono text-lg text-(--text) lg:text-base">
                    {hhmm(x.est)}
                    {Math.round(x.est) !== Math.round(x.sched) && <span className="ml-2 text-xs text-(--muted) line-through">{hhmm(x.sched)}</span>}
                  </span>
                ),
              },
              { key: "train", header: en ? "Train" : "車次", bare: true, width: "6rem", cell: (x) => <TrainButton no={x.no} onClick={() => onTrain(x.no)} label={en ? ": follow this train" : " 次：看這班車"} /> },
              { key: "to", header: en ? "Type, to" : "車種・開往", bare: true, width: "minmax(0,1.4fr)", cell: (x) => <span className="text-sm font-light text-(--text)">{en ? `${x.clsName.en}${x.terminal ? ", ends here" : ` to ${x.dest.en}`}` : `${x.clsName.zh}・${x.terminal ? "終點（只下車）" : `往${x.dest.zh}`}`}</span> },
              { key: "delay", header: en ? "Status" : "狀態", bare: true, width: "8.5rem", align: "right", cell: (x) => <DelayPill d={x.delay} en={en} /> },
            ]}
          />
        </>
      )}
    </>
  );
}
