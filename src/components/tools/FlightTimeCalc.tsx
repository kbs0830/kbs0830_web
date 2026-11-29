"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { CITIES, arrival, duration, fmtMinutes } from "@/lib/tools/flight-time";

// 航班時差換算：兩種問法——「幾點會到」「到底飛多久」。全部在瀏覽器算；網址帶參數可以分享
type Mode = "arrive" | "duration";
const tzOk = (v: string | null, d: string) => CITIES.find((c) => c.tz === v)?.tz ?? d;
const dt = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const field = "bg-transparent border border-(--border) rounded-sm px-3 py-2 text-base text-(--text) font-mono focus:outline-none focus:border-(--accent)";
const lbl = "flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide";

const dayText = (days: number) => (days === 0 ? "同一天" : days > 0 ? `隔 ${days} 天` : `前 ${-days} 天`);
const show = (local: string) => `${local.slice(0, 10)} ${local.slice(11)}`;

export default function FlightTimeCalc() {
  const p = useSearchParams();
  const [mode, setMode] = useState<Mode>(p.get("mode") === "duration" ? "duration" : "arrive");
  const [from, setFrom] = useState(() => tzOk(p.get("from"), "Asia/Taipei"));
  const [to, setTo] = useState(() => tzOk(p.get("to"), "Asia/Tokyo"));
  const [dep, setDep] = useState(() => (dt.test(p.get("dep") ?? "") ? p.get("dep")! : "2026-12-01T10:00"));
  const [arr, setArr] = useState(() => (dt.test(p.get("arr") ?? "") ? p.get("arr")! : "2026-12-01T13:50"));
  const [h, setH] = useState(() => p.get("h")?.replace(/\D/g, "") || "2");
  const [m, setM] = useState(() => p.get("m")?.replace(/\D/g, "") || "50");

  const sync = (next: Record<string, string>) => {
    const q = new URLSearchParams({ mode, from, to, dep, arr, h, m, ...next });
    history.replaceState(null, "", `?${q}`);
  };
  const set = <T extends string>(setter: (v: T) => void, key: string) => (v: T) => {
    setter(v);
    sync({ [key]: v });
  };

  const minutes = Number(h || 0) * 60 + Number(m || 0);
  const a = mode === "arrive" ? arrival(dep, from, to, minutes) : null;
  const d = mode === "duration" ? duration(dep, from, arr, to) : null;
  const seg = (on: boolean) => `px-3 py-1.5 text-xs border transition-colors ${on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`;

  const zone = (id: string, value: string, onChange: (v: string) => void, text: string) => (
    <label className={lbl}>
      {text}
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={field}>
        {CITIES.map((c) => (
          <option key={c.tz} value={c.tz}>
            {c.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="space-y-8 min-h-[360px]">
      <div className="flex">
        <button type="button" aria-pressed={mode === "arrive"} className={`${seg(mode === "arrive")} rounded-l-sm`} onClick={() => { setMode("arrive"); sync({ mode: "arrive" }); }}>
          幾點會到
        </button>
        <button type="button" aria-pressed={mode === "duration"} className={`${seg(mode === "duration")} rounded-r-sm -ml-px`} onClick={() => { setMode("duration"); sync({ mode: "duration" }); }}>
          飛了多久
        </button>
      </div>

      <div className="flex flex-wrap gap-4 items-end">
        {zone("ft-from", from, set(setFrom, "from"), "從（起飛地的時區）")}
        <button
          type="button"
          aria-label="對調起飛地跟降落地"
          onClick={() => {
            setFrom(to);
            setTo(from);
            sync({ from: to, to: from });
          }}
          className="size-10 text-lg text-(--muted) hover:text-(--accent) border border-(--border) rounded-sm transition-colors"
        >
          ⇄
        </button>
        {zone("ft-to", to, set(setTo, "to"), "到（降落地的時區）")}
      </div>

      <div className="flex flex-wrap gap-6 items-end">
        <label className={lbl}>
          起飛當地時間
          <input type="datetime-local" value={dep} onChange={(e) => e.target.value && set(setDep, "dep")(e.target.value)} className={field} />
        </label>
        {mode === "arrive" ? (
          <div className={lbl}>
            飛行時間
            <div className="flex items-center gap-2">
              <input aria-label="小時" inputMode="numeric" value={h} onChange={(e) => set(setH, "h")(e.target.value.replace(/\D/g, "").slice(0, 2))} className={`${field} w-16`} />
              <span className="font-sans font-light">小時</span>
              <input aria-label="分鐘" inputMode="numeric" value={m} onChange={(e) => set(setM, "m")(e.target.value.replace(/\D/g, "").slice(0, 2))} className={`${field} w-16`} />
              <span className="font-sans font-light">分</span>
            </div>
          </div>
        ) : (
          <label className={lbl}>
            降落當地時間
            <input type="datetime-local" value={arr} onChange={(e) => e.target.value && set(setArr, "arr")(e.target.value)} className={field} />
          </label>
        )}
      </div>

      {mode === "arrive" &&
        (a ? (
          <div className="space-y-2">
            <p className="text-2xl font-light text-(--text) font-mono">{show(a.arrLocal)}</p>
            <p className="text-sm font-light text-(--muted)">
              降落地當地時間，跟起飛{dayText(a.days)}；時差 {a.diffHours >= 0 ? "+" : ""}
              {a.diffHours} 小時。
            </p>
          </div>
        ) : (
          <p className="text-sm font-light text-(--muted)">填好起飛時間跟飛行時間（大於 0）就會算。</p>
        ))}

      {mode === "duration" &&
        (d === null ? (
          <p className="text-sm font-light text-(--muted)">填好起飛、降落時間就會算。</p>
        ) : d <= 0 ? (
          <p className="text-sm font-light text-(--warn)">降落比起飛早：請確認日期跟時區有沒有選對。</p>
        ) : (
          <div className="space-y-2">
            <p className="text-2xl font-light text-(--text)">{fmtMinutes(d)}</p>
            <p className="text-sm font-light text-(--muted)">已經扣掉時差，是實際在空中加上地面滑行的時間（機票上寫的起降時間）。</p>
          </div>
        ))}
    </div>
  );
}
