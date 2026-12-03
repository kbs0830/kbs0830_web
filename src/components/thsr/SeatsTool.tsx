"use client";

import { useState } from "react";
import { useJson } from "@/lib/client/hooks";
import { fmtMin } from "@/lib/thsr/overtaking";
import { STATION_IDS, type SeatRow, type SeatStatus } from "@/lib/thsr/seats";
import { STATIONS, TRAINS } from "@/lib/thsr/timetable";
import SortBar from "@/components/thsr/SortBar";
import LoadingBlock from "@/components/ui/LoadingBlock";
import { TDX_SOURCE } from "@/lib/tdx/attribution";
import type { Locale } from "@/lib/i18n/config";

// 高鐵剩餘座位（2026-12-03）：選起訖站 → 官方（TDX）回報的各班標準／商務車廂還有沒有位。資料由 /api/thsr/seats 伺服器端抓、快取 60 秒。
// 只反映「現在」開放訂位的班次，沒有日期欄位、沒有自由座；沒列出的班次＝官方沒回資料，不代表客滿。
interface Answer {
  updated: string;
  stale: boolean;
  trains: SeatRow[];
}
const LABEL: Record<SeatStatus, { zh: string; en: string; cls: string }> = {
  O: { zh: "尚有座位", en: "Available", cls: "border-(--accent) text-(--accent) bg-(--accent-light)" },
  L: { zh: "座位有限", en: "Limited", cls: "border-(--border) text-(--text)" },
  X: { zh: "已無座位", en: "Full", cls: "border-(--warn) text-(--warn)" },
};
const sel = "min-h-11 w-full bg-transparent border border-(--border) rounded-sm px-3 text-base font-light text-(--text) focus:outline-hidden focus:border-(--accent)";

const hm = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));

export default function SeatsTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(11);
  const [sort, setSort] = useState<{ key: "time" | "no"; desc: boolean }>({ key: "time", desc: false });
  const [tries, setTries] = useState(0);
  const st = (i: number) => (en ? STATIONS[i].en : STATIONS[i].zh);
  const data = useJson<Answer>(`/api/thsr/seats?from=${STATION_IDS[from]}&to=${STATION_IDS[to]}&r=${tries}`);

  const rows =
    data && data !== "error"
      ? data.trains
          .map((r) => {
            const t = TRAINS.find((x) => x.no === r.no);
            const arr = t?.stops.find((s) => s[0] === to)?.[1];
            return { ...r, arr };
          })
          .toSorted((a, b) => (sort.key === "time" ? hm(a.dep) - hm(b.dep) || a.no - b.no : a.no - b.no) * (sort.desc ? -1 : 1))
      : [];
  const Badge = ({ s }: { s: SeatStatus }) => (
    <span className={`inline-block min-w-[4.5em] text-center text-xs font-mono border rounded-sm px-1.5 leading-6 ${LABEL[s].cls}`}>{en ? LABEL[s].en : LABEL[s].zh}</span>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <div>
          <label htmlFor="seat-from" className="mb-1.5 block text-[11px] text-(--muted) font-mono tracking-wide">
            {en ? "From" : "起站"}
          </label>
          <select id="seat-from" value={from} onChange={(e) => setFrom(Number(e.target.value))} className={sel}>
            {STATIONS.map((s, i) => (
              <option key={s.zh} value={i}>
                {en ? s.en : s.zh}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          aria-label={en ? "Swap stations" : "對調起訖站"}
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
          className="min-h-11 min-w-11 border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) transition-colors"
        >
          ⇄
        </button>
        <div>
          <label htmlFor="seat-to" className="mb-1.5 block text-[11px] text-(--muted) font-mono tracking-wide">
            {en ? "To" : "訖站"}
          </label>
          <select id="seat-to" value={to} onChange={(e) => setTo(Number(e.target.value))} className={sel}>
            {STATIONS.map((s, i) => (
              <option key={s.zh} value={i}>
                {en ? s.en : s.zh}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div aria-live="polite" className="min-h-60">
        {from === to ? (
          <p className="text-sm font-light text-(--warn)">{en ? "Pick two different stations." : "起站和訖站不能是同一站。"}</p>
        ) : data === null ? (
          <LoadingBlock label={en ? "Loading…" : "讀取中…"} minHeight={240} />
        ) : data === "error" ? (
          <div>
            <p className="text-sm font-light text-(--warn)">{en ? "Could not get seat data from TDX right now." : "目前抓不到 TDX 的座位資料。"}</p>
            <button type="button" onClick={() => setTries((n) => n + 1)} className="mt-2 min-h-11 px-4 border border-(--border) rounded-sm text-sm font-light text-(--muted) hover:text-(--accent)">
              {en ? "Retry" : "重試"}
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm font-light text-(--text)">
              {en ? `${st(from)} → ${st(to)}: ${rows.length} trains reported` : `${st(from)} → ${st(to)}：官方回報 ${rows.length} 班`}
              <span className="ml-2 text-xs text-(--muted) font-mono">
                {en ? "updated " : "更新 "}
                {data.updated.slice(11, 16)}
                {data.stale ? (en ? " (older data, TDX not responding)" : "（TDX 暫時沒回應，這是上一次的資料）") : ""}
              </span>
            </p>
            {rows.length === 0 ? (
              <p className="mt-3 text-sm font-light text-(--muted)">
                {en ? "No train on this leg is reported by TDX right now (it only lists trains open for booking)." : "目前官方沒有回報這一段的班次（只列出開放訂位的班次）。"}
              </p>
            ) : (
              <>
                <div className="mt-2">
                  <SortBar
                    en={en}
                    options={[{ key: "time", label: en ? "Departure" : "出發時間" }, { key: "no", label: en ? "Train no." : "車次" }]}
                    sortKey={sort.key}
                    desc={sort.desc}
                    onChange={(key, desc) => setSort({ key, desc })}
                    descLabel={sort.key === "time" ? (en ? "Latest first" : "晚到早") : undefined}
                    ascLabel={sort.key === "time" ? (en ? "Earliest first" : "早到晚") : undefined}
                  />
                </div>
                <ul className="mt-2 divide-y divide-(--border) border-y border-(--border)">
                  {rows.map((r) => (
                    <li key={`${r.no}-${r.dep}`} className="py-3">
                      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                        <span className="font-mono text-lg text-(--text)">{r.dep}</span>
                        {r.arr !== undefined && <span className="text-xs font-light text-(--muted) font-mono">→ {fmtMin(r.arr)}</span>}
                        <span className="text-xs font-light text-(--muted)">{en ? `Train ${r.no}` : `${r.no} 次`}</span>
                      </p>
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-light text-(--muted)">
                        <span className="inline-flex items-center gap-2">
                          {en ? "Standard" : "標準車廂"} <Badge s={r.std} />
                        </span>
                        <span className="inline-flex items-center gap-2">
                          {en ? "Business" : "商務車廂"} <Badge s={r.biz} />
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
        <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">
          {en ? (
            <>Seat status is reported by the official TDX endpoint for trains open for booking now; there is no date field and no non-reserved car data. A train not listed is not necessarily full. Check the official booking site before you travel. </>
          ) : (
            <>座位狀態是官方 TDX 端點回報、目前開放訂位班次的資料，沒有日期欄位、沒有自由座資料；沒列出的班次不代表客滿。出發前請以高鐵訂位系統為準。</>
          )}
          <a href={TDX_SOURCE.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">
            {en ? TDX_SOURCE.en : TDX_SOURCE.zh}
          </a>
        </p>
      </div>
    </div>
  );
}
