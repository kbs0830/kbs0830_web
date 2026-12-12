"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Locale } from "@/shared/i18n/config";
import { ROUTE_EVENT } from "@/features/airport-distance/lib/route-event";
import { arrivalClock, flightHours, greatCircleKm, hm, roundDist } from "@/features/airport-distance/lib/flight-calc";

// 「幾點到」快速換算（2026-12-02）：選出發、目的地機場＋起飛時間 → 降落當地時間。
// 機場清單跟飛行時間算法跟熱門航線頁同一套（popular-routes／flight-calc，伺服器端把清單當 prop 傳進來）。
// 台灣 UTC+8、日本 UTC+9、都沒有夏令時間，只需要時鐘不需要日期。全部在瀏覽器算；網址記住選擇（a 開頭的參數）可以分享。
export type ArrivalAirport = { code: string; label: string; labelEn: string; lat: number; lon: number; utc: 8 | 9 };

const field = "w-full min-w-0 max-w-full min-h-12 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-base text-(--text) font-mono focus:outline-hidden focus:border-(--accent)";
const lbl = "flex min-w-0 flex-col gap-2 text-xs text-(--muted) font-mono tracking-wide";
const pad = (n: number) => String(n).padStart(2, "0");

export default function ArrivalQuick({ airports, locale = "zh-Hant" }: { airports: ArrivalAirport[]; locale?: Locale }) {
  const en = locale === "en";
  const sp = useSearchParams();
  const pick = (k: string, d: string) => {
    const v = sp.get(k);
    return airports.some((a) => a.code === v) ? v! : d;
  };
  // 上方機場距離的 from／to 優先（兩個都在清單內才跟），沒有才用自己的 af／at
  const topOk = airports.some((a) => a.code === sp.get("from")) && airports.some((a) => a.code === sp.get("to"));
  const [from, setFrom] = useState(() => (topOk ? sp.get("from")! : pick("af", "KHH")));
  const [to, setTo] = useState(() => (topOk ? sp.get("to")! : pick("at", "FUK")));
  // 上方改航線：兩端都在清單內就跟著換；不在清單內（例如歐美機場）就維持原樣，下面明確標出算的是哪條
  const [topOut, setTopOut] = useState<{ from: string; to: string } | null>(null);
  useEffect(() => {
    const onRoute = (e: Event) => {
      const d = (e as CustomEvent<{ from: string; to: string }>).detail;
      if (airports.some((a) => a.code === d.from) && airports.some((a) => a.code === d.to)) {
        setFrom(d.from);
        setTo(d.to);
        setTopOut(null);
        const q = new URLSearchParams(location.search);
        q.set("af", d.from);
        q.set("at", d.to);
        history.replaceState(null, "", `?${q}${location.hash}`);
      } else setTopOut(d);
    };
    window.addEventListener(ROUTE_EVENT, onRoute);
    return () => window.removeEventListener(ROUTE_EVENT, onRoute);
  }, [airports]);
  const [time, setTime] = useState(() => (/^\d{2}:\d{2}$/.test(sp.get("ad") ?? "") ? sp.get("ad")! : "10:00"));

  const sync = (next: { af?: string; at?: string; ad?: string }) => {
    const q = new URLSearchParams(location.search);
    for (const [k, v] of Object.entries({ af: from, at: to, ad: time, ...next })) q.set(k, v);
    history.replaceState(null, "", `?${q}${location.hash}`);
  };

  const a = airports.find((x) => x.code === from)!;
  const b = airports.find((x) => x.code === to)!;
  const [hh, mm] = time.split(":").map(Number);
  const valid = from !== to && Number.isInteger(hh) && Number.isInteger(mm);
  const km = greatCircleKm(a, b);
  const hours = flightHours(km);
  const r = valid ? arrivalClock(hh * 60 + mm, hours * 60, a.utc, b.utc) : null;
  const diff = b.utc - a.utc;
  const name = (x: ArrivalAirport) => (en ? x.labelEn : x.label);

  const option = (x: ArrivalAirport) => (
    <option key={x.code} value={x.code}>
      {name(x)} · {x.code}
    </option>
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <label className={lbl}>
          {en ? "From" : "出發機場"}
          <select
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              sync({ af: e.target.value });
            }}
            className={field}
          >
            {airports.map(option)}
          </select>
        </label>
        <button
          type="button"
          aria-label={en ? "Swap departure and arrival" : "對調出發與目的地"}
          onClick={() => {
            setFrom(to);
            setTo(from);
            sync({ af: to, at: from });
          }}
          className="min-h-12 min-w-12 justify-self-start sm:justify-self-auto text-lg text-(--muted) hover:text-(--accent) border border-(--border) rounded-sm transition-colors"
        >
          ⇄
        </button>
        <label className={lbl}>
          {en ? "To" : "目的地機場"}
          <select
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              sync({ at: e.target.value });
            }}
            className={field}
          >
            {airports.map(option)}
          </select>
        </label>
      </div>

      <label className={`${lbl} sm:max-w-56`}>
        {en ? "Departure time (local)" : "起飛時間（出發地當地）"}
        <input
          type="time"
          value={time}
          onChange={(e) => {
            if (!e.target.value) return;
            setTime(e.target.value);
            sync({ ad: e.target.value });
          }}
          className={field}
        />
      </label>

      <div aria-live="polite" className="min-h-28">
        {r ? (
          <>
            <p data-testid="arrival-route" className="mb-1 font-mono text-xs text-(--muted)">
              {from} → {to}
              {topOut && (en ? ` (this calculator only covers Taiwan and Japan airports, so it does not follow ${topOut.from} → ${topOut.to} above)` : `（這裡只算台灣與日本機場，不是上方的 ${topOut.from} → ${topOut.to}）`)}
            </p>
            <p className="text-sm font-light text-(--muted)">{en ? `You land in ${name(b)} at` : `抵達${name(b)}的當地時間`}</p>
            <p className="mt-1 text-4xl font-light text-(--text) font-mono">
              {pad(r.hh)}:{pad(r.mm)}
              {r.days !== 0 && (
                <span className="ml-3 align-middle text-sm text-(--accent)">
                  {en ? (r.days > 0 ? `+${r.days} day (next day)` : `${r.days} day (previous day)`) : r.days > 0 ? `隔天（+${r.days}）` : `前一天（${r.days}）`}
                </span>
              )}
            </p>
            <p className="mt-2 text-sm font-light text-(--muted) leading-relaxed">
              {en
                ? `Estimated flight time ${hm(hours, "en")}; ${name(b)} is ${diff === 0 ? "in the same time zone" : `${Math.abs(diff)} hour ${diff > 0 ? "ahead" : "behind"}`}. The flight time is an estimate (about ${roundDist(km).toLocaleString("en-US")} km); the airline's timetable is what counts.`
                : `粗估飛行 ${hm(hours)}；${diff === 0 ? "兩地同一個時區" : `${b.utc === 9 ? "日本" : "台灣"}比${a.utc === 9 ? "日本" : "台灣"}${diff > 0 ? "快" : "慢"} ${Math.abs(diff)} 小時`}。飛行時間是估的（直線約 ${roundDist(km).toLocaleString("en-US")} 公里），實際班次以航空公司時刻表為準。`}
            </p>
          </>
        ) : (
          <p className="text-sm font-light text-(--muted)">{en ? "Choose two different airports and a departure time." : "選兩個不同的機場跟起飛時間就會算。"}</p>
        )}
      </div>
    </div>
  );
}
