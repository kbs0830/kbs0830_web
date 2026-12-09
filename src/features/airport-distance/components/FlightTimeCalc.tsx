"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Locale } from "@/shared/i18n/config";
import { CITIES, arrival, duration, fmtMinutes } from "@/features/airport-distance/lib/flight-time";

// 航班時差換算：兩種問法——「幾點會到」「到底飛多久」。全部在瀏覽器算；網址帶參數可以分享
type Mode = "arrive" | "duration";
const tzOk = (v: string | null, d: string) => CITIES.find((c) => c.tz === v)?.tz ?? d;
const dt = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const field = "bg-transparent border border-(--border) rounded-sm px-3 py-2 text-base text-(--text) font-mono focus:outline-hidden focus:border-(--accent)";
const lbl = "flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide";

const dayText = (days: number) => (days === 0 ? "同一天" : days > 0 ? `隔 ${days} 天` : `前 ${-days} 天`);
const dayTextEn = (days: number) => (days === 0 ? "the same day" : days > 0 ? `${days} day${days === 1 ? "" : "s"} later` : `${-days} day${days === -1 ? "" : "s"} earlier`);
const show = (local: string) => `${local.slice(0, 10)} ${local.slice(11)}`;

/**
 * prefix：網址參數的前綴（2026-11-30）。這個計算機併進「機場距離」頁之後，兩個工具共用同一個網址，
 * 機場距離用 from／to 放機場代碼、這裡的 from／to 是時區——不加前綴會互相蓋掉。嵌在機場距離頁時傳 "t"（tfrom、tdep…）
 */
export default function FlightTimeCalc({ prefix = "", locale = "zh-Hant" }: { prefix?: string; locale?: Locale }) {
  const en = locale === "en";
  const sp = useSearchParams();
  const get = (k: string) => sp.get(prefix + k);
  const [mode, setMode] = useState<Mode>(get("mode") === "duration" ? "duration" : "arrive");
  const [from, setFrom] = useState(() => tzOk(get("from"), "Asia/Taipei"));
  const [to, setTo] = useState(() => tzOk(get("to"), "Asia/Tokyo"));
  const [dep, setDep] = useState(() => (dt.test(get("dep") ?? "") ? get("dep")! : "2026-12-01T10:00"));
  const [arr, setArr] = useState(() => (dt.test(get("arr") ?? "") ? get("arr")! : "2026-12-01T13:50"));
  const [h, setH] = useState(() => get("h")?.replace(/\D/g, "") || "2");
  const [m, setM] = useState(() => get("m")?.replace(/\D/g, "") || "50");

  // 只改自己的參數、保留網址上別人的參數跟 #錨點（同一頁還有機場距離的 from／to）
  const sync = (next: Record<string, string>) => {
    const q = new URLSearchParams(location.search);
    for (const [k, v] of Object.entries({ mode, from, to, dep, arr, h, m, ...next })) q.set(prefix + k, v);
    history.replaceState(null, "", `?${q}${location.hash}`);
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
            {en ? c.labelEn : c.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="space-y-8 min-h-[360px]">
      <div className="flex">
        <button type="button" aria-pressed={mode === "arrive"} className={`${seg(mode === "arrive")} rounded-l-sm`} onClick={() => { setMode("arrive"); sync({ mode: "arrive" }); }}>
          {en ? "When do I land?" : "幾點會到"}
        </button>
        <button type="button" aria-pressed={mode === "duration"} className={`${seg(mode === "duration")} rounded-r-sm -ml-px`} onClick={() => { setMode("duration"); sync({ mode: "duration" }); }}>
          {en ? "How long was the flight?" : "飛了多久"}
        </button>
      </div>

      <div className="flex flex-wrap gap-4 items-end">
        {zone("ft-from", from, set(setFrom, "from"), en ? "From (departure time zone)" : "從（起飛地的時區）")}
        <button
          type="button"
          aria-label={en ? "Swap departure and arrival" : "對調起飛地跟降落地"}
          onClick={() => {
            setFrom(to);
            setTo(from);
            sync({ from: to, to: from });
          }}
          className="size-10 text-lg text-(--muted) hover:text-(--accent) border border-(--border) rounded-sm transition-colors"
        >
          ⇄
        </button>
        {zone("ft-to", to, set(setTo, "to"), en ? "To (arrival time zone)" : "到（降落地的時區）")}
      </div>

      <div className="flex flex-wrap gap-6 items-end">
        <label className={lbl}>
          {en ? "Local departure time" : "起飛當地時間"}
          <input type="datetime-local" value={dep} onChange={(e) => e.target.value && set(setDep, "dep")(e.target.value)} className={field} />
        </label>
        {mode === "arrive" ? (
          <div className={lbl}>
            {en ? "Flight time" : "飛行時間"}
            <div className="flex items-center gap-2">
              <input aria-label={en ? "Hours" : "小時"} inputMode="numeric" value={h} onChange={(e) => set(setH, "h")(e.target.value.replace(/\D/g, "").slice(0, 2))} className={`${field} w-16`} />
              <span className="font-sans font-light">{en ? "h" : "小時"}</span>
              <input aria-label={en ? "Minutes" : "分鐘"} inputMode="numeric" value={m} onChange={(e) => set(setM, "m")(e.target.value.replace(/\D/g, "").slice(0, 2))} className={`${field} w-16`} />
              <span className="font-sans font-light">{en ? "min" : "分"}</span>
            </div>
          </div>
        ) : (
          <label className={lbl}>
            {en ? "Local arrival time" : "降落當地時間"}
            <input type="datetime-local" value={arr} onChange={(e) => e.target.value && set(setArr, "arr")(e.target.value)} className={field} />
          </label>
        )}
      </div>

      {mode === "arrive" &&
        (a ? (
          <div className="space-y-2">
            <p className="text-2xl font-light text-(--text) font-mono">{show(a.arrLocal)}</p>
            <p className="text-sm font-light text-(--muted)">
              {en
                ? `Local time at the destination, ${a.days === 0 ? "on the same day as departure" : dayTextEn(a.days) + " than departure"}; time difference ${a.diffHours >= 0 ? "+" : ""}${a.diffHours} h.`
                : `降落地當地時間，跟起飛${dayText(a.days)}；時差 ${a.diffHours >= 0 ? "+" : ""}${a.diffHours} 小時。`}
            </p>
          </div>
        ) : (
          <p className="text-sm font-light text-(--muted)">{en ? "Enter a departure time and a flight time above 0 to calculate." : "填好起飛時間跟飛行時間（大於 0）就會算。"}</p>
        ))}

      {mode === "duration" &&
        (d === null ? (
          <p className="text-sm font-light text-(--muted)">{en ? "Enter the departure and arrival times to calculate." : "填好起飛、降落時間就會算。"}</p>
        ) : d <= 0 ? (
          <p className="text-sm font-light text-(--warn)">{en ? "Arrival is before departure: check the dates and time zones." : "降落比起飛早：請確認日期跟時區有沒有選對。"}</p>
        ) : (
          <div className="space-y-2">
            <p className="text-2xl font-light text-(--text)">{fmtMinutes(d, en ? "en" : "zh")}</p>
            <p className="text-sm font-light text-(--muted)">{en ? "Time difference already removed: this is the actual time in the air plus taxiing (gate to gate, as on the ticket)." : "已經扣掉時差，是實際在空中加上地面滑行的時間（機票上寫的起降時間）。"}</p>
          </div>
        ))}
    </div>
  );
}
