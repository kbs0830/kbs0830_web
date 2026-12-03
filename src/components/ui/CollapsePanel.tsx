"use client";

import { useId, useState, type ReactNode } from "react";
import Collapse from "@/components/ui/Collapse";

// 「點開才看」的區塊（2026-12-03，包 E）：標題列整條可點（≥ 44px）、aria-expanded、鍵盤可操作，內容用 <Collapse>。
// children 可以是 Server Component（內容照常在 HTML 裡，只是收合時 inert）。
export default function CollapsePanel({ title, hint, defaultOpen = false, children, className = "" }: { title: string; hint?: string; defaultOpen?: boolean; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className={`border-y border-(--border) ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left"
      >
        <span>
          <span className="block text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{title}</span>
          {hint && <span className="mt-1 block text-sm font-light text-(--muted)">{hint}</span>}
        </span>
        <span aria-hidden className={`shrink-0 font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) ${open ? "rotate-45" : ""}`}>+</span>
      </button>
      <Collapse open={open}>
        <div id={id} className="pb-8 pt-2">{children}</div>
      </Collapse>
    </div>
  );
}
