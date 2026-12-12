"use client";

import { useState } from "react";
import PlaceName, { placeKeepClass } from "@/shared/ui/PlaceName";

// 今天全部航班＋搜尋（2026-12-02，流量待辦：小港機場航班動態）。
// 伺服器把今天看板整理成精簡的列傳進來（已換好中／英文字），這裡只管：出發／抵達切換、依時間排序、輸入航班號／目的地／航空公司過濾。
// 預設只列還沒起降的（延誤、取消、登機中都算）；有輸入搜尋字就查整天，已飛走的灰色顯示。

export interface SearchRow {
  key: string;
  dir: "dep" | "arr";
  code: string;
  airline: string;
  place: string;
  intl: boolean;
  sched: string;
  changed: string | null;
  status: string;
  note: string | null;
  kind: "done" | "active" | "delayed" | "cancelled" | "scheduled";
  /** 小寫、去空白的搜尋字串：航班號（含聯營）、航點中英文與代碼、航空公司 */
  hay: string;
}

const PAGE = 40;
const norm = (s: string) => s.toLowerCase().replace(/[\s\-_/]/g, "");
const tone = (k: SearchRow["kind"]) =>
  k === "cancelled" || k === "delayed" ? "text-(--warn)" : k === "active" ? "text-(--accent)" : k === "done" ? "text-(--muted)" : "text-(--text)";

// 欄名：跟 Row 的 grid 同一個欄寬（時間・狀態一欄放在右欄開頭）
function ColHead({ en }: { en: boolean }) {
  return (
    <div aria-hidden className="grid grid-cols-[4.25rem_1fr] gap-x-3 pb-2 text-[11px] text-(--muted) font-mono tracking-wide border-b border-(--border)">
      <span>{en ? "Time" : "時間"}</span>
      <span>{en ? "Flight · destination · status" : "班號・航點・狀態"}</span>
    </div>
  );
}

function Row({ r, en }: { r: SearchRow; en: boolean }) {
  return (
    <li className={`grid grid-cols-[4.25rem_1fr] gap-x-3 py-3 min-h-14 ${r.kind === "done" ? "opacity-70" : ""}`}>
              <span className="font-mono">
                <span className={`text-lg leading-6 ${r.changed ? "text-(--muted) line-through decoration-(--border)" : "text-(--text)"}`}>{r.sched}</span>
                {r.changed && <span className={`block text-sm ${r.kind === "delayed" ? "text-(--warn)" : "text-(--text)"}`}>{r.changed}</span>}
              </span>
              <div className="min-w-0">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="font-mono text-sm text-(--text)" title={r.airline}>{r.code}</span>
                  <span className={`text-sm break-keep text-right ${tone(r.kind)}`}>{r.status}</span>
                </p>
                <p className={`text-[15px] font-light text-(--text) ${placeKeepClass(r.place)}`}>
                  <PlaceName place={r.place} />
                  {!r.intl && <span className="ml-1.5 text-[11px] text-(--muted)">{en ? "Domestic" : "國內"}</span>}
                </p>
                {r.note && <p className="text-[11px] text-(--muted)">{r.note}</p>}
              </div>
    </li>
  );
}

export default function KhhFlightSearch({ rows, en }: { rows: SearchRow[]; en: boolean }) {
  const [dir, setDir] = useState<"dep" | "arr">("dep");
  const [q, setQ] = useState("");
  const [more, setMore] = useState(PAGE);
  const needle = norm(q);
  const pool = rows.filter((r) => r.dir === dir);
  // 預設（沒搜尋）：「還沒起飛／抵達」不含取消——取消的班機不會飛，另列一組（2026-12-13，Meta AI P1-16：「還沒起飛的 2 班」其實 2 班都是取消）
  const list = pool.filter((r) => (needle ? r.hay.includes(needle) : r.kind !== "done" && r.kind !== "cancelled"));
  const cancelled = needle ? [] : pool.filter((r) => r.kind === "cancelled");
  const shown = list.slice(0, more);
  const label = (d: "dep" | "arr") => (en ? (d === "dep" ? "Departures" : "Arrivals") : d === "dep" ? "出發" : "抵達");

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mb-4">
        <div role="group" aria-label={en ? "Direction" : "方向"} className="flex gap-5">
          {(["dep", "arr"] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={dir === d}
              onClick={() => {
                setDir(d);
                setMore(PAGE);
              }}
              className={`min-h-11 px-1 text-sm font-mono tracking-wide border-b ${dir === d ? "text-(--accent) border-(--accent)" : "text-(--muted) border-transparent hover:text-(--text)"}`}
            >
              {label(d)}
              <span className="ml-1.5 text-[11px] text-(--muted)">{rows.filter((r) => r.dir === d).length}</span>
            </button>
          ))}
        </div>
        <label className="flex-1 min-w-[12rem]">
          <span className="sr-only">{en ? "Search flight number, destination or airline" : "搜尋航班號、目的地或航空公司"}</span>
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setMore(PAGE);
            }}
            placeholder={en ? "Flight no., city or airline (e.g. CI110, Tokyo)" : "航班號、城市或航空公司（例：CI110、東京）"}
            autoComplete="off"
            enterKeyHint="search"
            className="w-full bg-transparent border border-(--field-border) rounded-sm px-3 min-h-11 text-base sm:text-sm font-light text-(--text) placeholder:text-(--muted) focus-visible:border-(--accent) outline-hidden"
          />
        </label>
      </div>
      <p className="text-[11px] text-(--muted) font-mono mb-3" aria-live="polite">
        {needle
          ? en ? `${list.length} of today's ${label(dir).toLowerCase()} match` : `今天${label(dir)}符合的有 ${list.length} 班（整天，含已飛走的）`
          : en ? `${list.length} ${label(dir).toLowerCase()} still to come, by time` : `還沒${dir === "dep" ? "起飛" : "抵達"}的 ${list.length} 班，依時間排序`}
      </p>
      {list.length > 0 && <ColHead en={en} />}
      {list.length === 0 ? (
        <p className="text-sm text-(--muted) font-light py-3">
          {needle ? (en ? "No matching flight today. Try a flight number or a city name." : "今天沒有符合的航班，換個航班號或城市名試試。") : en ? "Nothing left today." : "今天沒有剩下的班機了。"}
        </p>
      ) : (
        <ul className="divide-y divide-(--border) border-b border-(--border)">
          {shown.map((r) => (
            <Row key={r.key} r={r} en={en} />
          ))}
        </ul>
      )}
      {list.length > shown.length && (
        <button type="button" onClick={() => setMore((m) => m + PAGE)} className="mt-4 min-h-11 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
          {en ? `Show more (${list.length - shown.length} left)` : `顯示更多（還有 ${list.length - shown.length} 班）`}
        </button>
      )}
      {cancelled.length > 0 && (
        <section className="mt-8" aria-label={en ? "Cancelled flights" : "取消的班次"}>
          <p className="text-[11px] text-(--warn) font-mono mb-3">{en ? `${cancelled.length} cancelled ${label(dir).toLowerCase()} today` : `今天取消的${label(dir)}，共 ${cancelled.length} 班`}</p>
          <ul className="divide-y divide-(--border) border-y border-(--border)">
            {cancelled.map((r) => (
              <Row key={r.key} r={r} en={en} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
