"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import type { Locale } from "@/shared/i18n/config";
import { useJson } from "@/shared/client/hooks";
import { PlaneArrivalIcon, PlaneDepartureIcon } from "@/shared/ui/icons";
import { ROUTE_EVENT } from "@/features/airport-distance/lib/route-event";
import { flightHours, greatCircleKm, hm, kmToMiles, roundDist } from "@/features/airport-distance/lib/flight-calc"; // 距離、時間的算法跟熱門航線頁共用（TODO V3）

// 機場距離／航程（TODO J5，2026-11-24）。機場座標是 OurAirports 的公開資料（公共領域），
// 精簡成有定期航班的大中型機場、約 3,200 個（public/data/airports.json，~90 KB gzip），打開這頁才下載。全部在瀏覽器算。

type Row = [iata: string, name: string, city: string, country: string, lat: number, lon: number];
type Airport = { iata: string; name: string; city: string; country: string; lat: number; lon: number };

const clean = (v: string) => v.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);

export default function AirportDistance({ zh, locale = "zh-Hant" }: { zh: Record<string, string>; locale?: Locale }) {
  const en = locale === "en";
  const params = useSearchParams();
  const [from, setFrom] = useState(() => clean(params.get("from") ?? "") || "KHH");
  const [to, setTo] = useState(() => clean(params.get("to") ?? "") || "FUK");
  const raw = useJson<{ airports: Row[] }>("/data/airports.json");
  const db = useMemo<Map<string, Airport> | null | "error">(
    () => (raw && raw !== "error" ? new Map(raw.airports.map(([iata, name, city, country, lat, lon]) => [iata, { iata, name, city, country, lat, lon }])) : raw),
    [raw],
  );

  const update = (f: string, t: string) => {
    setFrom(f);
    setTo(t);
    if (f.length === 3 && t.length === 3) {
      // 只改自己的 from／to，保留同一頁「抵達時間」計算機的 t* 參數跟 #錨點（2026-11-30 兩個工具合成一頁）
      const q = new URLSearchParams(location.search);
      q.set("from", f);
      q.set("to", t);
      history.replaceState(null, "", `?${q}${location.hash}`);
      // 通知下面「幾點到」跟著這條航線（2026-12-13）
      window.dispatchEvent(new CustomEvent(ROUTE_EVENT, { detail: { from: f, to: t } }));
    }
  };

  if (db === "error") return <p className="text-sm text-(--muted) font-light">{en ? "Couldn't load the airport data. Refresh and try again." : "機場資料下載失敗，重新整理再試一次。"}</p>;

  const a = db?.get(from);
  const b = db?.get(to);
  const km = a && b ? greatCircleKm(a, b) : null;
  const label = (x: Airport) => zh[x.iata] ?? x.city ?? x.name;

  return (
    // 佔位高度＝資料到了之後的高度（2026-12-04 量 KHH→FUK：360～639px 寬 377～396px、640px 以上 280px）：
    // 原本一律 280，手機上機場資料（/data/airports.json）到了才長高 116px，把下面「幾點到」整段推下去（A21s 3 輪 CLS 都是 0.092）
    <div className="min-h-[400px] sm:min-h-[280px]" aria-busy={db === null}>
      {/* 結果區也先留好高度（手機 284px、640px 以上 170px）：不然資料到了結果長高，把下面的代碼輸入框往下推（2026-12-04 量到 CLS 0.047） */}
      <div aria-live="polite" className="min-h-[284px] sm:min-h-[170px]">
        {db === null ? (
          <p className="text-sm text-(--muted) font-light">{en ? "Loading airport data…" : "下載機場資料中…"}</p>
        ) : !a || !b ? (
          <p className="text-sm text-(--muted) font-light">
            {en
              ? `${from.length === 3 && !a ? `Can't find ${from}` : to.length === 3 && !b ? `Can't find ${to}` : "Enter two 3-letter airport codes (for example TPE, NRT)"}. Only large and medium airports with scheduled flights are included.`
              : `${from.length === 3 && !a ? `找不到 ${from}` : to.length === 3 && !b ? `找不到 ${to}` : "輸入兩個三碼機場代碼（例：TPE、NRT）"}——只收有定期航班的大、中型機場。`}
          </p>
        ) : (
          <>
            <p className="text-lg font-light text-(--text) leading-relaxed">
              {label(a)}{en ? ` (${a.iata}) → ` : `（${a.iata}）→ `}{label(b)}{en ? ` (${b.iata})` : `（${b.iata}）`}
            </p>
            <dl className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-6">
              <Stat term={en ? "Great-circle distance" : "大圓距離"} value={`${roundDist(km!).toLocaleString("en-US")} km`} sub={`${roundDist(kmToMiles(km!)).toLocaleString("en-US")} mi`} />
              <Stat term={en ? "Approx. flight time" : "大概飛多久"} value={hm(flightHours(km!), en ? "en" : "zh")} sub={en ? "Rough estimate; wind and routing vary" : "粗估，實際看風向跟航路"} />
              <Stat term={en ? "Share of the way around Earth" : "地球一圈的"} value={`${((km! / 40075) * 100).toFixed(1)}%`} sub={en ? "Equator is 40,075 km" : "赤道一圈 40,075 km"} />
            </dl>
            <p className="mt-8 text-xs text-(--muted) font-light leading-relaxed">
              {en ? `${a.name} (${a.country}) · ${b.name} (${b.country})` : `${a.name}（${a.country}）· ${b.name}（${b.country}）`}
            </p>
          </>
        )}
      </div>
      <div className="mt-10 flex flex-wrap items-end gap-4">
        <CodeInput label={<span className="inline-flex items-center gap-1.5"><PlaneDepartureIcon size={14} />{en ? "From" : "出發 · From"}</span>} value={from} onChange={(v) => update(v, to)} />
        <button
          type="button"
          onClick={() => update(to, from)}
          className="mb-1 inline-flex min-h-11 min-w-11 items-center justify-center text-(--muted) hover:text-(--accent) transition-colors font-mono"
          aria-label={en ? "Swap origin and destination" : "交換出發跟抵達"}
        >
          ⇄
        </button>
        <CodeInput label={<span className="inline-flex items-center gap-1.5"><PlaneArrivalIcon size={14} />{en ? "To" : "抵達 · To"}</span>} value={to} onChange={(v) => update(from, v)} />
      </div>

    </div>
  );
}

function CodeInput({ label, value, onChange }: { label: ReactNode; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
      {label}
      <input
        value={value}
        onChange={(e) => onChange(clean(e.target.value))}
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={3}
        className="w-24 min-h-11 bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-lg text-(--text) font-mono uppercase focus:outline-hidden focus:border-(--accent)"
      />
    </label>
  );
}

function Stat({ term, value, sub }: { term: string; value: string; sub: string }) {
  return (
    <div>
      <dt className="text-[11px] text-(--muted) font-mono tracking-wide">{term}</dt>
      <dd className="mt-1 text-xl font-light text-(--text) font-mono">{value}</dd>
      <dd className="text-[11px] text-(--muted)">{sub}</dd>
    </div>
  );
}
