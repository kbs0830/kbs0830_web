"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { matchItems } from "@/shared/registry/site-map";

// /tools 總覽的頁內搜尋（2026-12-01 改版：只有這個框是 client，清單本身是 Server Component）。
// 怎麼篩：不重畫清單，而是產生一段 <style> 把沒中的列（[data-tool]）跟整組沒中的分類（[data-group]）藏起來，
// 「常用」「我的收藏」「分類跳轉」、各組的總數（[data-tools-extra]）搜尋時也藏起來。display:none 的東西不在無障礙樹、Tab 也跳過。
// 沒開 JS 就是完整清單。CSP 的 style-src 有 'unsafe-inline'（next.config.ts），行內 <style> 可以用。
// 比對規則跟 Ctrl+K 同一套（matchItems）：名稱、英文名、原本的長說明、一句話、組名都比。
// href＝中文網址（列的 key，跟 ToolRow 的 data-tool 一樣）；link＝Enter 要開的網址（英文頁是 /en/…）
export type SearchItem = { href: Route; link: Route; title: string; sub: string; keywords: string; group: string };

const sel = (attr: string, values: Iterable<string>) => [...values].map((v) => `[${attr}="${v}"]`).join(",");

export default function ToolSearch({ items, en = false }: { items: SearchItem[]; en?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const hint = useId();
  const query = q.trim();
  const searching = query !== "";
  const hitSet = new Set(searching ? matchItems(items, query).map((i) => i.href) : []);
  // items 是畫面上的順序（組照常用排、組內也是），Enter 開的就是看到的第一個
  const hits = items.filter((i) => hitSet.has(i.href));

  let css = "";
  if (searching) {
    css = "[data-tools-extra]{display:none!important}";
    css += hits.length
      ? `[data-tools-list] [data-tool]:not(${sel("data-tool", hitSet)}){display:none}` +
        `[data-tools-list] [data-group]:not(${sel("data-group", new Set(hits.map((h) => h.group)))}){display:none}`
      : "[data-tools-list]{display:none}";
  }

  return (
    <div className="space-y-2 sm:max-w-2xl">
      <label htmlFor={`${hint}-q`} className="block text-[11px] text-(--muted) font-mono tracking-wide">
        {en ? "Find a tool" : "找工具 · Search"}
      </label>
      <input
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
        {en ? `Filters ${items.length} tools as you type; Enter opens the first, Esc clears` : `${items.length} 個工具裡即時篩選；Enter 開第一個、Esc 清除`}
      </p>
      {/* 整頁唯一的 role=status：一直在（空的），內容變了螢幕閱讀器才會念 */}
      <p role="status" className="text-sm font-light text-(--muted)">
        {searching &&
          (en
            ? hits.length
              ? `${hits.length} found`
              : `No tool matches "${query}". Try another word, or press Ctrl+K to search the whole site.`
            : hits.length
              ? `找到 ${hits.length} 個`
              : `沒有符合「${query}」的小工具。換個字試試，或按 Ctrl＋K 搜尋整個網站。`)}
      </p>
      {css && <style>{css}</style>}
    </div>
  );
}
