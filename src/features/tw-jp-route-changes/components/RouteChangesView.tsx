"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import type { Route } from "next";
import { useSortState } from "@/shared/client/use-sort";
import SortControl, { type SortOption } from "@/shared/ui/SortControl";
import AnswerBar from "@/shared/tool-kit/AnswerBar";
import { bucketLabel, filterEvents, NO_FILTER, sortEvents, summarize, weekBuckets, type Filter, type SortKey } from "@/features/tw-jp-route-changes/lib/filter";
import { countKinds, KIND_LABEL, KIND_MARK, KIND_ORDER, mdOf, weekRange, type ChangeKind, type EventView } from "@/features/tw-jp-route-changes/lib/kinds";

// 台日直飛航線變化（/tools/tw-jp-route-changes）：週長條圖（點一週只看那週）＋時間軸清單，可以篩台灣機場、日本機場、變化類型，排序可切換。
// 資料在 server 算好（lib/route-events.ts），這裡只做篩選與排序；篩選條件寫進網址（?tw=KHH&jp=OKA&k=start&w=2026-12-28）可以分享。
// 顏色只用強調色一種：往上（新開、加班）＝實心強調色、往下（停飛、減班）＝空心框，位置與文字也不同，不靠顏色分辨。

export type ViewProps = {
  events: EventView[];
  weeks: string[];
  twAirports: string[];
  jpAirports: string[];
  twNames: Record<string, string>;
  jpNames: Record<string, string>;
  coverTo: string;
  /** 比較早就沒排的台灣機場 → 資料到哪天（ISO） */
  airportTo: Record<string, string>;
  /** 表定裡完全沒有變化的台灣機場名稱（沒有篩選鈕，在資料範圍說明） */
  noChange: string[];
};

const chipBase = "min-h-11 px-3 rounded-sm border text-sm font-light transition-colors";
const chipOn = "border-(--accent) bg-(--accent-light) text-(--text)";
const chipOff = "border-(--border) text-(--muted) hover:border-(--accent)";
const field = "min-h-11 min-w-0 rounded-sm border border-(--field-border) bg-(--surface) px-3 text-base sm:text-sm font-light text-(--text) outline-hidden focus-visible:border-(--accent)";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

const SORTS: SortOption<SortKey>[] = [
  { key: "date", label: "日期", asc: "早 → 晚", desc: "晚 → 早" },
  { key: "size", label: "變動班數", asc: "小 → 大", desc: "大 → 小" },
];
const SORT_KEYS = SORTS.map((s) => s.key);

const KINDS = new Set<string>(KIND_ORDER);
const noopSubscribe = () => () => {};

function fromUrl(p: URLSearchParams, props: ViewProps): Filter {
  const tw = p.get("tw");
  const jp = p.get("jp");
  const k = p.get("k");
  const w = p.get("w");
  return {
    tw: tw && props.twAirports.includes(tw) ? tw : null,
    jp: jp && props.jpAirports.includes(jp) ? jp : null,
    kind: k && KINDS.has(k) ? (k as ChangeKind) : null,
    week: w && props.weeks.includes(w) ? w : null,
  };
}

function writeUrl(f: Filter) {
  const q = new URLSearchParams(window.location.search);
  for (const [name, v] of [["tw", f.tw], ["jp", f.jp], ["k", f.kind], ["w", f.week]] as const) {
    if (v) q.set(name, v);
    else q.delete(name);
  }
  const qs = q.toString();
  history.replaceState(history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
}

function Marker({ kind }: { kind: ChangeKind }) {
  const up = kind === "start" || kind === "increase";
  return (
    <span
      aria-hidden
      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-(--accent) text-[11px] leading-none ${up ? "bg-(--accent) text-(--bg)" : "bg-transparent text-(--accent)"}`}
    >
      {KIND_MARK[kind]}
    </span>
  );
}

function EventItem({ e }: { e: EventView }) {
  const codes = [...new Set([...(e.out?.codes ?? []), ...(e.back?.codes ?? [])])];
  return (
    <li data-testid="rc-event" data-kind={e.kind} data-tw={e.tw} data-jp={e.jp} data-week={e.week}>
      <details className="group border-b border-(--border) py-3">
        <summary className="flex min-h-11 cursor-pointer list-none items-start gap-3 [&::-webkit-details-marker]:hidden">
          <Marker kind={e.kind} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-(--text) font-normal">
              <span className="mr-2 font-mono text-[11px] tracking-wide text-(--accent)">{KIND_LABEL[e.kind]}</span>
              {e.airlineName} · {e.twName}⇄{e.jpName}
            </span>
            <span className="mt-1 block text-sm font-light text-(--muted) tabular-nums">{e.text.split("：")[1]}</span>
          </span>
          <span aria-hidden className="mt-1 text-xs text-(--muted) transition-transform group-open:rotate-90">▸</span>
        </summary>
        <div className="mt-2 space-y-2 pl-9 text-sm font-light text-(--muted)">
          <p>
            變化從 {mdOf(e.week)} 那週（{weekRange(e.week)}）開始；班次是「每週單向幾班」，共掛班號只算一次。
            {e.newRoute ? "這條航線在那之前沒有任何航空公司直飛。" : e.kind === "start" ? (e.resumed ? "這家之前飛過、這次是復航。" : "這條航線已有其他航空公司在飛，這是多一家加入。") : ""}
          </p>
          {codes.length > 0 && <p className="font-mono text-xs tracking-wide">班號：{codes.join("、")}</p>}
          <p>
            <Link href={`/tools/direct-flights-japan/${e.tw.toLowerCase()}` as Route} className={link}>
              看 {e.twName} 飛日本的全部直飛
            </Link>
          </p>
        </div>
      </details>
    </li>
  );
}

export default function RouteChangesView(props: ViewProps) {
  const { events, weeks, twAirports, jpAirports, twNames, jpNames, coverTo, airportTo, noChange } = props;
  // 網址參數用 useSyncExternalStore 讀（伺服器端與水合前是空字串＝沒篩選）：不用 useSearchParams，所以不必包 Suspense、靜態 HTML 裡就有完整時間軸
  const urlSearch = useSyncExternalStore(noopSubscribe, () => window.location.search, () => "");
  const [choice, setChoice] = useState<Filter | null>(null);
  const filter = choice ?? fromUrl(new URLSearchParams(urlSearch), props);
  const [touched, setTouched] = useState(false);
  const [sort, setSort] = useSortState<SortKey>("sort", SORT_KEYS, { key: "date", dir: "asc" });

  const update = (patch: Partial<Filter>) => {
    const next = { ...filter, ...patch };
    setChoice(next);
    setTouched(true);
    writeUrl(next);
  };

  // 長條圖與類型計數看「機場條件」篩出來的結果（不受類型、週影響，才看得出各週、各類型在哪）
  const scoped = filterEvents(events, { ...NO_FILTER, tw: filter.tw, jp: filter.jp });
  const buckets = weekBuckets(
    filterEvents(scoped, { ...NO_FILTER, kind: filter.kind }),
    weeks,
  );
  const kindCounts = countKinds(scoped);
  const shown = sortEvents(filterEvents(scoped, { ...NO_FILTER, kind: filter.kind, week: filter.week }), sort.key, sort.dir);
  const maxBar = Math.max(1, ...buckets.map((b) => Math.max(b.up, b.down)));

  const scopeName = [filter.tw ? twNames[filter.tw] : "全部台灣機場", filter.jp ? `⇄ ${jpNames[filter.jp]}` : ""].filter(Boolean).join(" ");
  const end = filter.tw && airportTo[filter.tw] ? airportTo[filter.tw] : coverTo;
  const range = `${mdOf(weeks[0])}～${mdOf(end)}`;
  const answer = summarize(filterEvents(scoped, { ...NO_FILTER, kind: filter.kind, week: filter.week }), scopeName, filter.week ? weekRange(filter.week) : range);
  const short = answer.headline.replace(/的表定班表有 /, "有 ").replace(/^[^：]*：/, "");

  const grouped = sort.key === "date";
  const groups = grouped ? [...Map.groupBy(shown, (e) => e.week)] : [];
  const cutoff = Object.entries(airportTo).filter(([a]) => !filter.tw || a === filter.tw);

  return (
    <div className="space-y-10">
      {/* 白話結論（第一屏） */}
      <section id="rc-result" aria-live="polite" className="rounded-sm border border-(--border) bg-(--surface) p-4 sm:p-5" data-testid="rc-result">
        <p className="text-lg font-light leading-snug text-(--text) sm:text-xl" data-testid="rc-headline">{answer.headline}</p>
        <p className="mt-2 text-sm font-light leading-relaxed text-(--muted)" data-testid="rc-detail">{answer.detail}</p>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="依變化類型篩選">
          <li>
            <button type="button" onClick={() => update({ kind: null })} aria-pressed={filter.kind === null} className={`${chipBase} ${filter.kind === null ? chipOn : chipOff}`}>
              全部 {scoped.length}
            </button>
          </li>
          {KIND_ORDER.map((k) => (
            <li key={k}>
              <button type="button" onClick={() => update({ kind: filter.kind === k ? null : k })} aria-pressed={filter.kind === k} className={`${chipBase} ${filter.kind === k ? chipOn : chipOff}`} data-kind-chip={k}>
                <span aria-hidden className="mr-1 text-xs">{KIND_MARK[k]}</span>
                {KIND_LABEL[k]} {kindCounts[k]}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* 篩機場 */}
      <section id="rc-inputs" aria-label="篩選機場" className="space-y-4">
        <div>
          <p className="mb-2 font-mono text-[11px] tracking-wide text-(--muted)">台灣機場</p>
          <ul className="flex flex-wrap gap-2">
            <li>
              <button type="button" onClick={() => update({ tw: null })} aria-pressed={filter.tw === null} className={`${chipBase} ${filter.tw === null ? chipOn : chipOff}`}>全部</button>
            </li>
            {twAirports.map((a) => (
              <li key={a}>
                <button type="button" onClick={() => update({ tw: filter.tw === a ? null : a })} aria-pressed={filter.tw === a} className={`${chipBase} ${filter.tw === a ? chipOn : chipOff}`} data-tw-chip={a}>
                  {twNames[a]}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <label className="flex flex-wrap items-center gap-2 text-xs font-light text-(--muted)">
          <span className="font-mono text-[11px] tracking-wide">日本機場</span>
          <select value={filter.jp ?? ""} onChange={(e) => update({ jp: e.target.value || null })} className={field} data-testid="rc-jp">
            <option value="">全部（{jpAirports.length} 個）</option>
            {jpAirports.map((a) => (
              <option key={a} value={a}>{jpNames[a]}（{a}）</option>
            ))}
          </select>
        </label>
      </section>

      {/* 週長條圖：點一週只看那週 */}
      <section aria-labelledby="rc-chart-h" className="space-y-3">
        <h2 id="rc-chart-h" className="text-base font-normal text-(--text)">哪一週變動最多</h2>
        <p className="text-sm font-light text-(--muted)">
          每一欄是一週（週一起算）。<span className="text-(--text)">實心往上＝新開、加班</span>，<span className="text-(--text)">空心往下＝停飛、減班</span>。點一欄只看那一週，再點一次取消。
        </p>
        {/* 每週一欄、每欄至少 24px（點得到）：14 週在 320 寬放不下（會把整頁撐出橫向捲動），所以圖自己橫向捲、不撐頁面 */}
        <p className="hidden text-xs font-light text-(--muted) max-[375px]:block">螢幕窄，圖可以左右滑動看全部的週。</p>
        <div className="-mx-1 overflow-x-auto px-1" data-testid="rc-chart-scroll">
        <div className="flex items-stretch gap-px" style={{ minWidth: `${weeks.length * 25}px` }} role="group" aria-label="每週變動" data-testid="rc-chart">
          {buckets.map((b, i) => {
            const on = filter.week === b.week;
            return (
              <button
                key={b.week}
                type="button"
                onClick={() => update({ week: on ? null : b.week })}
                aria-pressed={on}
                aria-label={bucketLabel(b)}
                data-week-bar={b.week}
                disabled={b.total === 0}
                className={`group flex min-w-6 flex-1 flex-col items-center rounded-sm border px-0 pb-1 pt-1 transition-colors disabled:cursor-default ${on ? "border-(--accent) bg-(--accent-light)" : "border-transparent enabled:hover:border-(--border)"}`}
              >
                <span className="flex h-14 w-full flex-col justify-end items-center" aria-hidden>
                  <span className="w-3 rounded-t-[1px] bg-(--accent)" style={{ height: `${(b.up / maxBar) * 100}%`, minHeight: b.up ? 2 : 0 }} />
                </span>
                <span aria-hidden className="h-px w-full bg-(--border)" />
                <span className="flex h-10 w-full flex-col items-center" aria-hidden>
                  <span className="w-3 rounded-b-[1px] border border-t-0 border-(--accent)" style={{ height: `${(b.down / maxBar) * 100}%`, minHeight: b.down ? 3 : 0, borderWidth: b.down ? undefined : 0 }} />
                </span>
                <span className={`mt-1 whitespace-nowrap font-mono text-[9px] tabular-nums leading-none text-(--muted) ${i % 2 ? "max-sm:invisible" : ""}`} aria-hidden>{mdOf(b.week)}</span>
              </button>
            );
          })}
        </div>
        </div>
      </section>

      {/* 時間軸清單 */}
      <section aria-labelledby="rc-list-h" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="rc-list-h" className="text-base font-normal text-(--text)">
            變化一覽<span className="ml-2 text-sm font-light text-(--muted) tabular-nums" data-testid="rc-count">{shown.length} 項</span>
          </h2>
          <SortControl options={SORTS} value={sort} onChange={setSort} />
        </div>
        {filter.week && (
          <p className="text-sm font-light text-(--muted)">
            只看 {weekRange(filter.week)} 這一週。{" "}
            <button type="button" onClick={() => update({ week: null })} className={link}>看全部週</button>
          </p>
        )}
        {shown.length === 0 ? (
          <p className="border border-dashed border-(--border) p-4 text-sm font-light text-(--muted)" data-testid="rc-empty">
            這個條件下表定班表沒有變化。放寬機場或類型再看看。
          </p>
        ) : grouped ? (
          <ol className="space-y-6" data-testid="rc-timeline">
            {groups.map(([week, list]) => (
              <li key={week} data-week-group={week}>
                <h3 className="sticky top-0 z-10 bg-(--bg) py-1 font-mono text-[11px] tracking-[0.15em] text-(--muted)">
                  {weekRange(week)} · {list.length} 項
                </h3>
                <ul>{list.map((e) => <EventItem key={e.id} e={e} />)}</ul>
              </li>
            ))}
          </ol>
        ) : (
          <ul data-testid="rc-timeline">
            {shown.map((e) => (
              <EventItem key={e.id} e={e} />
            ))}
          </ul>
        )}
      </section>

      {/* 資料範圍 */}
      <section aria-labelledby="rc-range-h" className="space-y-2 text-sm font-light leading-relaxed text-(--muted)" data-testid="rc-range">
        <h2 id="rc-range-h" className="text-base font-normal text-(--text)">資料範圍</h2>
        <p>
          這份是航空公司排進班表的未來班次（交通部 TDX 表定），看的是 {mdOf(weeks[0])} 起、每週的班次數，到 {mdOf(coverTo)}。不是已經發生的歷史，也不是即時的飛航狀況。
        </p>
        {noChange.length > 0 && (
          <p data-testid="rc-nochange">{noChange.join("、")}目前的表定班表裡沒有看到新開、停飛或加減班，所以沒有篩選鈕。</p>
        )}
        {cutoff.length > 0 && (
          <p data-testid="rc-cutoff">
            {[...Map.groupBy(cutoff, ([, d]) => d)]
              .map(([d, list]) => `${list.map(([a]) => twNames[a] ?? a).join("、")}的班表只排到 ${mdOf(d)}`)
              .join("；")}
            ，這之後的變化還看不到。沒排到的週不算停飛。
          </p>
        )}
      </section>

      <AnswerBar
        name="rc"
        targetId="rc-result"
        watchId="rc-inputs"
        armed={touched}
        tone="text"
        valueClass="text-(--text)"
        label={scopeName}
        value={short}
        spoken={answer.headline}
        go="看結論"
      />
    </div>
  );
}
