"use client";

import { useState } from "react";
import SortControl, { type SortOption } from "@/shared/ui/SortControl";
import { useSortState } from "@/shared/client/use-sort";
import { compare, MAX_BUS_FARE, MAX_RIDES, verdict, yen, type Option, type TicketId, type Trip } from "@/features/fukuoka-transit-pass/lib/compare";
import { transitKlook } from "@/features/fukuoka-transit-pass/lib/klook";
import AffiliateLink from "@/shared/tool-kit/AffiliateLink";
import { CHECKED, FTCP_FACILITIES, SRC, SUBWAY_ZONES, TOUCH_CAP_YEN, type FacilityId, type Source, type ZoneCounts } from "@/features/fukuoka-transit-pass/data/fares";

// 福岡市內交通票券划算嗎：輸入今天搭幾趟 → 白話結論＋每種票一條長條（點開看含什麼、不含什麼、官方出處）。
// 全部在瀏覽器算（價格是靜態資料、不呼叫任何 API）；排名可以切換「便宜 → 貴」「貴 → 便宜」。計算在 lib/compare.ts（有單元測試）。
const btn = "grid min-w-11 min-h-11 place-items-center rounded-sm border border-(--border) text-(--text) hover:border-(--accent) disabled:opacity-30 disabled:hover:border-(--border)";
const chip = "min-h-11 shrink-0 whitespace-nowrap px-3 rounded-sm border text-sm text-left";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

const SORTS: readonly SortOption<"cost">[] = [{ key: "cost", label: "總花費", asc: "便宜 → 貴", desc: "貴 → 便宜" }];

interface Preset {
  id: string;
  label: string;
  trip: Partial<Trip>;
}
const PRESETS: Preset[] = [
  { id: "light", label: "輕鬆半日：地下鐵 2 趟", trip: { zones: [2, 0, 0, 0] } },
  { id: "city", label: "逛市區：地下鐵 4 趟", trip: { zones: [2, 2, 0, 0] } },
  { id: "even", label: "剛好 640：3 区＋4 区各 1 趟", trip: { zones: [0, 0, 1, 1] } },
  { id: "bus", label: "地下鐵＋巴士 6 趟（每趟先填 240）", trip: { zones: [2, 1, 0, 0], busRides: 6, busFare: 240 } },
  { id: "dazaifu", label: "太宰府來回＋地下鐵 2 趟", trip: { zones: [2, 0, 0, 0], dazaifu: true } },
];
const BASE: Trip = { zones: [0, 0, 0, 0], busRides: 0, busFare: 0, dazaifu: false, touch: true, tourist: true, facilities: [] };

// 每種票「含什麼、不含什麼」（官網原文整理；沒寫清楚的地方明講是假設）
const COVER: Record<TicketId, { text: string; src: Source[] }> = {
  single: { text: "每趟照官方普通券票價付。地下鐵一律照你選的區間（1～4 区）算。", src: [SRC.subwayFare, SRC.trainFare] },
  touch: {
    text: "只算地下鐵。用 Visa、Mastercard、JCB、AMEX、Diners、Discover、銀聯的觸碰卡或手機，進出站各碰一次；同一天車資合計超過 640 日圓就不再加。限同一個卡號、同一個媒體（信用卡實體卡跟手機算兩個，不合併）。",
    src: [SRC.touch],
  },
  "subway-day": { text: "改札當日始發到終電，地下鐵全線（空港線・箱崎線・七隈線）乘り放題。不含巴士與西鐵電車。", src: [SRC.subwayDay] },
  "bus-day": {
    text: "只含西鐵巴士（福岡市內），不含地下鐵與電車。官網用地圖標示範圍、文字沒寫清楚，這裡假設你搭的巴士都在範圍內。地下鐵那份用「單買、封頂或一日券取便宜」算。",
    src: [SRC.busDay],
  },
  ftcp: {
    text: "1 日內地下鐵、西鐵與昭和巴士、JR 與西鐵電車、渡輪乘り放題；外國短期停留者限定，買票要出示護照。含太宰府版多了西鐵 天神〜太宰府。市內版的範圍界線官網文字沒寫清楚，這裡假設你的行程都在範圍內；設施折扣用你勾選的算。",
    src: [SRC.ftcp, SRC.ftcpDetail],
  },
};

function Stepper({ label, value, max = MAX_RIDES, onChange }: { label: string; value: number; max?: number; onChange: (n: number) => void }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <button type="button" className={btn} aria-label={`${label} 少一趟`} disabled={value <= 0} onClick={() => onChange(value - 1)}>
        −
      </button>
      <span className={`w-6 text-center font-mono tabular-nums ${value ? "text-(--accent)" : "text-(--muted)"}`}>{value}</span>
      <button type="button" className={btn} aria-label={`${label} 多一趟`} disabled={value >= max} onClick={() => onChange(value + 1)}>
        +
      </button>
    </span>
  );
}

function Toggle({ checked, onChange, title, sub, testId }: { checked: boolean; onChange: (v: boolean) => void; title: string; sub: string; testId: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border border-(--border) px-3 py-1.5 text-sm text-(--text)">
      <input type="checkbox" aria-label={title} data-testid={testId} className="size-5 shrink-0 accent-(--accent)" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0">
        {title}
        <span className="block text-xs font-light text-(--muted)">{sub}</span>
      </span>
    </label>
  );
}

function diffText(o: Option) {
  if (o.id === "single") return "基準";
  if (o.diff === 0) return "跟單買一樣";
  return o.diff < 0 ? `比單買省 ${yen(-o.diff)}` : `比單買貴 ${yen(o.diff)}`;
}

function Bar({ o, max, best, open, onToggle }: { o: Option; max: number; best: boolean; open: boolean; onToggle: () => void }) {
  const pct = max > 0 ? Math.max(2, (o.total / max) * 100) : 0;
  const cover = COVER[o.id];
  return (
    <li data-testid={`ft-bar-${o.id}`} data-best={best || undefined}>
      {/* 按鈕文字在內層 span（名稱、金額、差額）：oxlint 看不到巢狀文字；加 aria-label 會讓 axe 的 label-content-name-mismatch 失敗（可見文字要包含在名稱裡） */}
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
      <button type="button" aria-expanded={open} onClick={onToggle} className="block min-h-11 w-full rounded-sm text-left hover:bg-(--bg)/60">
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-(--text)">
            {o.name}
            {best && <span className="ml-2 rounded-sm bg-(--accent) px-1.5 py-0.5 text-[11px] text-(--bg)">最便宜</span>}
          </span>
          <span className={`shrink-0 font-mono text-base tabular-nums ${best ? "text-(--accent)" : "text-(--text)"}`}>{yen(o.total)}</span>
        </span>
        <span aria-hidden className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-(--bg)">
          <span className={`block h-full rounded-full bg-(--accent) transition-[width] duration-300 ease-(--ease-ma) ${best ? "" : "opacity-35"}`} style={{ width: `${pct}%` }} />
        </span>
        <span className="mt-1 flex items-baseline justify-between gap-3 text-xs font-light text-(--muted)">
          <span>{diffText(o)}</span>
          <span aria-hidden>{open ? "收起 −" : "含什麼？+"}</span>
        </span>
        {o.note && (
          <span className="mt-0.5 block text-xs font-light text-(--muted) text-pretty" data-testid={`ft-note-${o.id}`}>
            {o.note}
          </span>
        )}
      </button>
      {open && (
        <div className="mt-1 space-y-2 rounded-sm border border-(--border) bg-(--bg) p-3 text-xs font-light leading-relaxed text-(--muted)" data-testid={`ft-detail-${o.id}`}>
          <p className="text-pretty">{o.parts.map((p) => `${p.label} ${p.yen < 0 ? "−" : ""}${yen(Math.abs(p.yen))}`).join("＋").replaceAll("＋ ", "＋")}</p>
          <p className="text-pretty">{cover.text}</p>
          <p>
            官方出處（{CHECKED} 查證）：
            {cover.src.map((s, i) => (
              <span key={s.url}>
                {i > 0 && "、"}
                <a href={s.url} target="_blank" rel="noopener noreferrer" className={link}>
                  {s.label}
                </a>
              </span>
            ))}
          </p>
        </div>
      )}
    </li>
  );
}

export default function TransitPassCalc() {
  const [trip, setTrip] = useState<Trip>({ ...BASE, zones: [2, 2, 0, 0] });
  const [presetId, setPresetId] = useState<string | null>("city");
  const [open, setOpen] = useState<TicketId | null>(null);
  const [sort, setSort] = useSortState("sort", ["cost"] as const, { key: "cost", dir: "asc" });

  const set = (patch: Partial<Trip>) => {
    setTrip((t) => ({ ...t, ...patch }));
    setPresetId(null);
  };
  const setZone = (i: number, n: number) => {
    const zones = [...trip.zones] as unknown as [number, number, number, number];
    zones[i] = Math.min(MAX_RIDES, Math.max(0, n));
    set({ zones: zones as ZoneCounts });
  };
  const toggleFacility = (id: FacilityId) => set({ facilities: trip.facilities.includes(id) ? trip.facilities.filter((f) => f !== id) : [...trip.facilities, id] });

  const c = compare(trip);
  const klook = transitKlook(c); // 建議買一日券／觀光通票、而且設定檔有填連結才有值（2026-12-13 Klook 聯盟連結）
  const shown = sort.dir === "asc" ? c.options : [...c.options].reverse();
  const max = Math.max(...c.options.map((o) => o.total), 1);
  const capPct = Math.min(100, (c.subwayFare / TOUCH_CAP_YEN) * 100);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-mono tracking-wide text-(--muted)">常見行程（點一下帶入）</p>
        <div className="filter-scroll -mx-6 mt-2 flex gap-2 overflow-x-auto px-6 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" data-testid="ft-presets">
          {PRESETS.map((p) => {
            const on = presetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setTrip({ ...BASE, touch: trip.touch, tourist: trip.tourist, ...p.trip } as Trip);
                  setPresetId(p.id);
                }}
                className={`${chip} ${on ? "border-(--accent) bg-(--accent-light) text-(--text)" : "border-(--border) text-(--text) hover:border-(--accent)"}`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      <section aria-labelledby="ft-result-h" className="rounded-sm border border-(--border) bg-(--surface) p-4" data-testid="ft-result">
        <h2 id="ft-result-h" className="sr-only">
          結論與各種票的總花費
        </h2>
        <p aria-live="polite" className="text-lg font-light leading-relaxed text-(--text) text-pretty" data-testid="ft-verdict">
          {verdict(c, trip)}
        </p>

        {c.subwayFare > 0 && (
          <div className="mt-4" data-testid="ft-cap">
            <div className="flex items-baseline justify-between gap-3 text-xs font-light text-(--muted)">
              <span>地下鐵單買累積</span>
              <span className="font-mono tabular-nums text-(--text)">
                {yen(c.subwayFare)} / {yen(TOUCH_CAP_YEN)}
              </span>
            </div>
            <div aria-hidden className="relative mt-1.5 h-2.5 overflow-hidden rounded-full bg-(--bg)">
              <div className="h-full rounded-full bg-(--accent) opacity-70 transition-[width] duration-300 ease-(--ease-ma)" style={{ width: `${capPct}%` }} />
            </div>
            <p className="mt-1 text-xs font-light leading-relaxed text-(--muted) text-pretty" data-testid="ft-cap-caption">
              {c.overCap > 0 ? `已經超過 640 日圓封頂 ${yen(c.overCap)}：多出來的部分觸碰支付或一日券都不用再付。` : c.toCap === 0 ? "剛好 640 日圓：封頂跟單買同價，沒有賺也沒有賠。" : `再搭 ${yen(c.toCap)} 的地下鐵才會碰到 640 日圓封頂；沒到之前，單買一樣便宜。`}
            </p>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-(--border) pt-3">
          <p className="text-xs font-light text-(--muted)">點一條看含什麼、不含什麼</p>
          <SortControl options={SORTS} value={sort} onChange={setSort} />
        </div>
        <ul className="mt-3 space-y-3" data-testid="ft-bars">
          {shown.map((o) => (
            <Bar key={o.id} o={o} max={max} best={o.id === c.best.id} open={open === o.id} onToggle={() => setOpen(open === o.id ? null : o.id)} />
          ))}
        </ul>
        <p className="mt-4 border-t border-(--border) pt-3 text-xs font-light leading-relaxed text-(--muted) text-pretty">
          只算大人、一天內的票（{CHECKED} 官網讀到的價格）。同價時建議單買。巴士一日券、FUKUOKA TOURIST CITY PASS 的使用範圍官網只用地圖標示，這裡假設你的行程都在範圍內。
        </p>
        {klook && (
          <AffiliateLink url={klook.url} track="klook-fukuoka-transit" className="mt-1">
            {klook.name}可以在 Klook 先買
          </AffiliateLink>
        )}
      </section>

      <section aria-labelledby="ft-input-h" className="space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="ft-input-h" className="text-sm font-normal tracking-wide text-(--text)">
            今天搭幾趟
          </h2>
          <button type="button" onClick={() => { setTrip({ ...BASE, touch: trip.touch, tourist: trip.tourist }); setPresetId(null); }} className="min-h-11 px-2 text-xs text-(--muted) underline underline-offset-4 hover:text-(--accent)">
            全部清掉
          </button>
        </div>

        <div>
          <h3 className="text-[11px] font-mono tracking-wide text-(--muted)">地下鐵（一趟＝上車到下車一次）</h3>
          <ul className="mt-1 divide-y divide-(--border) border-y border-(--border)" data-testid="ft-zones">
            {SUBWAY_ZONES.map((z, i) => (
              <li key={z.zone} className="flex items-center justify-between gap-3 py-1.5">
                <span className="min-w-0 text-sm text-(--text)">
                  {z.zone} 區
                  <span className="block text-xs font-light text-(--muted)">
                    {z.range}・<span className="whitespace-nowrap">{yen(z.yen)}</span>
                  </span>
                </span>
                <Stepper label={`地下鐵 ${z.zone} 區`} value={trip.zones[i]} onChange={(n) => setZone(i, n)} />
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs font-light text-(--muted) text-pretty">
            不知道兩站是幾區：用{" "}
            <a href="https://fukuoka-city-subway.jorudan.biz/pc/route" target="_blank" rel="noopener noreferrer" className={link}>
              市交通局的發著・料金検索
            </a>{" "}
            查，區間依距離（3 / 7 / 11 / 15 公里）劃分。
          </p>
        </div>

        <div>
          <h3 className="text-[11px] font-mono tracking-wide text-(--muted)">西鐵巴士（福岡市內）</h3>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3 border-y border-(--border) py-1.5">
            <span className="text-sm text-(--text)">搭幾趟</span>
            <Stepper label="巴士" value={trip.busRides} onChange={(n) => set({ busRides: n })} />
          </div>
          <label className="mt-1 flex items-center justify-between gap-3 border-b border-(--border) py-1.5">
            <span className="min-w-0 text-sm text-(--text)">
              每趟票價（日圓）
              <span className="block text-xs font-light text-(--muted)">巴士依距離計價，沒有單一官方價；填你查到的平均</span>
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_BUS_FARE}
              step={10}
              value={trip.busFare || ""}
              placeholder="0"
              aria-label="巴士每趟票價（日圓）"
              data-testid="ft-bus-fare"
              onChange={(e) => set({ busFare: Math.min(MAX_BUS_FARE, Math.max(0, Math.round(Number(e.target.value)) || 0)) })}
              className="min-h-11 w-24 rounded-sm border border-(--field-border) bg-(--surface) px-3 text-right font-mono text-base text-(--text) outline-hidden focus-visible:border-(--accent)"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Toggle testId="ft-dazaifu" checked={trip.dazaifu} onChange={(v) => set({ dazaifu: v })} title="去太宰府（西鐵電車來回）" sub="天神〜太宰府單程 480 日圓，來回算一次" />
          <Toggle testId="ft-touch" checked={trip.touch} onChange={(v) => set({ touch: v })} title="我會用觸碰支付搭地下鐵" sub="Visa、Mastercard、JCB 等卡或手機，同一張卡" />
          <Toggle testId="ft-tourist" checked={trip.tourist} onChange={(v) => set({ tourist: v })} title="我是外國短期停留旅客" sub="有護照才買得到 FUKUOKA TOURIST CITY PASS" />
        </div>

        {trip.tourist && (
          <div>
            <p className="text-[11px] font-mono tracking-wide text-(--muted)">會去這些地方嗎？（出示 FTCP 有折扣，大人價）</p>
            <div className="mt-2 flex flex-wrap gap-2" data-testid="ft-facilities">
              {FTCP_FACILITIES.map((f) => {
                const on = trip.facilities.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleFacility(f.id)}
                    className={`${chip} ${on ? "border-(--accent) bg-(--accent-light) text-(--text)" : "border-(--border) text-(--text) hover:border-(--accent)"}`}
                  >
                    {f.name}
                    <span className="ml-1.5 text-xs text-(--muted)">−{f.normal - f.off}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <details className="group/t border-y border-(--border)">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-light text-(--muted) [&::-webkit-details-marker]:hidden">
          <span>補充：這頁用到的官方價格（{CHECKED} 查證）</span>
          <span aria-hidden className="transition-transform duration-300 ease-(--ease-ma) group-open/t:rotate-45">+</span>
        </summary>
        <div className="overflow-x-auto pb-3">
          <table className="w-full min-w-0 text-left text-xs font-light text-(--muted)">
            <thead>
              <tr className="text-(--text)">
                <th className="py-1 pr-2 font-normal">項目</th>
                <th className="py-1 pr-2 text-right font-normal">大人</th>
                <th className="py-1 font-normal">出處</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--border)">
              {PRICE_ROWS.map((r) => (
                <tr key={r.name}>
                  <td className="py-1.5 pr-2 text-(--text)">{r.name}</td>
                  <td className="py-1.5 pr-2 text-right font-mono tabular-nums">{r.yen}</td>
                  <td className="py-1.5">
                    <a href={r.src.url} target="_blank" rel="noopener noreferrer" className={link}>
                      {r.srcShort}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

const PRICE_ROWS: { name: string; yen: string; src: Source; srcShort: string }[] = [
  { name: "地下鐵 1～4 區單程", yen: "210／260／300／340", src: SRC.subwayFare, srcShort: "市交通局" },
  { name: "地下鐵 1 日乘車券", yen: "640", src: SRC.subwayDay, srcShort: "市交通局" },
  { name: "觸碰支付每日封頂", yen: "640", src: SRC.touch, srcShort: "市交通局" },
  { name: "西鐵 天神〜太宰府單程", yen: "480", src: SRC.trainFare, srcShort: "西鐵" },
  { name: "西鐵巴士 福岡市內 1 日券", yen: "1,200", src: SRC.busDay, srcShort: "西鐵" },
  { name: "FUKUOKA TOURIST CITY PASS", yen: "2,500", src: SRC.ftcp, srcShort: "GO FUKUOKA" },
  { name: "同上（含太宰府）", yen: "2,800", src: SRC.ftcp, srcShort: "GO FUKUOKA" },
];
