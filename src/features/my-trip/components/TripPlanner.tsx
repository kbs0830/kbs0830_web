"use client";

import Link from "next/link";
import type { Route } from "next";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocalStorage } from "@/shared/client/hooks";
import CopyText from "@/shared/tool-kit/CopyText";
import AffiliateLink from "@/shared/tool-kit/AffiliateLink";
import { tripKlook } from "@/features/my-trip/lib/klook";
import { SITE_URL } from "@/shared/site/site";
import { addDays } from "@/features/jp-holidays/lib/jp-holidays";
import { JP_WEATHER_CITIES } from "@/shared/registry/weather-cities";
import {
  MAX_CITIES,
  MAX_DAYS,
  STORAGE_KEY,
  decodeStored,
  encodeStored,
  exampleTrip,
  holidayBlock,
  jpyBlock,
  normalizeTrip,
  parseTrip,
  prepBlock,
  quakeBlock,
  seasonBlock,
  summaryLine,
  tripLength,
  tripQuery,
  weatherBlock,
  type Block,
  type KoyoNotes,
  type Normals,
  type Trip,
} from "@/features/my-trip/lib/plan";
import type { TripLive } from "@/features/my-trip/lib/live";

// 我的旅程（/tools/my-trip，2026-12-09）：表單＋六塊「一句白話結論＋點進原工具」。
// 行程從哪來（先到先用）：這次改過的 → 網址參數（分享連結）→ localStorage（上次填的）→ 範例（3 週後、5 天、福岡）。
// 改了就同時寫 localStorage 和網址（replaceState，不多一筆上一頁）；網址只放日期與城市。
// 計算全在 features/my-trip/lib/plan.ts（純函式、有單元測試）；即時資料（預報、匯率、地震）由伺服器傳進來（live），這裡不另外 fetch。

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const field = "mt-1 block w-full min-h-11 rounded-sm border border-(--border) bg-(--bg) px-3 text-base text-(--text) focus-visible:border-(--accent) outline-hidden";

function BlockView({ id, title, block }: { id: string; title: string; block: Block }) {
  return (
    <section aria-labelledby={`${id}-h`} className="py-5 first:pt-0" data-testid={id}>
      <h2 id={`${id}-h`} className="text-xs tracking-widest text-(--muted)">
        {title}
      </h2>
      <p className={`mt-1.5 text-base font-light leading-relaxed text-pretty ${block.tone === "warn" ? "text-(--warn)" : "text-(--text)"}`}>{block.headline}</p>
      {block.lines.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {block.lines.map((l) => (
            <li key={l.key} className="text-sm font-light leading-relaxed text-(--muted) text-pretty">
              {l.href ? (
                <Link href={l.href as Route} className={`${link} max-sm:inline-block max-sm:py-3.5 max-sm:-my-2`}>
                  {l.text}
                  <span aria-hidden> →</span>
                </Link>
              ) : (
                l.text
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function TripPlanner({ normals, koyo, live }: { normals: Normals; koyo: KoyoNotes; live: TripLive }) {
  const params = useSearchParams();
  const [stored, setStored] = useLocalStorage(STORAGE_KEY);
  const [edited, setEdited] = useState<Trip | null>(null);
  const fromUrl = parseTrip((k) => params.get(k));
  const saved = decodeStored(stored);
  const trip = edited ?? fromUrl ?? saved ?? exampleTrip(live.today);
  const isExample = !edited && !fromUrl && !saved;

  const update = (next: Trip | null) => {
    if (!next) return;
    setEdited(next);
    setStored(encodeStored(next));
    history.replaceState(null, "", `?${tripQuery(next)}`);
  };
  const clear = () => {
    setEdited(null);
    setStored("");
    history.replaceState(null, "", location.pathname);
  };
  // 日期欄清空（手機按刪除鍵）時不動，不要把行程縮成一天
  const setFrom = (v: string) => {
    if (!v) return;
    // 出發日改到回程之後：回程跟著往後移，天數不變
    const len = tripLength(trip.from, trip.to);
    update(normalizeTrip(v, v > trip.to ? addDays(v, len - 1) : trip.to, trip.cities));
  };
  const setTo = (v: string) => {
    if (v) update(normalizeTrip(trip.from, v, trip.cities));
  };
  const toggle = (id: Trip["cities"][number]) => update({ ...trip, cities: trip.cities.includes(id) ? trip.cities.filter((c) => c !== id) : [...trip.cities, id] });

  const full = trip.cities.length >= MAX_CITIES;
  const shareUrl = `${SITE_URL}/tools/my-trip?${tripQuery(trip)}`;
  const klook = isExample ? null : tripKlook(trip); // 自己填了行程才出現；設定檔沒填連結就是 null（2026-12-13 Klook 聯盟連結）

  return (
    <div>
      <form className="rounded-sm border border-(--border) bg-(--surface) p-4 sm:p-5" onSubmit={(e) => e.preventDefault()} aria-label="填寫行程">
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm text-(--muted)">
            出發日
            <input type="date" className={field} value={trip.from} min="2022-01-01" max="2099-12-31" onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="text-sm text-(--muted)">
            回程日
            <input type="date" className={field} value={trip.to} min={trip.from} max={addDays(trip.from, MAX_DAYS - 1)} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <fieldset className="mt-4">
          <legend className="text-sm text-(--muted)">要去的城市（最多 {MAX_CITIES} 個）</legend>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {JP_WEATHER_CITIES.map((c) => {
              const on = trip.cities.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  disabled={!on && full}
                  onClick={() => toggle(c.id)}
                  className={`min-h-11 min-w-12 rounded-sm border px-2.5 text-base sm:text-sm transition-colors disabled:opacity-40 ${on ? "border-(--accent) bg-(--accent-lt) text-(--accent)" : "border-(--border) text-(--text) hover:border-(--accent)"}`}
                >
                  {c.zh}
                </button>
              );
            })}
          </div>
        </fieldset>
      </form>

      <div className="mt-6" aria-live="polite">
        <p className="text-lg font-light leading-relaxed text-(--text) text-pretty" data-testid="trip-summary">
          {isExample && <span className="mr-1 text-sm text-(--muted)">範例：</span>}
          {summaryLine(trip, live.today)}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <CopyText text={shareUrl} label="複製分享連結" />
          {!isExample && (
            <button type="button" onClick={clear} className="inline-flex min-h-11 items-center px-3 text-sm text-(--muted) hover:text-(--accent)">
              清除我的行程
            </button>
          )}
        </div>
      </div>

      <div className="mt-8 divide-y divide-(--border) border-t border-(--border) pt-5">
        <BlockView id="trip-weather" title="天氣・穿著" block={weatherBlock(trip, normals, live.forecast)} />
        <BlockView id="trip-holiday" title="假日・人潮" block={holidayBlock(trip)} />
        <BlockView id="trip-season" title="櫻花・紅葉" block={seasonBlock(trip, koyo)} />
        <BlockView id="trip-jpy" title="日圓匯率" block={jpyBlock(live.jpy)} />
        <BlockView id="trip-quake" title="最近地震" block={quakeBlock(trip, live.quake)} />
        <BlockView id="trip-prep" title="出發前準備" block={prepBlock(trip)} />
      </div>
      {klook && (
        <div className="border-t border-(--border) pt-4" data-testid="trip-klook">
          <AffiliateLink url={klook.esim} track="klook-esim-trip" icon="📶" className="mt-0">
            日本 eSIM
          </AffiliateLink>
          {klook.attraction && (
            <AffiliateLink url={klook.attraction.url} track="klook-attraction-trip" icon="🎟️" className="mt-2">
              {klook.attraction.city}景點門票・體驗
            </AffiliateLink>
          )}
        </div>
      )}
    </div>
  );
}
