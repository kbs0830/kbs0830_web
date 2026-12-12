"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { suggestWords } from "@/shared/site/search-synonyms";
import { rankHits, rankRows, type SearchItem } from "@/features/tool-catalog/lib/tool-search";

export type { SearchItem };

// /tools 總覽的頁內搜尋（2026-12-01 改版：只有這個框是 client，清單本身是 Server Component）。
// 怎麼篩：不重畫清單，而是產生一段 <style> 把沒中的列（[data-tool]）跟整組沒中的分類（[data-group]）藏起來，
// 「常用」「我的收藏」「分類跳轉」、各組的總數（[data-tools-extra]）搜尋時也藏起來。display:none 的東西不在無障礙樹、Tab 也跳過。
// 沒開 JS 就是完整清單。CSP 的 style-src 有 'unsafe-inline'（next.config.ts），行內 <style> 可以用。
// 比對：名稱、英文名、一句話、原本的長說明、組名都比（全部詞 AND、包含）；命中的列照相關度排（lib/tool-search.ts），Enter 開排最前的。
const sel = (attr: string, values: Iterable<string>) => [...values].map((v) => `[${attr}="${v}"]`).join(",");

export default function ToolSearch({ items, total, en = false }: { items: SearchItem[]; total: number; en?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const hint = useId();
  const query = q.trim();
  const searching = query !== "";
  // 命中的項目照相關度排（名稱 > 一句話 > 隱藏字），Enter 開的就是排最前、也是畫面最上面那一列
  const hits = searching ? rankHits(items, query) : ([] as ReturnType<typeof rankHits>);
  // 留下的列（子頁命中算主卡那一列）、照相關度的順序；「找到 N 個」數的是看得到的列，不是命中的項目
  const rows = rankRows(hits);
  const hitRows = new Set<string>(rows);
  // 查無結果的下一步（2026-12-13，S-17）：同義詞建議（點了換成那個字）＋畫面上最前面的 3 個工具（items 是常用排序）；英文頁建議濾掉漢字
  const empty = searching && hits.length === 0;
  const suggestions = empty ? suggestWords(query, { latinOnly: en }).slice(0, 4) : [];
  const popular = empty ? items.filter((i) => !i.row && i.title).slice(0, 3) : [];

  let css = "";
  if (searching) {
    css = "[data-tools-extra]{display:none!important}";
    if (hits.length) {
      // 畫面順序：列用 CSS order 重排（grid 子項），組依組內最相關的那一列排（把清單改成 flex column、間距改用 gap）
      const groupOrder: string[] = [];
      for (const r of rows) {
        const g = hits.find((h) => h.row === r)!.item.group;
        if (!groupOrder.includes(g)) groupOrder.push(g);
      }
      css +=
        `[data-tools-list] [data-tool]:not(${sel("data-tool", hitRows)}){display:none}` +
        `[data-tools-list] [data-group]:not(${sel("data-group", groupOrder)}){display:none}` +
        "[data-tools-list]{display:flex;flex-direction:column;gap:2rem}[data-tools-list]>[data-group]{margin:0!important}" +
        groupOrder.map((g, i) => `[data-tools-list]>[data-group="${g}"]{order:${i}}`).join("") +
        rows.map((r, i) => `[data-tools-list] [data-tool="${r}"]{order:${i}}`).join("");
    } else css += "[data-tools-list]{display:none}";
  }

  return (
    <div className="space-y-2 sm:max-w-2xl">
      <label htmlFor={`${hint}-q`} className="block text-[11px] text-(--muted) font-mono tracking-wide">
        {en ? "Find a tool" : "找工具 · Search"}
      </label>
      <input
        ref={input}
        id={`${hint}-q`}
        type="search"
        data-track="tools-search"
        value={q}
        onChange={(e) => setQ(e.target.value.slice(0, 40))}
        onKeyDown={(e) => {
          // Enter 直接開第一個結果、Esc 清掉搜尋（type=search 的 Esc 瀏覽器本來就會清，這裡讓每個瀏覽器都一樣）
          if (e.key === "Enter" && hits[0]) router.push(hits[0].item.link);
          if (e.key === "Escape") setQ("");
        }}
        aria-describedby={`${hint}-hint`}
        placeholder={en ? "e.g. tatami, tax refund, METAR" : "例如「畳」「退稅」「METAR」「電費」"}
        enterKeyHint="go"
        autoComplete="off"
        className="w-full min-h-11 bg-transparent border border-(--field-border) rounded-sm px-3 py-2.5 text-base text-(--text) font-sans font-light focus:outline-hidden focus:border-(--accent)"
      />
      {/* 手機省一行：提示只給螢幕閱讀器（aria-describedby 照樣念），桌機才顯示 */}
      <p id={`${hint}-hint`} className="sr-only sm:not-sr-only text-[11px] text-(--muted) font-mono">
        {en ? `Filters ${total} tools as you type; Enter opens the first, Esc clears` : `${total} 個工具裡即時篩選；Enter 開第一個、Esc 清除`}
      </p>
      {/* 整頁唯一的 role=status：一直在（空的），內容變了螢幕閱讀器才會念。
          從工具頁按返回時，瀏覽器的 bfcache 會把輸入框跟篩選狀態原樣還原：保留關鍵字沒問題，但列表突然只剩 1 個會像壞掉，
          所以搜尋中一律在列表上方寫清楚「搜尋「xxx」：找到 N 個，共 M 個」並附一顆夠大的「清除搜尋」（2026-12-12） */}
      <div className="flex items-center justify-between gap-3">
        <p role="status" className="min-w-0 text-sm font-light text-(--text) [overflow-wrap:anywhere]">
          {searching &&
            (en
              ? hits.length
                ? `Search "${query}": ${hitRows.size} found, of ${total}`
                : `No tool matches "${query}". Try another word, or press Ctrl+K to search the whole site.`
              : hits.length
                ? `搜尋「${query}」：找到 ${hitRows.size} 個，共 ${total} 個`
                : `沒有符合「${query}」的小工具。換個字試試，或按 Ctrl＋K 搜尋整個網站。`)}
        </p>
        {searching && (
          <button
            type="button"
            data-track="tools-search-clear"
            onClick={() => {
              setQ("");
              input.current?.focus();
            }}
            className="shrink-0 inline-flex items-center min-h-11 px-3 text-xs border border-(--accent) text-(--accent) rounded-sm hover:bg-(--accent-light) transition-colors"
          >
            {en ? "Clear search" : "清除搜尋"}
          </button>
        )}
      </div>
      {empty && (
        <div data-testid="tools-search-empty" className="space-y-3 pt-1">
          {suggestions.length > 0 && (
            <p className="flex flex-wrap items-center gap-2 text-sm font-light text-(--muted)">
              {en ? "Try:" : "換個說法試試："}
              {suggestions.map((w) => (
                <button key={w} type="button" onClick={() => setQ(w.slice(0, 40))} className="min-h-11 px-3 text-sm text-(--accent) border border-(--accent) rounded-sm hover:bg-(--accent-light) transition-colors">
                  {w}
                </button>
              ))}
            </p>
          )}
          {popular.length > 0 && (
            <div>
              <p className="text-[11px] text-(--muted) font-mono tracking-wide">{en ? "Popular tools" : "熱門小工具"}</p>
              <ul>
                {popular.map((i) => (
                  <li key={i.href}>
                    <Link href={i.link} className="inline-flex items-center min-h-11 text-sm font-light text-(--accent) underline-offset-4 hover:underline">
                      {i.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      {css && <style>{css}</style>}
    </div>
  );
}
