import type { ReactNode } from "react";

// 工具頁中間「預設收合」的說明段落（2026-12-11，選舉地圖：手機 6.0 屏太長）。外觀跟頁尾的 ToolNote（出處與說明）一致，
// 內容還在 HTML 裡（搜尋引擎照讀）。不加 data-tool-footer——那個屬性是頁尾那一個專用的。
export default function ToolFold({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <details className="group/fold border-t border-b border-(--border) mt-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-sm font-light text-(--text) [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <span aria-hidden className="shrink-0 text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open/fold:rotate-45">
          +
        </span>
      </summary>
      <div className="pb-4 pt-1">{children}</div>
    </details>
  );
}
