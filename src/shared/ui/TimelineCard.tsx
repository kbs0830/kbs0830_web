"use client";

import { useState, type ReactNode } from "react";

// 歷程項目的開合（2026-12-02 修「手機點開收不回來」）：
// 原本用 CSS :focus 展開，手機點一次就 focus、再點同一塊 focus 還在，永遠收不起來。
// 改成真的開關：點一下切換、Enter／Space 也能切換，aria-expanded 跟著變；
// 桌機滑鼠移上去仍由 CSS group-hover 展開（內容區的 group-data-[open]/item 跟 hover 並存）。
// defaultOpen：一載入就展開（About 歷程最新一項，2026-12-13 A3）
export default function TimelineCard({ children, className, defaultOpen = false }: { children: ReactNode; className?: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div
      role="button"
      tabIndex={0}
      aria-expanded={open}
      data-open={open ? "" : undefined}
      onClick={() => setOpen((v) => !v)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setOpen((v) => !v);
        }
      }}
      className={className}
    >
      {children}
    </div>
  );
}
