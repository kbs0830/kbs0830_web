"use client";

import { useRef, useState } from "react";
import { decodeMetar, METAR_EXAMPLE, METAR_STATIONS, stationName, type FlightCategory } from "@/features/metar/lib/metar";
import type { Locale } from "@/shared/i18n/config";
import CollapsePanel from "@/shared/ui/CollapsePanel";

// METAR 翻譯機（2026-11-29，使用者：「做一個 METAR 翻譯機，放在小工具，本地分析」）。解碼在 features/metar/lib/metar.ts，
// 這支只有畫面。貼上的電報**只在你的瀏覽器裡解碼**，不會送出去；只有按「載入」才會跟本站要一份原文（再在本機解碼）。
// 顏色只用站上既有的：警示（--warn）＝天氣差的分類、強調色＝VFR。

const CAT_TONE: Record<FlightCategory, string> = {
  VFR: "text-(--accent) border-(--accent)",
  MVFR: "text-(--text) border-(--border)",
  IFR: "text-(--warn) border-(--warn)/60",
  LIFR: "text-(--warn) border-(--warn)",
};

// 最上面一句白話結論（從飛航天氣分類套模板，不寫死天氣；分類的算法在 features/metar/lib/metar.ts）
const HEADLINE = {
  zh: {
    VFR: "能見度好、雲也高，可以目視飛行。",
    MVFR: "勉強可以目視飛行，能見度或雲高開始受限。",
    IFR: "能見度或雲高偏低，要靠儀器飛行。",
    LIFR: "濃霧或很低的雲，是最難飛的天氣。",
  },
  en: {
    VFR: "Good visibility and high clouds: fine for flying by sight.",
    MVFR: "Marginal: flyable by sight, but visibility or cloud height is getting limited.",
    IFR: "Low visibility or low cloud: pilots need instruments.",
    LIFR: "Dense fog or very low cloud: the hardest conditions to fly in.",
  },
} satisfies Record<string, Record<FlightCategory, string>>;

// 最危險現象的結論（B-24）：有雷雨、強陣風、低能見度時，最上面一句先講它，再補飛航天氣分類
function hazardLine(h: string[], gustKt: number | null, en: boolean): string | null {
  if (h.length === 0) return null;
  const parts = h.map((k) =>
    k === "ts" ? (en ? "thunderstorms" : "雷雨") : k === "gust" ? (en ? `strong gusts (up to ${gustKt} kt)` : `強陣風（到 ${gustKt} 節）`) : en ? "very low visibility" : "能見度很低",
  );
  return en ? `Watch out: ${parts.join(", ")}.` : `要注意：${parts.join("、")}。`;
}

export default function MetarDecoder({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [src, setSrc] = useState(METAR_EXAMPLE);
  const [icao, setIcao] = useState("RCKH");
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState("");
  // 預設的是固定範例、不是現在的天氣（B-24）：貼上或載入之後才算「你的電報」
  const [isExample, setIsExample] = useState(true);
  const [liveAt, setLiveAt] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const r = decodeMetar(src, locale);
  const hazard = hazardLine(r.hazards, r.gustKt, en);
  const headline = r.category ? HEADLINE[en ? "en" : "zh"][r.category] : null;

  // 結果在輸入框上方：載入／貼上之後把結果帶回畫面（動態減少時不用平滑捲動）
  function showResult() {
    requestAnimationFrame(() => {
      const el = resultRef.current;
      if (!el || el.getBoundingClientRect().top >= 0) return;
      el.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
  }

  async function load() {
    setLoading(true);
    setNote("");
    try {
      const res = await fetch(`/api/metar?icao=${icao}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(String(res.status));
      const d: { raw?: unknown; at?: unknown } = await res.json();
      if (typeof d.raw !== "string" || typeof d.at !== "number") throw new Error("unexpected shape");
      setSrc(d.raw);
      setIsExample(false);
      setLiveAt(new Date(d.at).toLocaleTimeString(en ? "en-GB" : "zh-TW", { hourCycle: "h23", hour: "2-digit", minute: "2-digit" }));
      showResult();
      setNote(en ? `Loaded the latest ${icao} report (fetched at ${new Date(d.at).toLocaleTimeString("en-GB", { hourCycle: "h23" })})` : `已載入 ${icao} 最新電報（${new Date(d.at).toLocaleTimeString("zh-TW", { hourCycle: "h23" })} 抓到）`);
    } catch {
      setNote(en ? "Could not fetch the latest report. Try again later, or paste one yourself." : "抓不到最新電報，晚點再試，或直接貼上電報");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[420px]">
      <div aria-live="polite" ref={resultRef} className="scroll-mt-20">
        {r.valid && (
          <p data-testid={isExample ? "metar-example-badge" : "metar-source-badge"} className="mb-3 text-xs font-light text-(--muted) leading-relaxed">
            <span className={`mr-2 rounded-sm border px-1.5 py-0.5 font-mono ${isExample ? "border-(--accent) text-(--accent)" : "border-(--border)"}`}>{isExample ? (en ? "SAMPLE" : "範例") : liveAt ? (en ? "LATEST" : "最新") : en ? "YOURS" : "你貼的"}</span>
            {isExample
              ? en
                ? "A fixed sample report (Kaohsiung, day 28), not today's weather. Pick an airport and press Load for the latest."
                : "這是固定的範例電報（高雄、28 日），不是現在的天氣。在下方選機場按「載入」才是最新的。"
              : liveAt
                ? en
                  ? `NOAA Aviation Weather Center data, fetched at ${liveAt} (updated every 5 minutes at most).`
                  : `資料：美國 NOAA 航空氣象中心，${liveAt} 抓到（伺服器最多 5 分鐘更新一次）。`
                : en
                  ? "Decoded from the text you pasted, in your browser only."
                  : "解讀的是你貼上的文字，只在你的瀏覽器裡處理。"}
          </p>
        )}
        {r.empty ? (
          <p className="text-sm font-light text-(--text)">{en ? "Paste a METAR to see it decoded." : "貼上一份 METAR 看看。"}</p>
        ) : !r.valid ? (
          // 沒過有效性門檻（要有 ICAO 站碼＋ddhhmmZ 日時）：只顯示錯誤與範例，不輸出任何天氣結論
          <div role="alert" data-testid="metar-invalid">
            <p className="text-xl font-light leading-relaxed text-(--warn) sm:text-2xl">{en ? "This is not a valid METAR." : "這不是有效的 METAR。"}</p>
            <p className="mt-3 text-sm font-light text-(--text) leading-relaxed">
              {en
                ? "A METAR needs at least a 4-letter airport code (ICAO, such as RCKH) and an observation time like 281800Z (day, hour, minute in UTC). Nothing was decoded."
                : "METAR 至少要有 4 個英文字母的機場代碼（ICAO，例如 RCKH）和像 281800Z 的觀測時間（日、時、分，UTC）。所以沒有解讀任何內容。"}
            </p>
            {r.unknown.length > 0 && (
              <p className="mt-3 text-xs text-(--muted)">
                {en ? `Fragments that could not be recognized: ${r.unknown.join(", ")}` : `無法辨識的片段：${r.unknown.join("、")}`}
              </p>
            )}
            <p className="mt-4 text-[11px] text-(--muted) font-mono tracking-wide">{en ? "Example format" : "範例格式"}</p>
            <code className="mt-1 block break-words text-sm font-mono text-(--text)">{METAR_EXAMPLE}</code>
          </div>
        ) : (
          <>
            {(hazard || headline) && (
              <p className="text-xl font-light leading-relaxed text-(--text) sm:text-2xl">
                {r.stationName ? `${r.stationName}${en ? ": " : "："}` : r.station ? `${r.station}${en ? ": " : "："}` : ""}
                {hazard && <span data-testid="metar-hazard" className="text-(--warn)">{hazard}</span>}
                {hazard && headline ? (en ? " Otherwise: " : "") : ""}
                {headline && (hazard && !en ? `飛航天氣分類上：${headline}` : headline)}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <h2 className="text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{en ? "Plain-language summary" : "白話摘要 · Summary"}</h2>
              {r.category && <span className={`rounded-sm border px-2 py-0.5 text-xs font-mono ${CAT_TONE[r.category]}`}>{r.category}</span>}
            </div>
            <ul className="mt-3 space-y-1.5 text-sm font-light text-(--text) leading-relaxed">
              {r.summary.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>

            <CollapsePanel className="mt-8" title={en ? "Token by token" : "逐欄對照 · Token by token"} hint={en ? "Every field of the raw report, in plain words" : "電報每個欄位各是什麼意思"}>
            {/* tabIndex：手機上這張表會左右捲，鍵盤要能對焦才捲得動（axe scrollable-region-focusable） */}
            <div tabIndex={0} className="overflow-x-auto">
              <table className="w-full text-sm font-light border-collapse">
                <thead>
                  <tr className="text-left text-[11px] text-(--muted) font-mono tracking-wide">
                    <th className="py-1.5 pr-4 font-normal">{en ? "Raw" : "原文"}</th>
                    <th className="py-1.5 pr-4 font-normal">{en ? "Field" : "欄位"}</th>
                    <th className="py-1.5 font-normal">{en ? "In plain words" : "白話"}</th>
                  </tr>
                </thead>
                <tbody>
                  {r.tokens.map((t, i) => (
                    <tr key={i} className="border-t border-(--border) align-top">
                      <td className="py-1.5 pr-4 font-mono whitespace-nowrap">{t.raw}</td>
                      <td className="py-1.5 pr-4 text-(--muted) whitespace-nowrap">{t.field}</td>
                      <td className={`py-1.5 ${t.unrecognized ? "text-(--warn)" : ""}`}>{t.zh}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </CollapsePanel>
            {r.unknown.length > 0 && <p className="mt-3 text-xs text-(--muted)">
                {en ? `${r.unknown.length} ${r.unknown.length === 1 ? "field is" : "fields are"} not recognized (${r.unknown.join(", ")}); they may be a local convention of the issuing country and are kept as written.` : `有 ${r.unknown.length} 個欄位看不懂（${r.unknown.join("、")}），可能是該國自己的寫法，原樣保留。`}
              </p>}
          </>
        )}
      </div>
      <div className="mt-10">
      <label className="flex flex-col gap-2 text-xs text-(--muted) font-mono tracking-wide">
          {en ? "Paste a METAR report (you can include the \"METAR\" prefix and the trailing \"=\")" : "貼上 METAR 電報（可以連「METAR」「=」一起貼）"}
          <textarea
            value={src}
            onChange={(e) => {
              setSrc(e.target.value);
              setIsExample(false);
              setLiveAt(null);
            }}
            onPaste={showResult}
            rows={3}
            spellCheck={false}
            className="w-full rounded-sm border border-(--field-border) bg-(--bg) px-3 py-2 text-base text-(--text) font-mono leading-relaxed focus:border-(--accent) outline-hidden"
          />
        </label>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm font-light">
          <label className={`flex max-w-full min-w-0 items-center gap-2 text-(--muted) ${en ? "max-sm:flex-col max-sm:items-start" : ""}`}>
            {en ? "Load the latest:" : "載入最新："}
            <select value={icao} onChange={(e) => setIcao(e.target.value)} className="max-w-full min-w-0 min-h-11 rounded-sm border border-(--field-border) bg-(--bg) px-2 py-1 text-base text-(--text) font-mono">
              {METAR_STATIONS.map((c) => (
                <option key={c} value={c}>
                  {c} {stationName(c, locale)}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => void load()} disabled={loading} className="min-h-11 rounded-sm border border-(--border) px-4 py-1 hover:border-(--accent) hover:text-(--accent) transition-colors disabled:opacity-50">
            {loading ? (en ? "Loading…" : "載入中…") : en ? "Load" : "載入"}
          </button>
          <span className="text-(--muted) text-xs" aria-live="polite">{note}</span>
        </div>
      </div>
    </div>
  );
}
