// 費用堆疊長條（2026-12-10，日本買房試算）：一條 100% 寬的長條，每段＝一個費用項目，顏色是唯一強調色的深淺（不加第二個顏色）。
// 純展示（role="img" ＋一句話 aria-label）；能點的是下面的明細清單，點了哪一項，這裡其他段變淡。
export interface StackItem {
  id: string;
  label: string;
  amount: number;
}

/** 第 i 段的顏色：強調色從 100% 往下淡到 30%，跟底色混 */
export const shade = (i: number, n: number) => `color-mix(in oklab, var(--accent) ${Math.round(100 - (70 * i) / Math.max(n - 1, 1))}%, var(--bg))`;

export default function StackBar({ items, active, label }: { items: StackItem[]; active: string | null; label: string }) {
  const total = items.reduce((s, it) => s + it.amount, 0);
  if (total <= 0) return null;
  const desc = items.map((it) => `${it.label} ${Math.round((it.amount / total) * 100)}%`).join(", ");
  return (
    <div className="space-y-3" data-testid="stack-bar">
      <div role="img" aria-label={`${label}: ${desc}`} className="flex h-6 w-full overflow-hidden rounded-sm border border-(--border)">
        {items.map((it, i) => (
          <div
            key={it.id}
            data-seg={it.id}
            className="h-full transition-opacity duration-300 ease-(--ease-ma)"
            style={{ width: `${(it.amount / total) * 100}%`, background: shade(i, items.length), opacity: active && active !== it.id ? 0.25 : 1 }}
          />
        ))}
      </div>
      <ul aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-light text-(--muted)">
        {items.map((it, i) => (
          <li key={it.id} className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-xs" style={{ background: shade(i, items.length) }} />
            {it.label} {Math.round((it.amount / total) * 100)}%
          </li>
        ))}
      </ul>
    </div>
  );
}
