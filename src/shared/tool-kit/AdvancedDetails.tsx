"use client";

import { useEffect, useRef, type ReactNode } from "react";

// 進階欄位收起來（2026-12-03，包 E）：預設收合，但網址帶了 t* 參數或 #arrival 錨點時自動展開，
// 這樣分享出去的連結、舊的 /tools/flight-time 轉址都還是看得到那個計算機。原生 <details>，鍵盤可操作。
export default function AdvancedDetails({ id, title, hint, children }: { id: string; title: string; hint: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const open = () => {
      const q = new URLSearchParams(location.search);
      if (location.hash === `#${id}` || [...q.keys()].some((k) => /^t(mode|from|to|dep|arr|h|m)$/.test(k))) {
        if (ref.current) ref.current.open = true;
        if (location.hash === `#${id}`) ref.current?.scrollIntoView();
      }
    };
    open();
    addEventListener("hashchange", open);
    return () => removeEventListener("hashchange", open);
  }, [id]);
  return (
    <details ref={ref} id={id} className="group mt-16 scroll-mt-24 border-y border-(--border)">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{title}</span>
          <span className="mt-1 block text-sm font-light text-(--muted)">{hint}</span>
        </span>
        <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
      </summary>
      <div className="pb-8 pt-2">{children}</div>
    </details>
  );
}
