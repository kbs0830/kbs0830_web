"use client";

import { useState } from "react";
import SortControl, { type SortOption } from "@/shared/ui/SortControl";
import { compareBy, useSortState } from "@/shared/client/use-sort";
import { clampKg, compare, daysText, kgText, nt, verdict, within, type Dims, type Quote } from "@/features/tw-jp-parcel/lib/compare";
import { CHECKED, CUSTOMS_NOTES, MAX_KG, METHODS, SRC, STEP_KG, type MethodId } from "@/features/tw-jp-parcel/data/rates";

// 台灣寄日本包裹運費比較：輸入重量（0.5 刻度）→ 白話結論＋每種方式一條長條（點開看含什麼、限制、官方出處）。
// 全部在瀏覽器算（價格是靜態資料、不呼叫任何 API）；排名可以切換「便宜 → 貴」「快 → 慢」。計算在 lib/compare.ts（有單元測試）。
const btn = "grid min-w-11 min-h-11 place-items-center rounded-sm border border-(--border) text-(--text) hover:border-(--accent) disabled:opacity-30 disabled:hover:border-(--border)";
const chip = "min-h-11 shrink-0 whitespace-nowrap px-3 rounded-sm border text-sm text-left";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const field = "min-h-11 w-full min-w-0 rounded-sm border border-(--field-border) bg-(--surface) px-3 text-right font-mono text-base text-(--text) outline-hidden focus-visible:border-(--accent)";

const SORTS: readonly SortOption<"cost" | "days">[] = [
  { key: "cost", label: "運費", asc: "便宜 → 貴", desc: "貴 → 便宜" },
  { key: "days", label: "天數", asc: "快 → 慢", desc: "慢 → 快" },
];
const PRESETS = [0.5, 1, 2, 5, 10, 20];
const DAY_LIMITS: { label: string; days: number | null }[] = [
  { label: "不限", days: null },
  { label: "3 天內", days: 3 },
  { label: "10 天內", days: 10 },
];

const num = (v: string) => (v === "" ? 0 : Math.max(0, Math.round(Number(v) * 10) / 10) || 0);

function Bar({ q, max, cheapest, fastest, dim, open, onToggle }: { q: Quote; max: number; cheapest: boolean; fastest: boolean; dim: boolean; open: boolean; onToggle: () => void }) {
  const m = METHODS[q.id];
  const blocked = q.twd == null;
  const pct = !blocked && max > 0 ? Math.max(3, (q.twd! / max) * 100) : 0;
  return (
    <li data-testid={`tp-bar-${q.id}`} data-best={cheapest || undefined} data-fast={fastest || undefined} data-blocked={blocked || undefined} className={dim && !blocked ? "opacity-55" : undefined}>
      {/* 按鈕文字在內層 span：oxlint 看不到巢狀文字；加 aria-label 會讓 axe 的 label-content-name-mismatch 失敗 */}
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
      <button type="button" aria-expanded={open} onClick={onToggle} className="block min-h-11 w-full rounded-sm text-left hover:bg-(--bg)/60">
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 text-sm text-(--text)">
            {q.name}
            {cheapest && <span className="ml-2 whitespace-nowrap rounded-sm bg-(--accent) px-1.5 py-0.5 text-[11px] text-(--bg)">最便宜</span>}
            {fastest && <span className="ml-2 whitespace-nowrap rounded-sm border border-(--accent) px-1.5 py-0.5 text-[11px] text-(--accent)">最快</span>}
          </span>
          <span className={`shrink-0 font-mono text-base tabular-nums ${blocked ? "text-(--muted)" : "text-(--text)"}`}>{blocked ? "不能寄" : nt(q.twd!)}</span>
        </span>
        {!blocked && (
          <span aria-hidden className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-(--bg)">
            <span className={`block h-full rounded-full bg-(--accent) transition-[width] duration-300 ease-(--ease-ma) ${cheapest ? "" : "opacity-35"}`} style={{ width: `${pct}%` }} />
          </span>
        )}
        <span className="mt-1 flex items-baseline justify-between gap-3 text-xs font-light text-(--muted)">
          <span className="min-w-0 text-pretty">{blocked ? q.blocked : `約 ${daysText(q)}・${m.blurb}`}</span>
          <span aria-hidden className="shrink-0">{open ? "收起 −" : "詳細 +"}</span>
        </span>
      </button>
      {open && (
        <div className="mt-1 space-y-2 rounded-sm border border-(--border) bg-(--bg) p-3 text-xs font-light leading-relaxed text-(--muted)" data-testid={`tp-detail-${q.id}`}>
          <p className="text-pretty">
            計費重量 {kgText(q.billedKg)}・每件限 {m.maxKg} 公斤・{m.daysNote}
          </p>
          <p className="text-pretty">{m.detail}</p>
          <p>
            官方出處（{CHECKED} 查證）：
            {m.src.map((s, i) => (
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

export default function ParcelCalc() {
  const [kg, setKg] = useState(1);
  const [dims, setDims] = useState<Dims>({ lengthCm: 0, widthCm: 0, heightCm: 0 });
  const [budget, setBudget] = useState(0);
  const [maxDays, setMaxDays] = useState<number | null>(null);
  const [open, setOpen] = useState<MethodId | null>(null);
  const [sort, setSort] = useSortState("sort", ["cost", "days"] as const, { key: "cost", dir: "asc" });

  const hasDims = dims.lengthCm > 0 && dims.widthCm > 0 && dims.heightCm > 0;
  const parcel = { kg, dims: hasDims ? dims : null };
  const c = compare(parcel);
  const opts = { budget: budget || null, maxDays };
  const okIds = new Set(within(c, opts).map((q) => q.id));
  const constrained = !!(budget || maxDays);
  const key = sort.key === "cost" ? (q: Quote) => q.twd : (q: Quote) => q.daysMin * 100 + q.daysMax;
  const shown = [...c.quotes.filter((q) => q.twd != null)].sort(compareBy(key, sort.dir)).concat(c.quotes.filter((q) => q.twd == null));
  const max = Math.max(...c.usable.map((q) => q.twd!), 1);
  const setDim = (k: keyof Dims, v: string) => setDims((d) => ({ ...d, [k]: num(v) }));

  return (
    <div className="space-y-6">
      <section aria-labelledby="tp-input-h" className="space-y-4">
        <h2 id="tp-input-h" className="text-sm font-normal tracking-wide text-(--text)">
          包裹多重
        </h2>
        <div className="flex items-center justify-between gap-3 border-y border-(--border) py-1.5">
          <span className="text-sm text-(--text)">
            重量
            <span className="block text-xs font-light text-(--muted)">連包裝一起秤，0.5 公斤一格</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <button type="button" className={btn} aria-label="重量減 0.5 公斤" disabled={kg <= STEP_KG} onClick={() => setKg(clampKg(kg - STEP_KG))}>
              −
            </button>
            <span className="w-20 text-center font-mono tabular-nums text-(--accent)" data-testid="tp-kg">
              {kg} 公斤
            </span>
            <button type="button" className={btn} aria-label="重量加 0.5 公斤" disabled={kg >= MAX_KG} onClick={() => setKg(clampKg(kg + STEP_KG))}>
              +
            </button>
          </span>
        </div>
        <div className="filter-scroll -mx-6 flex gap-2 overflow-x-auto px-6 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" data-testid="tp-presets">
          {PRESETS.map((p) => (
            <button key={p} type="button" aria-pressed={kg === p} onClick={() => setKg(p)} className={`${chip} ${kg === p ? "border-(--accent) bg-(--accent-light) text-(--text)" : "border-(--border) text-(--text) hover:border-(--accent)"}`}>
              {p} 公斤
            </button>
          ))}
        </div>

        <details className="group/d border-b border-(--border)">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-light text-(--muted) [&::-webkit-details-marker]:hidden">
            <span>有外箱尺寸？（大箱子會被材積重量加價）</span>
            <span aria-hidden className="transition-transform duration-300 ease-(--ease-ma) group-open/d:rotate-45">+</span>
          </summary>
          <div className="pb-3">
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["lengthCm", "長"],
                  ["widthCm", "寬"],
                  ["heightCm", "高"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="min-w-0 text-xs font-light text-(--muted)">
                  {label}（公分）
                  <input type="number" inputMode="decimal" min={0} max={300} step={1} value={dims[k] || ""} placeholder="0" data-testid={`tp-dim-${k}`} onChange={(e) => setDim(k, e.target.value)} className={`${field} mt-1`} />
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs font-light leading-relaxed text-(--muted) text-pretty">
              航空、水陸、EMS 的運費用「實際重量」與「長×寬×高÷6,000」較重的那個算（官網 102 年 3 月起）。{hasDims ? `你的箱子材積重量約 ${Math.round((dims.lengthCm * dims.widthCm * dims.heightCm) / 600) / 10} 公斤。` : "三格都填才會算。"}
            </p>
          </div>
        </details>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-light text-(--muted)">
            預算上限（新臺幣，不填就不限）
            <input type="number" inputMode="numeric" min={0} max={9999} step={50} value={budget || ""} placeholder="不限" data-testid="tp-budget" onChange={(e) => setBudget(Math.min(9999, Math.max(0, Math.round(Number(e.target.value)) || 0)))} className={`${field} mt-1`} />
          </label>
          <div>
            <p className="text-xs font-light text-(--muted)">最慢可以等</p>
            <div className="mt-1 flex gap-2" data-testid="tp-days">
              {DAY_LIMITS.map((d) => (
                <button key={d.label} type="button" aria-pressed={maxDays === d.days} onClick={() => setMaxDays(d.days)} className={`${chip} flex-1 text-center ${maxDays === d.days ? "border-(--accent) bg-(--accent-light) text-(--text)" : "border-(--border) text-(--text) hover:border-(--accent)"}`}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="tp-result-h" className="rounded-sm border border-(--border) bg-(--surface) p-4" data-testid="tp-result">
        <h2 id="tp-result-h" className="sr-only">
          結論與各種寄法的運費
        </h2>
        <p aria-live="polite" className="text-lg font-light leading-relaxed text-(--text) text-pretty" data-testid="tp-verdict">
          {verdict(c, parcel, opts)}
        </p>
        <p className="mt-2 text-xs font-light text-(--muted)" data-testid="tp-source">
          郵資：中華郵政官網 {CHECKED} 查證，不含緊急情況附加費
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-(--border) pt-3">
          <p className="text-xs font-light text-(--muted)">點一條看含什麼、限制、官方出處；橫條越長運費越貴</p>
          <SortControl options={SORTS} value={sort} onChange={setSort} />
        </div>
        <ul className="mt-3 space-y-3" data-testid="tp-bars">
          {shown.map((q) => (
            <Bar key={q.id} q={q} max={max} cheapest={q.id === c.cheapest?.id} fastest={q.id === c.fastest?.id && !c.same} dim={constrained && !okIds.has(q.id)} open={open === q.id} onToggle={() => setOpen(open === q.id ? null : q.id)} />
          ))}
        </ul>
        {constrained && <p className="mt-3 text-xs font-light text-(--muted)">淡色的是不符合你設的預算或天數。</p>}
        <p className="mt-4 border-t border-(--border) pt-3 text-xs font-light leading-relaxed text-(--muted) text-pretty" data-testid="tp-private">
          黑貓、順豐、FedEx、DHL 等民營快遞：官網沒有公開「重量 → 單一價格」的價目表，這裡不列也不猜，需要請直接詢價。以上是中華郵政官網 {CHECKED} 的資費，不含每月公告的緊急情況附加費，實際以郵局櫃台為準。
        </p>
      </section>

      <details className="group/c border-y border-(--border)" data-testid="tp-customs">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-light text-(--text) [&::-webkit-details-marker]:hidden">
          <span>寄之前要知道：日本關稅與禁寄品</span>
          <span aria-hidden className="transition-transform duration-300 ease-(--ease-ma) group-open/c:rotate-45">+</span>
        </summary>
        <div className="space-y-3 pb-4 text-xs font-light leading-relaxed text-(--muted)">
          <ul className="list-disc space-y-1.5 pl-5">
            {CUSTOMS_NOTES.map((t) => (
              <li key={t} className="text-pretty">
                {t}
              </li>
            ))}
          </ul>
          <p className="text-pretty">
            出處（{CHECKED} 查證）：
            {[SRC.customsLow, SRC.customsPost, SRC.customsPersonal].map((s, i) => (
              <span key={s.url}>
                {i > 0 && "、"}
                <a href={s.url} target="_blank" rel="noopener noreferrer" className={link}>
                  {s.label}
                </a>
              </span>
            ))}
          </p>
          <p className="text-pretty">
            禁寄：含鋰電池的 3C 產品、行動電源、壓縮或液化氣體、易燃物、刀劍棍棒等危險物品不能寄；違規以空運寄送，依民航法可處新臺幣 2 萬至 10 萬元罰鍰。各國禁寄項目請看{" "}
            <a href={SRC.prohibited.url} target="_blank" rel="noopener noreferrer" className={link}>
              中華郵政禁寄物品說明
            </a>
            ，不確定就問郵局。
          </p>
        </div>
      </details>
    </div>
  );
}
