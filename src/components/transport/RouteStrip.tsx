"use client";

// 路線站點條（2026-12-03，parts/18.md §10.3；由高鐵的 StationStrip 一般化）：橫排所有車站，標出起訖、停靠／不停、標記站（待避、交會、誤點、目前位置）。
// 狀態不只靠顏色：起訖＝大實心點＋「起／訖」（英文 A／B）字、標記＝菱形＋下方記號、停靠＝小實心點、不停＝空心點。
// onStationClick：每一站變成按鈕（整欄高 ≥56px；12 站在 390px 每欄約 28px 寬，WCAG 2.5.8 的 24px 以上）。
// 中文站名直排（vertical: true），英文用短代碼＋下方圖例。站太多（台鐵整條線）請改用 RouteTimeline。
export interface DiagramStation {
  name: string;
  /** 站點條上的短標籤：中文站名（直排）或英文代碼 */
  short: string;
}
export type MarkKind = "wait" | "cross" | "delay" | "here";
export interface RouteMark {
  at: number;
  kind: MarkKind;
  label: string;
}
const MARK_SYMBOL: Record<MarkKind, string> = { wait: "◆", cross: "✕", delay: "!", here: "▼" };

export default function RouteStrip({
  stations,
  stops,
  from,
  to,
  marks = [],
  onStationClick,
  actionLabel,
  vertical = true,
  legend,
  label,
  en,
}: {
  en: boolean;
  stations: readonly DiagramStation[];
  /** 停靠站（索引）；不給＝全部停 */
  stops?: readonly number[];
  from?: number;
  to?: number;
  marks?: readonly RouteMark[];
  onStationClick?: (i: number) => void;
  /** 按鈕的可及名稱前綴，例「設為訖站：」 */
  actionLabel?: (i: number) => string;
  /** 短標籤直排（中文） */
  vertical?: boolean;
  /** 圖例（英文代碼對照等） */
  legend?: string;
  /** 整張圖的文字摘要（螢幕閱讀器） */
  label: string;
}) {
  const n = stations.length;
  const stopSet = new Set(stops ?? stations.map((_, i) => i));
  const markAt = new Map<number, RouteMark>();
  for (const m of marks) if (!markAt.has(m.at)) markAt.set(m.at, m);
  const lo = from !== undefined && to !== undefined ? Math.min(from, to) : undefined;
  const hi = from !== undefined && to !== undefined ? Math.max(from, to) : undefined;

  return (
    <div>
      <div role={onStationClick ? "group" : "img"} aria-label={label} className="relative">
        <div aria-hidden className="absolute top-[13px] h-px bg-(--border)" style={{ left: `${50 / n}%`, right: `${50 / n}%` }} />
        {lo !== undefined && hi !== undefined && (
          <div aria-hidden className="absolute top-[12px] h-[3px] bg-(--accent)" style={{ left: `${((lo + 0.5) / n) * 100}%`, width: `${((hi - lo) / n) * 100}%` }} />
        )}
        <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {stations.map((s, i) => {
            const end = i === from ? "from" : i === to ? "to" : undefined;
            const mark = markAt.get(i);
            const stopped = stopSet.has(i);
            const inRange = lo !== undefined && hi !== undefined && i >= lo && i <= hi;
            const dot = end
              ? "size-[18px] rounded-full border-2 border-(--accent) bg-(--accent)"
              : mark
                ? `size-3 mt-[3px] rotate-45 rounded-[2px] border-2 ${mark.kind === "delay" ? "border-(--warn) bg-(--warn)" : "border-(--accent) bg-(--accent-light)"}`
                : stopped
                  ? `size-2.5 mt-1 rounded-full border-2 ${inRange ? "border-(--accent) bg-(--accent)" : "border-(--muted) bg-(--muted)"}`
                  : "size-2.5 mt-1 rounded-full border-2 border-(--border) bg-(--bg)";
            const body = (
              <>
                <span aria-hidden className="flex h-[26px] items-center">
                  <span className={`block ${dot}`} />
                </span>
                <span aria-hidden className={`mt-1 text-[11px] leading-tight ${end || mark ? "text-(--text)" : "font-light text-(--muted)"}`}>
                  {vertical ? <span className="[text-orientation:upright] [writing-mode:vertical-rl] tracking-[0.05em]">{s.short}</span> : <span className="font-mono text-[10px] tracking-tight">{s.short}</span>}
                </span>
                <span aria-hidden className="mt-0.5 h-3 font-mono text-[10px] leading-3 text-(--text)">
                  {end === "from" ? (vertical ? "起" : "A") : end === "to" ? (vertical ? "訖" : "B") : mark ? MARK_SYMBOL[mark.kind] : ""}
                </span>
                <span className="sr-only">
                  {[actionLabel?.(i) ?? "", s.name, stopped ? "" : en ? " (no stop)" : "（不停）", mark ? (en ? `, ${mark.label}` : `・${mark.label}`) : ""].join("")}
                </span>
              </>
            );
            return (
              <li key={i} className="flex justify-center">
                {onStationClick ? (
                  <button
                    type="button"
                    onClick={() => onStationClick(i)}
                    className="flex min-h-14 w-full flex-col items-center rounded-sm pb-1 transition-colors hover:bg-(--accent-light)/60 focus-visible:bg-(--accent-light)/60"
                  >
                    {body}
                  </button>
                ) : (
                  <span className="flex flex-col items-center pb-1">{body}</span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      {legend && (
        <p aria-hidden className="mt-1 text-[10px] font-mono leading-snug text-(--muted)">
          {legend}
        </p>
      )}
    </div>
  );
}
