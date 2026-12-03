import type { ReactNode } from "react";

// 「怎麼算的・資料出處」（2026-12-03，parts/18.md §10.2 #11）：原本 ToolNote 裡的長說明收進原生 <details>（預設收起，沒有 JS，搜尋引擎照樣讀得到），
// 標題列寫資料日期。出處連結另外放在頁首的資料時間那行，收起時也看得到。
export default function MethodNote({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <details className="group -mt-6 border-b border-(--border)">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-light text-(--text) [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="space-y-2 pb-4 text-xs font-light leading-relaxed text-(--muted)">{children}</div>
    </details>
  );
}
