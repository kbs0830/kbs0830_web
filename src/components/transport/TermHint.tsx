"use client";

import { useId, useState, type ReactNode } from "react";

// 名詞小解釋（2026-12-03，parts/18.md §10.3）：專有名詞第一次出現時用。點一下展開一句解釋（不靠 hover，手機沒有 hover）。
// 行內用：<TermHint term="待避">慢車停在站內，讓後面的快車先開過去。</TermHint>
export default function TermHint({ term, children }: { term: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        data-track="term-hint"
        onClick={() => setOpen((o) => !o)}
        className="-my-2 inline-flex min-h-11 items-center gap-1 align-baseline text-inherit underline decoration-dotted decoration-(--muted) underline-offset-4 hover:text-(--accent)"
      >
        {term}
        <span aria-hidden className="inline-flex size-4 items-center justify-center rounded-full border border-current text-[10px] leading-none text-(--muted) no-underline">
          ?
        </span>
      </button>
      <span id={id} role="note" hidden={!open} className="my-2 block rounded-sm border-l-2 border-(--accent) bg-(--accent-light)/50 px-3 py-2 text-xs font-light leading-relaxed text-(--text)">
        {children}
      </span>
    </>
  );
}
