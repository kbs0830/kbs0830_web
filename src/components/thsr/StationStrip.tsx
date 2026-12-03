import { STATIONS } from "@/lib/thsr/timetable";

// 高鐵路線站點條（2026-12-03 改版）：南港 → 左營 12 站橫排，標出「這班停的站」「起訖站」「標記站（待避／交會）」。
// 純顯示、沒有 state，Server／Client 都能用。手機 390px 每站約 28px 寬，所以中文站名直排、英文用三字母代碼；完整站名放在 sr-only 清單裡。
// 狀態不只靠顏色：起訖＝實心大點＋「起／訖」字樣、標記＝方形外框＋下方記號、停靠＝實心小點、不停＝空心點。
const CODE = ["NAG", "TPE", "BAQ", "TAY", "HSC", "MLI", "TCH", "CHH", "YUL", "CYI", "TNN", "ZUY"] as const;

export type StripMark = "from" | "to" | "mark";

export default function StationStrip({
  en,
  stops,
  marks,
  from,
  to,
  markLabel,
  className = "",
}: {
  en: boolean;
  /** 這班停靠的站（STATIONS 索引）；不給＝每站都算停靠 */
  stops?: readonly number[];
  /** 額外標記的站（待避站、交會站） */
  marks?: readonly number[];
  from?: number;
  to?: number;
  /** 標記站的說明，給螢幕閱讀器與下方圖例 */
  markLabel?: string;
  className?: string;
}) {
  const stopSet = new Set(stops ?? STATIONS.map((_, i) => i));
  const markSet = new Set(marks ?? []);
  const lo = from !== undefined && to !== undefined ? Math.min(from, to) : undefined;
  const hi = from !== undefined && to !== undefined ? Math.max(from, to) : undefined;
  const kind = (i: number): StripMark | undefined => (i === from ? "from" : i === to ? "to" : markSet.has(i) ? "mark" : undefined);
  const n = STATIONS.length;
  const summary = [
    from !== undefined ? `${en ? "From" : "起"} ${en ? STATIONS[from].en : STATIONS[from].zh}` : "",
    to !== undefined ? `${en ? "To" : "訖"} ${en ? STATIONS[to].en : STATIONS[to].zh}` : "",
    markSet.size ? `${markLabel ?? ""} ${[...markSet].toSorted((a, b) => a - b).map((i) => (en ? STATIONS[i].en : STATIONS[i].zh)).join(en ? ", " : "、")}` : "",
  ]
    .filter(Boolean)
    .join("; ");

  return (
    <figure className={className}>
      <div role="img" aria-label={summary || (en ? "THSR stations, Nangang to Zuoying" : "高鐵沿線車站，南港到左營")} className="relative">
        {/* 底線與起訖之間的強調線：左右各縮 1/24，剛好穿過第一站與最後一站的圓點中心 */}
        <div aria-hidden className="absolute top-[7px] h-px bg-(--border)" style={{ left: `${50 / n}%`, right: `${50 / n}%` }} />
        {lo !== undefined && hi !== undefined && (
          <div aria-hidden className="absolute top-[7px] h-[2px] bg-(--accent)" style={{ left: `${((lo + 0.5) / n) * 100}%`, width: `${((hi - lo) / n) * 100}%` }} />
        )}
        <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {STATIONS.map((s, i) => {
            const k = kind(i);
            const stopped = stopSet.has(i);
            const inRange = lo !== undefined && hi !== undefined && i >= lo && i <= hi;
            return (
              <li key={s.zh} className="flex flex-col items-center">
                <span
                  aria-hidden
                  className={`block ${k === "mark" ? "" : "rounded-full"} border-2 bg-(--bg) ${
                    k === "from" || k === "to"
                      ? "size-4 border-(--accent) bg-(--accent)"
                      : k === "mark"
                        ? "size-3 mt-[2px] rotate-45 rounded-[2px] border-(--accent) bg-(--accent-light)"
                        : stopped
                          ? `size-2.5 mt-[3px] ${inRange ? "border-(--accent) bg-(--accent)" : "border-(--muted) bg-(--muted)"}`
                          : "size-2.5 mt-[3px] border-(--border)"
                  }`}
                />
                <span aria-hidden className={`mt-1.5 text-[11px] leading-tight font-light ${k ? "text-(--text) font-normal" : stopped ? "text-(--muted)" : "text-(--muted) opacity-60"}`}>
                  {en ? (
                    <span className="font-mono text-[10px] tracking-tight">{CODE[i]}</span>
                  ) : (
                    <span className="[writing-mode:vertical-rl] [text-orientation:upright] tracking-[0.05em]">{s.zh}</span>
                  )}
                </span>
                <span aria-hidden className="mt-0.5 h-3 text-[10px] leading-3 font-mono text-(--text)">
                  {k === "from" ? (en ? "A" : "起") : k === "to" ? (en ? "B" : "訖") : k === "mark" ? "◆" : ""}
                </span>
                <span className="sr-only">{`${en ? s.en : s.zh}${stopped ? "" : en ? " (no stop)" : "（不停）"}`}</span>
              </li>
            );
          })}
        </ol>
      </div>
      {/* 圖例：英文頁的代碼要讓人對得回站名 */}
      {en && (
        <figcaption aria-hidden className="mt-1 text-[10px] leading-snug font-mono text-(--muted)">
          {STATIONS.map((s, i) => `${CODE[i]} ${s.en}`).join(" · ")}
        </figcaption>
      )}
    </figure>
  );
}
