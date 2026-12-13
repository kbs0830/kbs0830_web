"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { compare, decodePicks, encodePicks, MAX_COUNT, MAX_DAYS, PRESETS, verdict, yen, type Area, type Picks, type Plan, type Segment } from "@/features/jr-pass/lib/calc";
import { NOZOMI_TICKET, type SegId } from "@/features/jr-pass/lib/passes";
import { jrPassKlook } from "@/features/jr-pass/lib/klook";
import AffiliateLink from "@/shared/tool-kit/AffiliateLink";

// JR Pass 划算計算機：選區段（可重複）＋行程天數 → 單買／全國 JR Pass／地區券組合三條長條＋一句白話結論。
// 全部在瀏覽器算、不存輸入；選了什麼寫進網址（replaceState），可以傳給同行的人。
// 區段與票價由 server 傳進來（segments.ts 會 import 整份 japan-intercity，不進 client）；計算在 features/jr-pass/lib/calc.ts
const btn = "grid min-w-11 min-h-11 place-items-center rounded-sm border border-(--border) text-(--text) hover:border-(--accent) disabled:opacity-30 disabled:hover:border-(--border)";
const chip = "min-h-11 shrink-0 whitespace-nowrap px-3 rounded-sm border text-sm text-left";
const AREAS: Area[] = ["east", "kansai", "kyushu", "hokkaido"];

const sameMap = (a: Picks, b: Picks) => encodePicks(a) === encodePicks(b);

function Bar({ plan, title, max, best, testId }: { plan: Plan; title: string; max: number; best: boolean; testId: string }) {
  const pct = max > 0 ? Math.max(2, (plan.yen / max) * 100) : 0;
  return (
    <li data-testid={testId} data-best={best || undefined}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-(--text)">
          {title}
          {best && <span className="ml-2 rounded-sm bg-(--accent) px-1.5 py-0.5 text-[11px] text-(--bg)">最便宜</span>}
        </span>
        <span className={`shrink-0 font-mono text-base tabular-nums ${best ? "text-(--accent)" : "text-(--text)"}`}>{yen(plan.yen)}</span>
      </div>
      <div aria-hidden className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-(--bg)">
        <div className={`h-full rounded-full bg-(--accent) transition-[width] duration-300 ease-(--ease-ma) ${best ? "" : "opacity-35"}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-xs font-light leading-relaxed text-(--muted) text-pretty">{plan.parts.map((p) => `${p.label} ${yen(p.yen)}`).join("＋")}</p>
    </li>
  );
}

export default function JrPassCalc({ segments, areaLabel }: { segments: Segment[]; areaLabel: Record<Area, string> }) {
  const sp = useSearchParams();
  const ids = segments.map((s) => s.id);
  const hasUrl = sp.has("s");
  const [picks, setPicks] = useState<Picks>(() => (hasUrl ? decodePicks(sp.get("s"), ids) : PRESETS[0].picks));
  const [days, setDays] = useState(() => {
    const d = Math.round(Number(sp.get("d")));
    return d >= 1 && d <= MAX_DAYS ? d : PRESETS[0].days;
  });
  const [nozomi, setNozomi] = useState(() => sp.get("nz") === "1");

  const sync = (p: Picks, d: number, nz: boolean) => {
    const q = new URLSearchParams();
    q.set("s", encodePicks(p));
    q.set("d", String(d));
    if (nz) q.set("nz", "1");
    history.replaceState(null, "", `?${q.toString().replaceAll("%2C", ",")}`);
  };
  const update = (next: { picks?: Picks; days?: number; nozomi?: boolean }) => {
    const p = next.picks ?? picks;
    const d = next.days ?? days;
    const nz = next.nozomi ?? nozomi;
    if (next.picks) setPicks(p);
    if (next.days !== undefined) setDays(d);
    if (next.nozomi !== undefined) setNozomi(nz);
    sync(p, d, nz);
  };
  const setCount = (id: SegId, n: number) => update({ picks: { ...picks, [id]: Math.min(MAX_COUNT, Math.max(0, n)) } });

  const c = compare(segments, picks, { days, nozomi });
  const max = Math.max(c.single.yen, c.jrp.yen, c.regional?.yen ?? 0);
  const chosen = segments.filter((s) => (picks[s.id] ?? 0) > 0);
  const needNozomi = chosen.some((s) => NOZOMI_TICKET[s.id]);
  const klook = jrPassKlook(c); // 買 Pass 比單買便宜、而且設定檔有填連結才有值（2026-12-13 Klook 聯盟連結）

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-mono tracking-wide text-(--muted)">常見行程（點一下帶入）</p>
        {/* 手機：一排橫向捲（5 個按鈕疊起來會把結論推出第一屏）；sm 以上換行 */}
        {/* filter-scroll（2026-12-10 健檢 P1-8）：右緣淡出提示還能橫滑（第二顆原本只露「京…」卻沒有任何提示），滑到底就消失 */}
        <div className="filter-scroll -mx-6 mt-2 flex gap-2 overflow-x-auto px-6 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" data-testid="jp-presets">
          {PRESETS.map((p) => {
            const on = sameMap(p.picks, picks) && p.days === days;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => update({ picks: p.picks, days: p.days })}
                className={`${chip} ${on ? "border-(--accent) bg-(--accent-light) text-(--text)" : "border-(--border) text-(--text) hover:border-(--accent)"}`}
              >
                {p.label}
                <span className={`ml-1.5 text-xs ${on ? "text-(--text)" : "text-(--muted)"}`}>{p.days} 天</span>
              </button>
            );
          })}
        </div>
      </div>

      <section aria-labelledby="jp-result-h" className="rounded-sm border border-(--border) bg-(--surface) p-4" data-testid="jp-result">
        <h2 id="jp-result-h" className="sr-only">
          比較結果
        </h2>
        <p aria-live="polite" className="text-lg font-light leading-relaxed text-(--text) text-pretty" data-testid="jp-verdict">
          {verdict(c)}
        </p>
        {c.rides > 0 && (
          <>
            <ul className="mt-4 space-y-4">
              <Bar plan={c.single} title="每段單買" max={max} best={c.best === "single"} testId="jp-bar-single" />
              <Bar plan={c.jrp} title={`全國 JR Pass ${c.jrp.days} 日`} max={max} best={c.best === "jrp"} testId="jp-bar-jrp" />
              {c.regional ? (
                <Bar plan={c.regional} title={`地區券：${c.regional.passes.map((p) => p.short).join("＋")}`} max={max} best={c.best === "regional"} testId="jp-bar-regional" />
              ) : (
                <li data-testid="jp-bar-regional" className="text-sm font-light text-(--muted)">
                  地區券：這些區段沒有涵蓋它們的地區周遊券（東京出發的新幹線只有全國 JR Pass 能用）。
                </li>
              )}
            </ul>
            <p className="mt-4 border-t border-(--border) pt-3 text-xs font-light leading-relaxed text-(--muted) text-pretty">
              共 {c.rides} 段、行程 {days} 天；大人、普通車指定席。
              {c.jrp.yen > c.single.yen && <> 單買還要再多 {yen(c.jrp.yen - c.single.yen)} 的車票，全國 JR Pass 才回本。</>}
              {!nozomi && needNozomi && <> 持全國 JR Pass 這裡算的是改坐ひかり、さくら（不用加錢，但班次較少、停站較多）。</>}
            </p>
            {klook && (
              <AffiliateLink url={klook.url} track="klook-jr-pass" className="mt-1">
                {klook.name}可以在 Klook 買
              </AffiliateLink>
            )}
          </>
        )}
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-3 rounded-sm border border-(--border) px-3 py-1.5">
          <span className="text-sm text-(--text)">
            行程天數
            <span className="block text-xs font-light text-(--muted)">第一趟到最後一趟車</span>
          </span>
          <span className="flex items-center gap-2">
            <button type="button" className={btn} aria-label="天數 -1" disabled={days <= 1} onClick={() => update({ days: days - 1 })}>
              −
            </button>
            <span className="w-12 text-center font-mono tabular-nums text-(--text)" data-testid="jp-days">
              {days} 天
            </span>
            <button type="button" className={btn} aria-label="天數 +1" disabled={days >= MAX_DAYS} onClick={() => update({ days: days + 1 })}>
              +
            </button>
          </span>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border border-(--border) px-3 py-1.5 text-sm text-(--text)">
          <input type="checkbox" className="size-5 shrink-0 accent-(--accent)" checked={nozomi} onChange={(e) => update({ nozomi: e.target.checked })} />
          <span>
            拿 JR Pass 也要坐のぞみ・みずほ
            <span className="block text-xs font-light text-(--muted)">每坐一次加買一張利用券</span>
          </span>
        </label>
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-normal tracking-wide text-(--text)">要搭的區段</h2>
          <button type="button" onClick={() => update({ picks: {} })} className="min-h-11 px-2 text-xs text-(--muted) underline underline-offset-4 hover:text-(--accent)">
            全部清空
          </button>
        </div>
        <p className="text-xs font-light text-(--muted)">同一段來回就按兩次 +。票價是單程、反方向以官方查詢為準。</p>
        {AREAS.map((a) => (
          <div key={a} className="mt-4">
            <h3 className="text-[11px] font-mono tracking-wide text-(--muted)">{areaLabel[a]}</h3>
            <ul className="mt-1 divide-y divide-(--border) border-y border-(--border)" data-testid={`jp-area-${a}`}>
              {segments
                .filter((s) => s.area === a)
                .map((s) => {
                  const n = picks[s.id] ?? 0;
                  return (
                    <li key={s.id} className="flex items-center justify-between gap-3 py-1.5" data-testid="jp-seg" data-seg={s.id}>
                      <span className="min-w-0">
                        <span className={`text-sm ${n ? "text-(--text)" : "text-(--muted)"}`}>
                          {s.from}
                          <span aria-hidden className="mx-1">→</span>
                          <span className="sr-only">到</span>
                          {s.to}
                        </span>
                        <span className="block text-xs font-light text-(--muted) break-keep">
                          {s.train}・<span className="whitespace-nowrap">{yen(s.yen)}</span>
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <button type="button" className={btn} aria-label={`${s.from}到${s.to} 少一次`} disabled={n <= 0} onClick={() => setCount(s.id, n - 1)}>
                          −
                        </button>
                        <span className={`w-5 text-center font-mono tabular-nums ${n ? "text-(--accent)" : "text-(--muted)"}`}>{n}</span>
                        <button type="button" className={btn} aria-label={`${s.from}到${s.to} 多一次`} disabled={n >= MAX_COUNT} onClick={() => setCount(s.id, n + 1)}>
                          +
                        </button>
                      </span>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
