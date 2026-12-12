"use client";

import { useState } from "react";
import { useJson } from "@/shared/client/hooks";
import { fmtMin } from "@/features/thsr/lib/overtaking";
import { seatsAnswer } from "@/features/thsr/lib/answers";
import { STATION_IDS, type SeatRow, type SeatStatus } from "@/features/thsr/lib/seats";
import { STATIONS, TRAINS } from "@/features/thsr/lib/timetable";
import { TDX_SOURCE } from "@/shared/tdx/attribution";
import { tdxSavingNote } from "@/shared/tdx/saving";
import type { Locale } from "@/shared/i18n/config";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import AnswerLead from "@/shared/transport/AnswerLead";
import ChartFigure from "@/shared/transport/ChartFigure";
import QueryLayout from "@/shared/transport/QueryLayout";
import ResultList from "@/shared/transport/ResultList";
import RouteStrip from "@/shared/transport/RouteStrip";
import SortBar from "@/shared/transport/SortBar";
import { StationPair } from "@/shared/transport/StationPicker";
import StatusPill, { PILL_ICON, type PillTone } from "@/shared/transport/StatusPill";
import TermHint from "@/shared/transport/TermHint";
import TrainButton from "@/shared/transport/TrainButton";
import { goToHash, useHashSync, writeHash } from "@/shared/transport/hash";
import { codeLegend, diagramStations, pickStations } from "@/features/thsr/components/stations";
import { scrollBehavior } from "@/shared/client/motion";

// 高鐵剩餘座位（2026-12-03；同日改成交通共用版型 parts/18.md §10）：選起訖站 → 官方（TDX）回報的各班標準／商務車廂還有沒有位。
// 資料由 /api/thsr/seats 伺服器端抓、快取 3 分鐘；這頁不輪詢（換站或按重試才重抓）。
// 只反映「現在」開放訂位的班次，沒有日期欄位、沒有自由座；沒列出的班次＝官方沒回資料，不代表客滿。
// 網址：#seats/<起站序>/<訖站序>（例 #seats/1/11），重新整理、分享都還原。
interface Answer {
  updated: string;
  stale: boolean;
  trains: SeatRow[];
}
const isAnswer = (x: unknown): x is Answer => {
  if (typeof x !== "object" || x === null) return false;
  const a = x as { updated?: unknown; trains?: unknown };
  return typeof a.updated === "string" && Array.isArray(a.trains);
};
const TONE: Record<SeatStatus, PillTone> = { O: "ok", L: "limited", X: "bad" };
const LABEL: Record<SeatStatus, { zh: string; en: string }> = {
  O: { zh: "尚有座位", en: "Available" },
  L: { zh: "座位有限", en: "Limited" },
  X: { zh: "已無座位", en: "Full" },
};
const hm = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const valid = (n: number) => Number.isInteger(n) && n >= 0 && n < STATIONS.length;

export default function SeatsTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(11);
  const [sort, setSort] = useState<{ key: "time" | "no"; desc: boolean }>({ key: "time", desc: false });
  const [tries, setTries] = useState(0);
  const [focusNo, setFocusNo] = useState<number | null>(null);
  const st = (i: number) => (en ? STATIONS[i].en : STATIONS[i].zh);

  // 網址 → 狀態（載入、上一頁、別的分頁跳過來）
  useHashSync("seats", ([a, b]) => {
    const pf = Number(a);
    const pt = Number(b);
    if (valid(pf) && valid(pt)) {
      setFrom(pf);
      setTo(pt);
    }
  });
  const choose = (f: number, t: number) => {
    setFrom(f);
    setTo(t);
    writeHash("seats", [f, t]);
  };

  const data = useJson<Answer>(`/api/thsr/seats?from=${STATION_IDS[from]}&to=${STATION_IDS[to]}&r=${tries}`, undefined, isAnswer);
  const rows =
    data && data !== "error"
      ? data.trains
          .map((r) => {
            const arr = TRAINS.find((x) => x.no === r.no)?.stops.find((s) => s[0] === to)?.[1];
            const m = arr === undefined ? undefined : arr - hm(r.dep);
            return { ...r, arr, dur: m !== undefined && m > 0 && m <= 180 ? m : undefined };
          })
          .toSorted((a, b) => (sort.key === "time" ? hm(a.dep) - hm(b.dep) || a.no - b.no : a.no - b.no) * (sort.desc ? -1 : 1))
      : [];
  const byTime = rows.toSorted((a, b) => hm(a.dep) - hm(b.dep));
  const dur = (m: number) => (en ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${Math.floor(m / 60)} 小時 ${m % 60} 分`);
  const seatText = (s: SeatStatus) => (en ? LABEL[s].en : LABEL[s].zh);

  const query = (
    <>
      <StationPair
        ids={["seat-from", "seat-to"]}
        labels={en ? ["From", "To"] : ["起站", "訖站"]}
        stations={pickStations(en)}
        from={from}
        to={to}
        onChange={choose}
        en={en}
      />
      <RouteStrip
        en={en}
        stations={diagramStations(en)}
        from={from}
        to={to}
        vertical={!en}
        legend={en ? codeLegend : undefined}
        label={en ? `Route from ${st(from)} to ${st(to)}. Tap a station to change the nearer end.` : `${st(from)} 到 ${st(to)}。點車站可以改比較近的那一端。`}
        actionLabel={(i) => (Math.abs(i - from) <= Math.abs(i - to) ? (en ? "Set as departure: " : "設為起站：") : en ? "Set as arrival: " : "設為訖站：")}
        onStationClick={(i) => (Math.abs(i - from) <= Math.abs(i - to) ? choose(i, to) : choose(from, i))}
      />
      <p className="text-xs font-light text-(--muted)">{en ? "Type to search a station, or tap one on the line." : "可以打字找站，或直接點路線上的車站。"}</p>
    </>
  );

  return (
    <QueryLayout query={query} requery={`${st(from)} → ${st(to)}`} requeryLabel={en ? "Change" : "改查詢"}>
      <div aria-live="polite" className="min-h-60">
        {from === to ? (
          <AnswerLead tone="empty">{seatsAnswer(en, from, to, "same")}</AnswerLead>
        ) : data === null ? (
          <LoadingBlock label={en ? "Loading…" : "讀取中…"} minHeight={240} />
        ) : data === "error" ? (
          <div>
            <AnswerLead tone="error" sub={en ? "The server keeps the last good data for 3 minutes; this happens when TDX is down for longer." : "伺服器會保留上一次抓到的資料 3 分鐘；超過還抓不到才會這樣。"}>
              {seatsAnswer(en, from, to, "error")}
            </AnswerLead>
            <button type="button" onClick={() => setTries((n) => n + 1)} className="min-h-11 rounded-sm border border-(--accent) px-5 text-sm font-light text-(--accent)">
              {en ? "Retry" : "重試"}
            </button>
          </div>
        ) : (
          <>
            <AnswerLead
              sub={
                <>
                  {en ? "Updated " : "更新 "}
                  <span className="font-mono">{data.updated.slice(11, 16)}</span>
                  {data.stale ? (en ? " (older data, TDX not responding)" : "（TDX 暫時沒回應，這是上一次的資料）") : tdxSavingNote(en) ? ` · ${tdxSavingNote(en)}` : en ? " · refreshed every 3 minutes" : "・每 3 分鐘更新"}
                </>
              }
            >
              {seatsAnswer(en, from, to, "ok", data.trains)}
            </AnswerLead>

            {rows.length > 0 && (
              <ChartFigure
                title={en ? "Seats at a glance" : "座位一覽"}
                caption={
                  en ? (
                    <>Each block is one train, earliest first: top square is standard car, bottom is business. ✓ available, △ limited, ✕ full. Tap a block to jump to that train.</>
                  ) : (
                    <>一格是一班車，依出發時間排：上面是標準車廂、下面是商務車廂。✓ 有位、△ 剩少量、✕ 沒位。點一格跳到那一班。</>
                  )
                }
              >
                <ul className="flex flex-wrap gap-1.5">
                  {byTime.map((r) => (
                    <li key={`${r.no}-${r.dep}`}>
                      <button
                        type="button"
                        aria-label={en ? `${r.dep} train ${r.no}: standard ${LABEL[r.std].en}, business ${LABEL[r.biz].en}` : `${r.dep} ${r.no} 次：標準車廂${LABEL[r.std].zh}、商務車廂${LABEL[r.biz].zh}`}
                        onClick={() => {
                          setFocusNo(r.no);
                          document.getElementById(`seat-${r.no}`)?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
                        }}
                        className={`flex w-11 flex-col items-center gap-0.5 rounded-sm border py-1 transition-colors hover:border-(--accent) ${focusNo === r.no ? "border-(--accent)" : "border-transparent"}`}
                      >
                        <span aria-hidden className="font-mono text-[10px] text-(--muted)">{r.dep}</span>
                        {[r.std, r.biz].map((s, k) => (
                          <span
                            key={k}
                            aria-hidden
                            className={`flex size-7 items-center justify-center rounded-sm border text-xs ${
                              s === "O" ? "border-(--accent) bg-(--accent-light) text-(--accent)" : s === "L" ? "border-dashed border-(--text) text-(--text)" : "border-(--warn) text-(--warn)"
                            }`}
                          >
                            {PILL_ICON(TONE[s])}
                          </span>
                        ))}
                      </button>
                    </li>
                  ))}
                </ul>
              </ChartFigure>
            )}

            {rows.length > 0 && (
              <>
                <SortBar
                  en={en}
                  options={[{ key: "time", label: en ? "Departure" : "出發時間" }, { key: "no", label: en ? "Train no." : "車次" }]}
                  sortKey={sort.key}
                  desc={sort.desc}
                  onChange={(key, desc) => setSort({ key, desc })}
                  descLabel={sort.key === "time" ? (en ? "Latest first" : "晚到早") : undefined}
                  ascLabel={sort.key === "time" ? (en ? "Earliest first" : "早到晚") : undefined}
                />
                <ResultList
                  label={en ? "Trains and seat status" : "班次與座位狀態"}
                  rows={rows}
                  rowKey={(r) => `${r.no}-${r.dep}`}
                  initial={8}
                  moreLabel={(n) => (en ? `Show ${n} more trains` : `再顯示 ${n} 班`)}
                  columns={[
                    {
                      key: "dep",
                      header: en ? "Departs" : "出發",
                      primary: true,
                      width: "9rem",
                      cell: (r) => (
                        <span id={`seat-${r.no}`} className={`flex scroll-mt-24 items-baseline gap-2 ${focusNo === r.no ? "text-(--accent)" : ""}`}>
                          <span className="font-mono text-2xl leading-none lg:text-lg">{r.dep}</span>
                          {r.arr !== undefined && <span className="font-mono text-xs font-light text-(--muted)">→ {fmtMin(r.arr)}</span>}
                        </span>
                      ),
                    },
                    { key: "dur", header: en ? "Travel time" : "行車時間", width: "7rem", cell: (r) => <span className="font-mono text-xs text-(--muted)">{r.dur ? dur(r.dur) : "—"}</span> },
                    {
                      key: "no",
                      header: en ? "Train" : "車次",
                      width: "5rem",
                      cell: (r) => <TrainButton no={r.no} onClick={() => goToHash("numbers", [r.no])} label={en ? ": show its stops" : " 次：看這班停哪些站"} />,
                    },
                    { key: "std", header: en ? "Standard" : "標準車廂", break: true, width: "8rem", cell: (r) => <StatusPill tone={TONE[r.std]} className="min-w-[6.5em]">{seatText(r.std)}</StatusPill> },
                    { key: "biz", header: en ? "Business" : "商務車廂", width: "8rem", cell: (r) => <StatusPill tone={TONE[r.biz]} className="min-w-[6.5em]">{seatText(r.biz)}</StatusPill> },
                  ]}
                />
              </>
            )}
          </>
        )}
        <p className="mt-6 text-xs font-light leading-relaxed text-(--muted)">
          {en ? (
            <>
              Seat status is what the official TDX endpoint reports for trains open for booking now; there is no date field and no <TermHint term="non-reserved car">Cars 10–12 on most trains: no seat number, first come first served. TDX has no data for them.</TermHint> data. A train not listed is not necessarily full. Check the official booking site before you travel.{" "}
            </>
          ) : (
            <>
              座位狀態是官方 TDX 端點回報、目前開放訂位班次的資料，沒有日期欄位、沒有<TermHint term="自由座">多數班次的 10～12 車，不劃位、先到先坐；TDX 沒有這部分的資料。</TermHint>資料；沒列出的班次不代表客滿。出發前請以高鐵訂位系統為準。
            </>
          )}
          <a href={TDX_SOURCE.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">
            {en ? TDX_SOURCE.en : TDX_SOURCE.zh}
          </a>
        </p>
      </div>
    </QueryLayout>
  );
}
