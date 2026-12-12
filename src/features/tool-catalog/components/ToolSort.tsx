"use client";

import { useState } from "react";

// /tools 分組清單的排序切換（2026-12-13，使用者 12/02：「有排名就要給他可以選由高到低……大到小小到大」）。
// 清單本身是 Server Component，預設就是「常用 多→少」（組內照近 30 天瀏覽數）；切換時不重畫清單，
// 跟 ToolSearch 一樣產生一段 <style> 用 CSS order 重排每組裡的列（每組是 grid，order 只在組內生效，組的順序＝旅程階段不動）。
// 選擇器刻意用 :where() 壓低權重：搜尋中 ToolSearch 的「照相關度排」（[data-tools-list] [data-tool]，權重較高）優先。
// 沒開 JS 就是預設順序；搜尋時整列藏起來（data-tools-extra）。
export type SortMode = { id: string; zh: string; en: string; order: string[] };

export default function ToolSort({ modes, en = false }: { modes: SortMode[]; en?: boolean }) {
  const [mode, setMode] = useState(modes[0]?.id);
  const current = modes.find((m) => m.id === mode);
  const css = current?.order.length ? current.order.map((h, i) => `:where([data-tools-list]) [data-tool="${h}"]{order:${i}}`).join("") : "";
  return (
    <div data-tools-extra className="flex items-center gap-x-2">
      <span id="tools-sort-label" className="shrink-0 text-[11px] text-(--muted) font-mono">
        {en ? "Sort" : "排序 · Sort"}
      </span>
      <div role="group" aria-labelledby="tools-sort-label" className="flex flex-wrap gap-x-1">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={m.id === mode}
            data-track={`tools-sort-${m.id}`}
            onClick={() => setMode(m.id)}
            className={`inline-flex items-center min-h-11 px-2 text-xs transition-colors ${m.id === mode ? "text-(--accent) underline underline-offset-4 decoration-(--accent)" : "text-(--muted) hover:text-(--accent)"}`}
          >
            {en ? m.en : m.zh}
          </button>
        ))}
      </div>
      {css && <style>{css}</style>}
    </div>
  );
}
