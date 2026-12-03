"use client";

import { useEffect, useState } from "react";
import { buildChainage, crossingsFor, positionAt, type CrossEvent } from "@/lib/thsr/crossing";
import { fmtMin, runsOn, type Train } from "@/lib/thsr/overtaking";
import { crossingAnswer } from "@/lib/thsr/answers";
import { DAYS_EN, DAYS_ZH, DIR_LABEL, first, last, STATIONS, TRAINS } from "@/lib/thsr/timetable";
import type { Locale } from "@/lib/i18n/config";
import AnswerLead from "@/components/transport/AnswerLead";
import ChartFigure from "@/components/transport/ChartFigure";
import ChoiceGroup from "@/components/transport/ChoiceGroup";
import QueryLayout from "@/components/transport/QueryLayout";
import ResultList from "@/components/transport/ResultList";
import SortBar from "@/components/transport/SortBar";
import TermHint from "@/components/transport/TermHint";
import TimeSpaceChart from "@/components/transport/TimeSpaceChart";
import TrainButton from "@/components/transport/TrainButton";
import TrainInput from "@/components/transport/TrainInput";
import { useHashSync, writeHash } from "@/components/transport/hash";
import { tsStations } from "@/components/thsr/stations";

// 高鐵交會查詢（2026-12-02；12-03 改交通共用版型 parts/18.md §10）：輸入自己搭的車次 → 一句結論、時空圖（每條線一班車，交叉＝相遇）、
// 沿途事件清單（對向交會、同向被超車／超車，約幾點、在哪裡；點對方車次改查那班）。
// 「現在」：今天、這班車行駛中時，最上面列出接下來 10 分鐘的事件（每 30 秒更新，背景分頁不更新）。依表定時刻推算，誤點會不準（lib/thsr/crossing.ts）。
// 網址 #crossing/<車次>/<星期 0-6>。
const CH = buildChainage(TRAINS);
const WINDOW_MIN = 10;
const KIND = {
  cross: { zh: "交會", en: "Cross", icon: "⇄" },
  passedBy: { zh: "被超車", en: "Passed by", icon: "↤" },
  passes: { zh: "超車", en: "Passes", icon: "↦" },
} as const;
const EXAMPLES = ["803", "612", "1531", "1202"];
const validDay = (d: number) => Number.isInteger(d) && d >= 0 && d < 7;

/** 台灣現在的星期（0＝週一）與分鐘數 */
function taipeiNow(): { day: number; min: number } {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Taipei", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { day: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday")), min: Number(get("hour")) * 60 + Number(get("minute")) };
}

export default function CrossingTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [text, setText] = useState("803");
  const [day, setDay] = useState(2);
  const [now, setNow] = useState<{ day: number; min: number } | null>(null);
  const [sort, setSort] = useState<{ key: "time" | "no"; desc: boolean }>({ key: "time", desc: false });
  const [selected, setSelected] = useState<number | string | null>(null);

  // 載入後用台灣現在的星期當預設（網址有指定星期時下面那個 effect 會蓋過），並每 30 秒更新「現在」（背景分頁不更新）
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "hidden") setNow(taipeiNow());
    };
    const init = setTimeout(() => {
      const n = taipeiNow();
      setNow(n);
      const fromHash = Number(decodeURIComponent(location.hash.slice(1)).split("/")[2]);
      setDay(validDay(fromHash) ? fromHash : n.day);
    }, 0);
    const id = setInterval(tick, 30_000);
    return () => {
      clearTimeout(init);
      clearInterval(id);
    };
  }, []);
  useHashSync("crossing", ([n, d]) => {
    if (/^\d{1,4}$/.test(n ?? "")) setText(n);
    if (d && validDay(Number(d))) setDay(Number(d));
  });

  const setTrain = (v: string, d = day) => {
    setText(v);
    setSelected(null);
    if (v) writeHash("crossing", [v, d]);
  };
  const changeDay = (d: number) => {
    setDay(d);
    setSelected(null);
    if (text) writeHash("crossing", [text, d]);
  };

  const st = (i: number) => (en ? STATIONS[i].en : STATIONS[i].zh);
  const no = Number(text);
  const train: Train | undefined = /^\d{1,4}$/.test(text) ? TRAINS.find((t) => t.no === no) : undefined;
  const runs = train ? runsOn(train, day) : false;
  const running = TRAINS.filter((t) => runsOn(t, day));
  const events: CrossEvent[] = train && runs ? crossingsFor(train, running, CH) : [];
  const sorted = events.toSorted((a, b) => (sort.key === "time" ? a.time - b.time : a.other.no - b.other.no || a.time - b.time) * (sort.desc ? -1 : 1));
  // 查不到或沒開：建議同方向（奇偶相同）、這天有開、號碼最接近的兩班
  const suggest =
    text && (!train || !runs)
      ? running
          .filter((t) => t.no % 2 === no % 2)
          .toSorted((a, b) => Math.abs(a.no - no) - Math.abs(b.no - no))
          .slice(0, 2)
          .map((t) => t.no)
      : [];
  const answer = crossingAnswer(en, text, train, day, runs, events, suggest);

  // 現在模式：今天、這班車正在行駛
  let nowMin = now && now.day === day ? now.min : undefined;
  if (train && nowMin !== undefined && nowMin < first(train)[1] - 60 && last(train)[1] > 1440) nowMin += 1440; // 過午夜的班次
  const inService = train && runs && nowMin !== undefined && nowMin >= first(train)[1] && nowMin <= last(train)[1];
  const soon = inService ? events.filter((e) => e.time >= nowMin! && e.time <= nowMin! + WINDOW_MIN) : [];

  const where = (e: CrossEvent) =>
    e.station !== undefined ? (en ? `at ${st(e.station)}` : `在${st(e.station)}站`) : e.between ? (en ? `between ${st(e.between[0])} and ${st(e.between[1])}` : `${st(e.between[0])}～${st(e.between[1])}之間`) : "";
  const otherInfo = (t: Train) => (en ? `${DIR_LABEL[t.dir].en.toLowerCase()} to ${st(last(t)[0])} · ${t.stops.length} stops` : `${DIR_LABEL[t.dir].zh}往${st(last(t)[0])}・停 ${t.stops.length} 站`);
  const timeText = (e: CrossEvent) => (en ? `~${fmtMin(Math.round(e.time))}` : `約 ${fmtMin(Math.round(e.time))}`);
  const kindPill = (e: CrossEvent) => (
    <span className="inline-flex items-center gap-1 rounded-sm border border-(--border) px-1.5 font-mono text-[11px] leading-5 text-(--muted)">
      <span aria-hidden>{KIND[e.kind].icon}</span>
      {en ? KIND[e.kind].en : KIND[e.kind].zh}
    </span>
  );
  const selEvent = events.find((e) => e.other.no === selected);
  const route = (t: Train) => `${st(first(t)[0])} ${fmtMin(first(t)[1])} → ${st(last(t)[0])} ${fmtMin(last(t)[1])}`;

  const query = (
    <>
      <TrainInput
        id="cx-in"
        label={en ? "The train you are on (on your ticket)" : "你搭的車次（車票上有）"}
        value={text}
        onChange={(v) => setTrain(v)}
        hint={answer.tone === "empty" ? answer.text : train ? route(train) : undefined}
        hintTone={answer.tone === "empty" && text !== "" ? "warn" : "muted"}
        chips={(suggest.length ? suggest.map(String) : EXAMPLES).map((v) => ({ value: v }))}
        chipsLabel={suggest.length ? (en ? "Suggested trains" : "建議的車次") : en ? "Examples" : "範例"}
        describedBy="cx-out"
      />
      <ChoiceGroup id="cx-day" label={en ? "Day (defaults to today, Taipei time)" : "星期幾（預設今天，台灣時間）"} options={DAYS_ZH.map((z, d) => ({ value: d, label: en ? DAYS_EN[d] : z }))} value={day} onChange={changeDay} />
    </>
  );

  return (
    <QueryLayout query={query} requery={train ? (en ? `Train ${train.no} · ${DAYS_EN[day]}` : `${train.no} 次・星期${DAYS_ZH[day]}`) : undefined} requeryLabel={en ? "Change" : "改查詢"}>
      <div id="cx-out" aria-live="polite" className="min-h-60">
        <AnswerLead tone={answer.tone} sub={train && runs ? (en ? `${DAYS_EN[day]} · scheduled times` : `星期${DAYS_ZH[day]}・表定時刻`) : undefined}>
          {answer.text}
        </AnswerLead>
        {train && runs && (
          <>
            <p className="-mt-3 mb-6 text-xs font-light text-(--muted)">
              {en ? "What is a " : "什麼是"}
              <TermHint term={en ? "crossing" : "交會"}>
                {en
                  ? "Two trains going opposite ways pass each other on the line. On THSR they use separate tracks, so it is just the moment the other train flashes past the window."
                  : "兩班反方向的車在路線上錯身而過。高鐵上下行各走各的軌道，所以就是對面那班車從窗外一閃而過的那一刻。"}
              </TermHint>
              {en ? "?" : "？"}
            </p>
            {inService && (
              <div className="mb-6 rounded-sm border border-(--accent) p-3">
                <p className="text-sm font-light text-(--accent)">{en ? `Now (${fmtMin(nowMin!)}): next ${WINDOW_MIN} minutes` : `現在 ${fmtMin(nowMin!)}：接下來 ${WINDOW_MIN} 分鐘`}</p>
                {soon.length === 0 ? (
                  <p className="mt-1 text-sm font-light text-(--text)">{en ? "No crossings or overtaking scheduled." : "表定沒有交會或超車。"}</p>
                ) : (
                  <ul className="mt-1 divide-y divide-(--border)">
                    {soon.map((e) => (
                      <li key={`${e.kind}-${e.other.no}`} className="flex flex-wrap items-baseline gap-x-3 py-2 text-sm font-light">
                        <span className="font-mono text-(--text)">{timeText(e)}</span>
                        {kindPill(e)}
                        <span className="text-(--text)">{where(e)}</span>
                        <span className="text-xs text-(--muted)">{en ? `Train ${e.other.no}` : `${e.other.no} 次`}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {events.length > 0 && (
              <ChartFigure
                title={en ? "Who you meet, and where" : "會在哪裡遇到誰"}
                caption={
                  en ? (
                    <>Stations left to right (Nangang to Zuoying), time runs downward. The dark thick line is train {train.no}; each blue line is another train (dashed = opposite direction). A dot where lines cross is a meeting. Tap a line to see that train.</>
                  ) : (
                    <>橫軸是車站（左邊南港、右邊左營），往下時間越晚。黑色粗線是 {train.no} 次，每條藍線是另一班車（虛線＝反方向）。線交叉的圓點就是相遇的時間與位置。點一條線看那一班。</>
                  )
                }
              >
                <TimeSpaceChart
                  stations={tsStations(en, CH)}
                  trains={[
                    { id: train.no, label: en ? `Train ${train.no} (yours)` : `${train.no} 次（你搭的）`, points: train.stops, self: true },
                    ...events.map((e) => ({
                      id: e.other.no,
                      label: en ? `Train ${e.other.no}, ${KIND[e.kind].en.toLowerCase()} ${timeText(e)} ${where(e)}` : `${e.other.no} 次・${KIND[e.kind].zh} ${timeText(e)} ${where(e)}`,
                      points: e.other.stops,
                      dashed: e.other.dir !== train.dir,
                    })),
                  ]}
                  events={events.map((e) => ({ pos: positionAt(train, e.time, CH) ?? 0, t: e.time, trainId: e.other.no }))}
                  t0={Math.floor(first(train)[1] / 5) * 5 - 5}
                  t1={Math.ceil(last(train)[1] / 5) * 5 + 5}
                  selected={selected}
                  onSelect={(id) => setSelected(id === selected ? null : id)}
                  onActivate={(id) => id !== train.no && setTrain(String(id))}
                  fmtTime={fmtMin}
                  verticalLabels={!en}
                  label={en ? `Time-space chart: train ${train.no} and ${events.length} trains it meets.` : `時空圖：${train.no} 次與沿途遇到的 ${events.length} 班車。`}
                />
                {selEvent && (
                  <p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm font-light text-(--text)">
                    <span>
                      {en
                        ? `${timeText(selEvent)} ${KIND[selEvent.kind].en.toLowerCase()} ${where(selEvent)}: train ${selEvent.other.no}, ${otherInfo(selEvent.other)}`
                        : `${timeText(selEvent)} ${where(selEvent)}${KIND[selEvent.kind].zh}：${selEvent.other.no} 次・${otherInfo(selEvent.other)}`}
                    </span>
                    <button type="button" onClick={() => setTrain(String(selEvent.other.no))} className="min-h-11 text-sm text-(--accent) underline underline-offset-4">
                      {en ? "Look up this train" : "改查這班"}
                    </button>
                  </p>
                )}
              </ChartFigure>
            )}
            <p className="mt-6 text-sm font-light text-(--text)">
              {en ? `${events.length} events along the way` : `沿途共 ${events.length} 筆`}
              {en ? ` (${events.filter((e) => e.kind === "cross").length} crossings)` : `（交會 ${events.filter((e) => e.kind === "cross").length} 次）`}
            </p>
            {events.length > 0 && (
              <>
                <div className="mt-2">
                  <SortBar
                    en={en}
                    options={[{ key: "time", label: en ? "Time" : "時間" }, { key: "no", label: en ? "Train no." : "對方車次" }]}
                    sortKey={sort.key}
                    desc={sort.desc}
                    onChange={(key, desc) => setSort({ key, desc })}
                    descLabel={sort.key === "time" ? (en ? "Latest first" : "晚到早") : undefined}
                    ascLabel={sort.key === "time" ? (en ? "Earliest first" : "早到晚") : undefined}
                  />
                </div>
                <ResultList
                  label={en ? "Crossings and overtaking" : "交會與超車"}
                  rows={sorted}
                  rowKey={(e) => `${e.kind}-${e.other.no}`}
                  initial={10}
                  moreLabel={(n) => (en ? `Show ${n} more` : `再顯示 ${n} 筆`)}
                  columns={[
                    { key: "time", header: en ? "Time" : "時間", primary: true, width: "6.5rem", cell: (e) => <span className="font-mono text-lg text-(--text) lg:text-base">{timeText(e)}</span> },
                    { key: "kind", header: en ? "What" : "事件", bare: true, width: "6.5rem", cell: kindPill },
                    { key: "where", header: en ? "Where" : "地點", bare: true, width: "minmax(0,1.2fr)", cell: (e) => <span className="text-sm font-light text-(--text)">{where(e)}</span> },
                    {
                      key: "train",
                      header: en ? "Train" : "對方車次",
                      break: true,
                      width: "minmax(0,1.6fr)",
                      cell: (e) => (
                        <span className="inline-flex flex-wrap items-baseline gap-x-2">
                          <TrainButton no={e.other.no} onClick={() => setTrain(String(e.other.no))} label={en ? ": look up this train" : " 次：改查這班"} />
                          <span className="text-xs font-light text-(--muted)">{otherInfo(e.other)}</span>
                        </span>
                      ),
                    },
                  ]}
                />
              </>
            )}
          </>
        )}
        <p className="mt-4 text-xs font-light leading-relaxed text-(--muted)">{en ? "Worked out from scheduled times; accurate only if the trains run on time. For reference only." : "依表定時刻推算，誤點時會不準，僅供參考。"}</p>
      </div>
    </QueryLayout>
  );
}
