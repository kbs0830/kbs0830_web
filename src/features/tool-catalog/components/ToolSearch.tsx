"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { matchItems } from "@/shared/registry/site-map";

// /tools 總覽的頁內搜尋（2026-12-01 改版：只有這個框是 client，清單本身是 Server Component）。
// 怎麼篩：不重畫清單，而是產生一段 <style> 把沒中的列（[data-tool]）跟整組沒中的分類（[data-group]）藏起來，
// 「常用」「我的收藏」「分類跳轉」、各組的總數（[data-tools-extra]）搜尋時也藏起來。display:none 的東西不在無障礙樹、Tab 也跳過。
// 沒開 JS 就是完整清單。CSP 的 style-src 有 'unsafe-inline'（next.config.ts），行內 <style> 可以用。
// 比對規則跟 Ctrl+K 同一套（matchItems）：名稱、英文名、原本的長說明、一句話、組名都比。
// href＝中文網址（列的 key，跟 ToolRow 的 data-tool 一樣）；link＝Enter 要開的網址（英文頁是 /en/…）
// row：這一項要顯示哪一列（data-tool）。清單合併的子頁沒有自己的列、住在主卡底下，搜到子頁就把主卡那一列留下來；沒填＝自己那一列（2026-12-10）
export type SearchItem = { href: Route; link: Route; title: string; sub: string; keywords: string; group: string; row?: Route };

// 分開寫不用 ??：兩個 Route 湊成聯集會 TS2590
function rowOf(h: SearchItem): string {
  if (h.row) return h.row;
  return h.href;
}

const sel = (attr: string, values: Iterable<string>) => [...values].map((v) => `[${attr}="${v}"]`).join(",");

export default function ToolSearch({ items, total, en = false }: { items: SearchItem[]; total: number; en?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const hint = useId();
  const query = q.trim();
  const searching = query !== "";
  const hitSet = new Set(searching ? matchItems(items, query).map((i) => i.href) : []);
  // items 是畫面上的順序（組照常用排、組內也是），Enter 開的就是看到的第一個
  const hits = items.filter((i) => hitSet.has(i.href));
  // 留下的列（子頁命中算主卡那一列）；「找到 N 個」數的是看得到的列，不是命中的項目
  const hitRows = new Set<string>(hits.map(rowOf));

  let css = "";
  if (searching) {
    css = "[data-tools-extra]{display:none!important}";
    css += hits.length
      ? `[data-tools-list] [data-tool]:not(${sel("data-tool", hitRows)}){display:none}` +
        `[data-tools-list] [data-group]:not(${sel("data-group", new Set(hits.map((h) => h.group)))}){display:none}`
      : "[data-tools-list]{display:none}";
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
          if (e.key === "Enter" && hits[0]) router.push(hits[0].link);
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
      {css && <style>{css}</style>}
    </div>
  );
}
