import type { ReactNode } from "react";

// 狀態標示（2026-12-03，parts/18.md §10.4）：座位、準點／誤點共用。不只靠顏色：圖示＋文字＋框線樣式三者都不同。
// --warn 只給「出事了」（已無座位、大誤點）。
export type PillTone = "ok" | "limited" | "bad" | "none";
const STYLE: Record<PillTone, { icon: string; cls: string }> = {
  ok: { icon: "✓", cls: "border-(--accent) text-(--accent) bg-(--accent-light)" },
  limited: { icon: "△", cls: "border-dashed border-(--text) text-(--text)" },
  bad: { icon: "✕", cls: "border-(--warn) text-(--warn)" },
  none: { icon: "—", cls: "border-transparent text-(--muted)" },
};
export const PILL_ICON = (t: PillTone) => STYLE[t].icon;

export default function StatusPill({ tone, children, className = "" }: { tone: PillTone; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex min-h-8 items-center justify-center gap-1.5 rounded-sm border px-2 font-mono text-xs ${STYLE[tone].cls} ${className}`}>
      <span aria-hidden>{STYLE[tone].icon}</span>
      {children}
    </span>
  );
}
