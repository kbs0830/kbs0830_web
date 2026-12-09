"use client";

import { useRef, useState } from "react";
import { monthDay as md, nf } from "@/shared/format";

// 自家雷達「航班號查詢」（2026-12-09，使用者：輸入航班號，看自家雷達有沒有收到過、哪幾天收到）。/radar、/en/radar 共用。
// 資料：/api/radar/flight（scripts/lib/radar-callsigns.js 的索引：日期 → 商用航班呼號，留 120 天）。
// ⚠️ 隱私：只顯示「N 天中有 M 天收到、最近一次哪天」和一排日期格——不顯示時間（到分鐘）、位置、高度、軌跡。
// 為什麼放在 /radar 底下、不另開頁：查的是這台雷達自己的紀錄，離開 /radar 就沒有上下文；功能也只有一個輸入框，
// 不值得一個獨立工具頁（工具頁要登記 tool-registry、sitemap、llms.txt，還要自己的說明與 FAQ）。

type Result = { flight: string; days: number; hits: number; last: string | null; from: string | null; to: string | null; dates: string[] };

const isResult = (x: unknown): x is Result => {
  const r = x as Partial<Result> | null;
  return !!r && typeof r.flight === "string" && typeof r.days === "number" && typeof r.hits === "number" && Array.isArray(r.dates);
};

/** from（含）到 last（含）的每一天，YYYY-MM-DD；用 UTC 算日期加減，不受瀏覽器時區影響 */
function dayRange(from: string, to: string): string[] {
  const out: string[] = [];
  const end = Date.parse(`${to}T00:00:00Z`);
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= end && out.length < 400; t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

export default function RadarFlightLookup({ en = false }: { en?: boolean }) {
  const [q, setQ] = useState("");
  const [state, setState] = useState<{ loading: boolean; result?: Result; error?: string }>({ loading: false });
  const ctrlRef = useRef<AbortController | null>(null);

  const run = async () => {
    const query = q.trim();
    if (!query) return;
    ctrlRef.current?.abort();
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setState({ loading: true });
    try {
      const res = await fetch(`/api/radar/flight?q=${encodeURIComponent(query)}`, { signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(10_000)]) });
      const json: unknown = await res.json().catch(() => null);
      if (res.ok && isResult(json)) setState({ loading: false, result: json });
      else if (res.status === 400) setState({ loading: false, error: en ? "That doesn't look like a flight number. Try something like CI104 or EVA2195." : "看不懂這個班號，試試 CI104 或 EVA2195 這種寫法。" });
      else if (res.status === 429) setState({ loading: false, error: en ? "Too many lookups. Try again in a minute." : "查太多次了，一分鐘後再試。" });
      else setState({ loading: false, error: en ? "The lookup failed. Try again later." : "查詢失敗，晚點再試。" });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setState({ loading: false, error: en ? "Couldn't reach the server. Try again later." : "連不上伺服器，晚點再試。" });
    }
  };

  const r = state.result;
  const hit = new Set(r?.dates ?? []);
  const range = r?.from && r.to ? dayRange(r.from, r.to) : [];

  return (
    <div data-testid="radar-flight-lookup">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <label className="flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
          {en ? "Flight number" : "班號 · Flight number"}
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="CI104"
            maxLength={20}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="w-44 min-h-11 bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-base text-(--text) font-mono uppercase placeholder:normal-case focus:outline-hidden focus:border-(--accent)"
          />
        </label>
        <button
          type="submit"
          disabled={state.loading}
          className="mb-px min-h-11 px-4 text-sm border border-(--accent) text-(--accent) rounded-sm hover:bg-(--accent-lt) transition-colors disabled:opacity-50"
        >
          {state.loading ? (en ? "Looking up…" : "查詢中…") : en ? "Look up" : "查詢"}
        </button>
      </form>

      <div className="mt-6" aria-live="polite">
        {state.error && <p className="text-sm text-(--warn) font-light">{state.error}</p>}
        {r && (
          <>
            <p className="text-base font-light text-(--text) leading-relaxed text-pretty" data-testid="radar-flight-result">
              <span className="font-mono">{r.flight}</span>
              {en ? ": " : "："}
              {r.days === 0
                ? en
                  ? "there are no records yet."
                  : "還沒有紀錄。"
                : r.hits === 0
                  ? en
                    ? `not received on any of the ${nf.format(r.days)} days recorded.`
                    : `記錄的 ${nf.format(r.days)} 天裡都沒收到。`
                  : en
                    ? `received on ${nf.format(r.hits)} of the ${nf.format(r.days)} days recorded; most recently on ${md(r.last!)}.`
                    : `記錄的 ${nf.format(r.days)} 天中，有 ${nf.format(r.hits)} 天收到，最近一次是 ${md(r.last!)}。`}
            </p>
            {range.length > 0 && r.hits > 0 && (
              <figure className="mt-4">
                {/* 一天一格：收到的那天塗滿。只有日期，沒有時間 */}
                <ul aria-hidden className="flex flex-wrap gap-[3px]">
                  {range.map((d) => (
                    <li key={d} title={`${md(d)}${hit.has(d) ? (en ? " received" : " 收到") : ""}`} className={`size-2.5 rounded-[1px] ${hit.has(d) ? "bg-(--accent)" : "bg-(--border)"}`} />
                  ))}
                </ul>
                <p className="sr-only">{(en ? "Days received: " : "收到的日子：") + r.dates.map(md).join(en ? ", " : "、")}</p>
                <figcaption className="mt-2 flex justify-between text-[11px] text-(--muted) font-mono">
                  <span>{md(range[0])}</span>
                  <span>{md(range.at(-1)!)}</span>
                </figcaption>
              </figure>
            )}
            {r.days > 0 && r.hits === 0 && (
              <p className="mt-2 text-xs text-(--muted) font-light leading-relaxed">
                {en
                  ? "Maybe it didn't fly near Kaohsiung on those days, or the airline's radio callsign uses a different number from the ticket (try the callsign instead, e.g. EVA2195)."
                  : "可能是那幾天沒飛經高雄附近，或這家航空公司的無線電呼號跟機票上的班號數字不同（可以改用呼號查，例如 EVA2195）。"}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
