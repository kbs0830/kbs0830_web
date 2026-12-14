"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useJson } from "@/shared/client/hooks";
import { compareBy, useSortState } from "@/shared/client/use-sort";
import { nf, twStamp } from "@/shared/format";
import { SITE_URL } from "@/shared/site/site";
import Reveal from "@/shared/ui/Reveal";
import SortControl, { type SortOption } from "@/shared/ui/SortControl";
import CardDownload from "@/shared/tool-kit/CardDownload";
import { isJpyRate } from "@/features/jpy/lib/jpy-rate-guard";
import type { JpyRate } from "@/features/jpy/lib/jpy-rate";
import { bestCashSell } from "@/features/jpy/lib/yen-card";
import { outfitFor } from "@/features/japan-weather/lib/outfit";
import { KIND_LABEL, RATING } from "@/features/leave-planner/lib/labels";
import { TW_LONG } from "@/features/jp-holidays/lib/tw-jp-holidays";
import CompareCard, { CARD_H, CARD_W } from "@/features/japan-compare/components/CompareCard";
import {
  DEFAULT_CITIES,
  DEFAULT_DAYS,
  DEFAULT_START,
  MAX_CITIES,
  MAX_DAYS,
  MIN_CITIES,
  MIN_DAYS,
  PRESETS,
  SOURCE_TEXT,
  TW_ORIGINS,
  deg,
  extreme,
  fmtDay,
  fmtRange,
  japanCrowd,
  parseCities,
  parseDate,
  parseDays,
  rankValue,
  spansMonths,
  totalFlights,
  tripEnd,
  tripMonth,
  type CompareCity,
  type RankKey,
} from "@/features/japan-compare/lib/compare";

// 春節／228 去日本哪個城市比較器（2026-12-14）：選出發日期與 2～3 個城市，並排看常年氣候、穿著、直飛表定班次、日本假期人潮、匯率，最後做一張可以下載的比較卡。
// 輸入放網址（?d=2027-02-04&n=7&c=fk,sapporo,osaka）可以分享；不存任何訪客資料。
// 網址參數用 useSyncExternalStore 讀、不用 useSearchParams（靜態頁裡後者會讓整頁只輸出 fallback，搜尋引擎看不到比較結果）；伺服器與水合前是預設值。

const noop = () => () => {};
const chip = "min-h-11 min-w-11 shrink-0 rounded-sm border px-3 text-sm outline-hidden focus-visible:border-(--accent)";
const chipOn = "border-(--accent) bg-(--accent) text-(--bg)";
const chipOff = "border-(--field-border) text-(--text) hover:border-(--accent) hover:text-(--accent)";
const field = "min-h-11 rounded-sm border border-(--field-border) bg-(--surface) px-3 text-base sm:text-sm font-light text-(--text) outline-hidden focus-visible:border-(--accent)";
const host = SITE_URL.replace(/^https?:\/\//, "");

const TEMP_MIN = -12;
const TEMP_MAX = 36;
const RAIN_MAX = 24;
const pct = (v: number, lo: number, hi: number) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100))}%`;

function Section({ id, title, note, children }: { id: string; title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={`jcs-${id}`} className="space-y-3">
      <h2 id={`jcs-${id}`} className="font-serif text-xl font-light text-(--text)">
        {title}
      </h2>
      {children}
      {note && <p className="text-xs font-light leading-relaxed text-(--muted)">{note}</p>}
    </section>
  );
}

const rowGrid = "grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1";

function TempRows({ cities, month }: { cities: CompareCity[]; month: number }) {
  return (
    <div className="space-y-3" data-testid="jc-temp">
      {cities.map((c) => {
        const m = c.months[month - 1];
        return (
          <div key={c.id} className={rowGrid}>
            <span className="text-base text-(--text)">{c.zh}</span>
            <span className="min-w-0">
              <span className="relative block h-3 rounded-sm bg-(--surface)">
                <span aria-hidden className="absolute inset-y-0 w-px bg-(--field-border)" style={{ left: pct(0, TEMP_MIN, TEMP_MAX) }} />
                <span aria-hidden className="absolute inset-y-0.5 rounded-sm bg-(--accent)" style={{ left: pct(m.low, TEMP_MIN, TEMP_MAX), width: `calc(${pct(m.high, TEMP_MIN, TEMP_MAX)} - ${pct(m.low, TEMP_MIN, TEMP_MAX)})`, minWidth: 4 }} />
              </span>
              <span className="mt-1 block font-mono text-xs text-(--muted)">
                低 {deg(m.low)}° ～ 高 {deg(m.high)}°C
              </span>
            </span>
          </div>
        );
      })}
      <p aria-hidden className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 font-mono text-[11px] text-(--muted)">
        <span />
        <span className="relative block h-4">
          <span className="absolute -translate-x-1/2" style={{ left: pct(0, TEMP_MIN, TEMP_MAX) }}>
            0°
          </span>
          <span className="absolute -translate-x-1/2" style={{ left: pct(20, TEMP_MIN, TEMP_MAX) }}>
            20°
          </span>
          <span className="absolute right-0">{TEMP_MAX}°</span>
        </span>
      </p>
    </div>
  );
}

function RainRows({ cities, month }: { cities: CompareCity[]; month: number }) {
  return (
    <div className="space-y-3" data-testid="jc-rain">
      {cities.map((c) => {
        const m = c.months[month - 1];
        return (
          <div key={c.id} className={rowGrid}>
            <span className="text-base text-(--text)">{c.zh}</span>
            <span className="min-w-0">
              <span className="block h-3 rounded-sm bg-(--surface)">
                <span className="block h-full rounded-sm bg-(--accent)" style={{ width: pct(m.rainyDays, 0, RAIN_MAX), minWidth: 4 }} />
              </span>
              <span className="mt-1 block font-mono text-xs text-(--muted)">
                約 {deg(m.rainyDays)} 天{m.snowDays != null && m.snowDays > 0 ? `，其中雪日數約 ${deg(m.snowDays)} 天` : ""}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function OutfitRows({ cities, month }: { cities: CompareCity[]; month: number }) {
  return (
    <ul className="space-y-3">
      {cities.map((c) => {
        const m = c.months[month - 1];
        const o = outfitFor(m.high, m.low);
        return (
          <li key={c.id} className={rowGrid}>
            <span className="self-start pt-0.5 text-base text-(--text)">{c.zh}</span>
            <span className="min-w-0 text-sm font-light text-(--text)">
              <span className="mr-2 inline-flex min-h-7 items-center rounded-sm border border-(--accent) px-2 text-xs text-(--accent)">{o.tier}</span>
              {o.summary}
              <span className="mt-1 block text-xs text-(--muted)">{o.items.slice(0, 3).join("、")}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function FlightRows({ cities }: { cities: CompareCity[] }) {
  const max = Math.max(1, ...cities.flatMap((c) => TW_ORIGINS.map((o) => c.flights[o.code])));
  return (
    <div className="space-y-5" data-testid="jc-flights">
      {cities.map((c) => {
        const total = totalFlights(c);
        return (
          <div key={c.id} className="space-y-1.5">
            <p className="text-base text-(--text)">
              {c.zh}
              <span className="ml-2 font-mono text-xs text-(--muted)">
                {c.airports.join("＋")}
                {c.id === "kyoto" ? "（京都沒有機場，用關西）" : ""}
              </span>
            </p>
            {total === 0 ? (
              <p className="text-sm font-light text-(--muted)">目前的表定沒有台灣直飛（要轉機）。</p>
            ) : (
              TW_ORIGINS.map((o) => (
                <div key={o.code} className="grid grid-cols-[3rem_minmax(0,1fr)_4.5rem] items-center gap-x-3">
                  <span className="text-sm font-light text-(--muted)">{o.name}</span>
                  <span className="block h-2.5 rounded-sm bg-(--surface)">
                    <span className="block h-full rounded-sm bg-(--accent)" style={{ width: pct(c.flights[o.code], 0, max) }} />
                  </span>
                  <span className="text-right font-mono text-xs text-(--text)">{c.flights[o.code] > 0 ? `${c.flights[o.code]} 班` : "—"}</span>
                </div>
              ))
            )}
          </div>
        );
      })}
    </div>
  );
}

function HighlightRows({ cities, month }: { cities: CompareCity[]; month: number }) {
  return (
    <ul className="space-y-3">
      {cities.map((c) => {
        const hl = c.months[month - 1].highlights;
        return (
          <li key={c.id} className={rowGrid}>
            <span className="self-start pt-0.5 text-base text-(--text)">{c.zh}</span>
            <span className="min-w-0 text-sm font-light text-(--text)">
              {hl.length === 0 ? <span className="text-(--muted)">這個月沒有收錄固定的活動或花期。</span> : hl.map((t) => <span key={t} className="mb-1 block">{t}</span>)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const RANK_OPTIONS: SortOption<RankKey>[] = [
  { key: "high", label: "平均最高溫", asc: "冷 → 暖", desc: "暖 → 冷" },
  { key: "rain", label: "下雨天數", asc: "少 → 多", desc: "多 → 少" },
  { key: "flights", label: "台灣直飛每週班次", asc: "少 → 多", desc: "多 → 少" },
];
const RANK_KEYS = ["high", "rain", "flights"] as const;

export default function JapanCompare({ cities: all, scheduleUpdated, scheduleTo }: { cities: CompareCity[]; scheduleUpdated: string; scheduleTo: string }) {
  const search = useSyncExternalStore(noop, () => window.location.search, () => "");
  const q = new URLSearchParams(search);
  const [dPick, setD] = useState<string | null>(null);
  const [nPick, setN] = useState<number | null>(null);
  const [cPick, setC] = useState<CompareCity["id"][] | null>(null);
  const start = dPick ?? parseDate(q.get("d")) ?? DEFAULT_START;
  const days = nPick ?? parseDays(q.get("n")) ?? DEFAULT_DAYS;
  const ids = cPick ?? parseCities(q.get("c")) ?? DEFAULT_CITIES;
  const [sort, setSort] = useSortState("sort", RANK_KEYS, { key: "high", dir: "desc" });
  const rateData = useJson<JpyRate>("/api/jpy-rate", undefined, isJpyRate);

  const sync = (d: string, n: number, c: readonly string[]) => {
    const u = new URLSearchParams(window.location.search);
    u.set("d", d);
    u.set("n", String(n));
    u.set("c", c.join(","));
    history.replaceState(history.state, "", `${window.location.pathname}?${u.toString()}${window.location.hash}`);
  };
  const setStart = (d: string, n: number) => {
    setD(d);
    setN(n);
    sync(d, n, ids);
  };
  const setCities = (c: CompareCity["id"][]) => {
    setC(c);
    sync(start, days, c);
  };
  const toggle = (id: CompareCity["id"]) => {
    if (ids.includes(id)) {
      if (ids.length > MIN_CITIES) setCities(ids.filter((x) => x !== id));
    } else setCities(ids.length >= MAX_CITIES ? [...ids.slice(1), id] : [...ids, id]);
  };

  const byId = new Map(all.map((c) => [c.id, c]));
  const cities = ids.map((id) => byId.get(id)).filter((c): c is CompareCity => c !== undefined);
  const month = tripMonth(start, days);
  const end = tripEnd(start, days);
  const crowd = japanCrowd(start, days);
  const twHit = (TW_LONG[Number(start.slice(0, 4))] ?? []).filter((t) => t.end >= start && t.start <= end);

  const warmest = extreme(cities, (c) => c.months[month - 1].high, "max");
  const coldest = extreme(cities, (c) => c.months[month - 1].high, "min");
  const driest = extreme(cities, (c) => c.months[month - 1].rainyDays, "min");

  const bank = rateData && rateData !== "error" ? bestCashSell(rateData.banks) : null;
  const bankAt = bank && rateData && rateData !== "error" ? (rateData.banks.find((b) => b.name === bank.name)?.at ?? 0) : 0;
  const cardRate = bank ? { bank: bank.name, rate: bank.rate, stamp: bankAt ? twStamp(bankAt) : "" } : null;

  const rankRows = all.toSorted((a, b) => compareBy((c: CompareCity) => rankValue(c, month, sort.key), sort.dir)(a, b) || a.zh.localeCompare(b.zh, "zh-Hant"));
  const rankMax = Math.max(1, ...all.map((c) => rankValue(c, month, sort.key)));
  const rankText = (c: CompareCity) => {
    const v = rankValue(c, month, sort.key);
    return sort.key === "high" ? `${deg(v)}°C` : sort.key === "rain" ? `${deg(v)} 天` : v > 0 ? `${v} 班／週` : "無直飛";
  };
  const sources = [...new Set(cities.map((c) => SOURCE_TEXT[c.data]))];
  const rating = RATING.zh[crowd.rating];

  return (
    <div className="space-y-10">
      <div data-testid="jc-summary" className="space-y-3 rounded-sm border border-(--accent) bg-(--surface) p-4">
        <p className="font-mono text-xs tracking-wide text-(--accent)">
          {fmtRange(start, days)}（{days} 天）・以 {month} 月常年值比較
        </p>
        <p className="font-serif text-lg font-light leading-snug text-(--text)">{cities.map((c) => c.zh).join("、")}：{warmest && coldest ? `${warmest.zh}最暖、${coldest.zh}最冷。` : "這幾個城市的氣溫差不多。"}</p>
        <ul className="space-y-1.5 text-sm font-light text-(--text)">
          <li>
            氣溫：{cities.map((c) => `${c.zh} ${deg(c.months[month - 1].low)}～${deg(c.months[month - 1].high)}°C`).join("；")}
          </li>
          {driest && <li>下雨天數最少：{driest.zh}（約 {deg(driest.months[month - 1].rainyDays)} 天）</li>}
          <li>
            高雄直飛（表定每週）：{cities.map((c) => `${c.zh} ${c.flights.KHH > 0 ? `${c.flights.KHH} 班` : "無"}`).join("、")}
          </li>
          <li data-testid="jc-crowd">
            日本人潮：<strong className="font-medium">{rating.name}</strong>（{rating.note}）
          </li>
        </ul>
        <p className="text-xs font-light text-(--muted)">氣溫與下雨天數是常年值、不是預報；直飛班次是表定、不是有票。</p>
      </div>

      <div className="space-y-5">
        <div className="space-y-2">
          <p className="text-sm font-light text-(--muted)">快速選日期</p>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="快速選日期">
            {PRESETS.map((p) => {
              const on = p.start === start && p.days === days;
              return (
                <button key={p.key} type="button" aria-pressed={on} onClick={() => setStart(p.start, p.days)} className={`${chip} ${on ? chipOn : chipOff}`}>
                  {p.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-light text-(--muted)">
              出發日
              <input
                type="date"
                value={start}
                min="2022-01-01"
                max="2099-12-31"
                onChange={(e) => {
                  const d = parseDate(e.target.value);
                  if (d) setStart(d, days);
                }}
                className={field}
              />
            </label>
            <label className="flex items-center gap-2 text-sm font-light text-(--muted)">
              天數
              <select value={days} onChange={(e) => setStart(start, Number(e.target.value))} className={field}>
                {Array.from({ length: MAX_DAYS - MIN_DAYS + 1 }, (_, i) => MIN_DAYS + i).map((n) => (
                  <option key={n} value={n}>
                    {n} 天
                  </option>
                ))}
              </select>
            </label>
          </div>
          {(spansMonths(start, days) || twHit.length > 0) && (
            <p className="text-xs font-light text-(--muted)">
              {twHit.length > 0 && <>台灣官方連假：{twHit.map((t) => `${t.name[0]} ${fmtDay(t.start)}～${fmtDay(t.end)}`).join("、")}。</>}
              {spansMonths(start, days) && <>行程跨月，氣候以 {month} 月計（取行程正中間那天所在的月份）。</>}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-sm font-light text-(--muted)">
            比較哪幾個城市（選 {MIN_CITIES}～{MAX_CITIES} 個，已選 {ids.length} 個）
          </p>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="選城市">
            {all.map((c) => {
              const on = ids.includes(c.id);
              return (
                <button key={c.id} type="button" aria-pressed={on} onClick={() => toggle(c.id)} className={`${chip} ${on ? chipOn : chipOff}`}>
                  {c.zh}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <Section id="temp" title="氣溫" note="長條是平均最低到平均最高；垂直細線是 0°C。">
        <TempRows cities={cities} month={month} />
      </Section>
      <Section id="rain" title="下雨天數" note="日降水量 1 mm 以上的天數（整個月）；雪日數是其中下雪的天數。">
        <RainRows cities={cities} month={month} />
      </Section>
      <Section id="outfit" title="穿什麼" note="依這個月的平均最高、最低溫給的一般建議（以台灣人的體感分區間），不是預報。">
        <OutfitRows cities={cities} month={month} />
      </Section>
      <Section id="crowd" title="日本的假期人潮">
        <p className="text-sm font-light text-(--text)">
          {fmtRange(start, days)}：<strong className="font-medium">{rating.name}</strong>，{rating.note}。
        </p>
        {crowd.periods.length > 0 ? (
          <ul className="space-y-1 text-sm font-light text-(--text)" data-testid="jc-periods">
            {crowd.periods.map((p) => (
              <li key={p.start}>
                {KIND_LABEL.zh[p.kind]}：{fmtDay(p.start)}～{fmtDay(p.end)}，跟你的行程重疊 {p.overlap} 天{p.names.length > 0 ? `（${p.names.join("、")}）` : ""}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm font-light text-(--muted)">這幾天沒有碰到日本的連假。</p>
        )}
        <p className="text-xs font-light text-(--muted)">日本全國同一組日期，所以城市之間評等一樣；各城市的活動、賞櫻、滑雪旺季、外國觀光客造成的擁擠沒有算進去。</p>
      </Section>
      <Section id="flights" title="台灣各機場直飛" note={`交通部 TDX 航空國際航線表定（${scheduleUpdated} 更新，涵蓋到 ${scheduleTo}）換算的每週平均起飛班數。表定不是有票、也不含還沒公布的春節加班機；你選的日期若超過涵蓋範圍，這是目前最近一段的班次，供參考。`}>
        <FlightRows cities={cities} />
      </Section>
      <Section id="events" title="這個月的特色" note="只收查證過的固定日期與時期；花期、紅葉、梅雨每年會變，實際日程請看主辦單位。">
        <HighlightRows cities={cities} month={month} />
      </Section>

      <Reveal>
        <Section id="rate" title="日幣匯率">
          {cardRate ? (
            <p className="text-sm font-light text-(--text)" data-testid="jc-rate">
              ¥10,000 ≈ <strong className="font-medium">NT${nf.format(Math.round(cardRate.rate * 10000))}</strong>（{cardRate.bank}現金賣出，目前幾家裡最便宜；{cardRate.stamp} 抓取）
            </p>
          ) : (
            <p className="text-sm font-light text-(--muted)">{rateData === null ? "讀取今天的匯率…" : "目前讀不到銀行牌價，稍後再試。"}</p>
          )}
          <p className="text-xs font-light text-(--muted)">
            來源：本站<a href="/tools/jpy" className="text-(--accent) underline underline-offset-4">日幣換匯比價</a>（各銀行官方牌價，現金賣出＝去銀行換日幣現鈔的價格），是參考價，實際以銀行當下牌價為準。
          </p>
        </Section>
      </Reveal>

      <Reveal>
        <Section id="card" title="比較卡（可下載分享）" note="下載的是一張 PNG 圖片，內容就是你現在選的日期與城市。">
          <div className="space-y-3">
            <CompareCard cities={cities} month={month} start={start} days={days} rating={crowd.rating} rate={cardRate} host={host} />
            <CardDownload svgId="jc-card" file={`japan-compare-${start}`} width={CARD_W * 2} height={CARD_H * 2} />
          </div>
        </Section>
      </Reveal>

      <Reveal>
        <Section id="rank" title="13 個城市排名" note={`以 ${month} 月的數字排；按城市就會加進上面的比較（最多 ${MAX_CITIES} 個，滿了會換掉最早選的）。直飛班次是台灣四個機場合計。`}>
          <SortControl options={RANK_OPTIONS} value={sort} onChange={setSort} />
          <ol className="space-y-1.5" data-testid="jc-rank">
            {rankRows.map((c) => {
              const on = ids.includes(c.id);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(c.id)}
                    className={`grid min-h-11 w-full grid-cols-[4.5rem_minmax(0,1fr)_5.5rem] items-center gap-x-3 rounded-sm border px-3 text-left outline-hidden focus-visible:border-(--accent) ${on ? "border-(--accent) bg-(--surface)" : "border-(--border) hover:border-(--field-border)"}`}
                  >
                    <span className="text-sm text-(--text)">
                      {c.zh}
                      {on && <span className="sr-only">（比較中）</span>}
                    </span>
                    <span className="block h-2.5 rounded-sm bg-(--surface)">
                      <span className="block h-full rounded-sm bg-(--accent)" style={{ width: pct(Math.max(0, rankValue(c, month, sort.key)), 0, sort.key === "high" ? Math.max(rankMax, 1) : rankMax) }} />
                    </span>
                    <span className="text-right font-mono text-xs text-(--text)">{rankText(c)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="text-xs font-light text-(--muted)">
            常年值來源：{sources.join("；")}。
          </p>
        </Section>
      </Reveal>
    </div>
  );
}
