import { addDays, weekdayOf } from "@/features/jp-holidays/lib/jp-holidays";
import { isPeakKind, type DayInfo, type JpPeriod } from "@/features/leave-planner/lib/planner";
import { T, type Lang } from "@/features/leave-planner/lib/labels";

// 請假攻略的畫面小零件：日期格樣式、日本人潮期的底線、圖例。
// 配色只用 --accent 加灰階（網站唯一強調色）：台灣放假＝實心 accent、要請的假＝虛線框＋斜紋、上班日＝空框；
// 日本人潮期＝格子下緣的粗實線（黃金週、お盆、年末年始、銀色週），一般三連休＝點線。形狀不同，不只靠顏色分辨（--warn 只留給出事了的狀態）。

export type DayKind = "off" | "leave" | "work";

/** 斜紋（要請的假）：很淡，文字對比不受影響 */
export const HATCH = { backgroundImage: "repeating-linear-gradient(135deg, transparent 0 5px, color-mix(in oklab, var(--accent) 16%, transparent) 5px 6px)" } as const;

export const kindClass = (kind: DayKind, inWindow: boolean) => {
  if (kind === "leave") return "border-dashed border-(--accent) bg-(--accent-light) text-(--accent)";
  if (kind === "off") return inWindow ? "border-(--accent) bg-(--accent) text-(--bg)" : "border-(--border) bg-(--surface) text-(--muted)";
  return "border-(--border) text-(--muted)";
};

/** 日本人潮期的底線 */
export function JpBar({ jp, className = "" }: { jp: JpPeriod | null; className?: string }) {
  if (!jp) return null;
  return isPeakKind(jp.kind) ? <span aria-hidden className={`absolute inset-x-0 bottom-0 h-1 bg-(--text) ${className}`} /> : <span aria-hidden className={`absolute inset-x-0 bottom-0 h-1 border-t-4 border-dotted border-(--muted) ${className}`} />;
}

export const kindOf = (info: DayInfo, leaveSet: ReadonlySet<string>): DayKind => (leaveSet.has(info.date) ? "leave" : info.off ? "off" : "work");

/** 方案卡片裡的迷你日期條（純圖示，文字在旁邊） */
export function DayStrip({ start, end, infos, leaveSet }: { start: string; end: string; infos: ReadonlyMap<string, DayInfo>; leaveSet: ReadonlySet<string> }) {
  const cells: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) cells.push(d);
  return (
    <span aria-hidden className="flex flex-wrap gap-0.5">
      {cells.map((d) => {
        const info = infos.get(d)!;
        return (
          <span key={d} className={`relative block size-4 border text-center ${kindClass(kindOf(info, leaveSet), true)}`} style={leaveSet.has(d) ? HATCH : undefined}>
            <JpBar jp={info.jp} />
          </span>
        );
      })}
    </span>
  );
}

/** 圖例：跟日期格同樣式 */
export function Legend({ lang }: { lang: Lang }) {
  const t = T[lang];
  const box = "relative block size-4 shrink-0 border";
  return (
    <ul aria-label={t.legend} className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-light text-(--muted)">
      <li className="flex items-center gap-2">
        <span aria-hidden className={`${box} border-(--accent) bg-(--accent)`} />
        {t.legTw}
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className={`${box} border-dashed border-(--accent) bg-(--accent-light)`} style={HATCH} />
        {t.legLeave}
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className={`${box} border-(--border)`} />
        {t.legWork}
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className={`${box} border-(--border)`}>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-(--text)" />
        </span>
        {t.legPeak}
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className={`${box} border-(--border)`}>
          <span className="absolute inset-x-0 bottom-0 h-1 border-t-4 border-dotted border-(--muted)" />
        </span>
        {t.legLong}
      </li>
    </ul>
  );
}

export const WEEK_HEAD: Record<Lang, string[]> = { zh: ["日", "一", "二", "三", "四", "五", "六"], en: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] };

/** 包含 [start, end] 的整週（星期日開頭）所有日期 */
export function weeksCovering(start: string, end: string): string[][] {
  const first = addDays(start, -weekdayOf(start));
  const last = addDays(end, 6 - weekdayOf(end));
  const weeks: string[][] = [];
  for (let d = first; d <= last; d = addDays(d, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  return weeks;
}
