"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import type { SearchResponse, SearchResult } from "@/shared/site/search-types";

// /blog 的全文搜尋框（TODO A6，2026-11-21；2026-12-10 改成伺服器端）。
// 以前第一次聚焦就下載整份索引（/blog/search-index.json，原始 626 KB、br 274 KB）再在瀏覽器裡比對；
// 現在停下打字 0.15 秒後問 /api/search/text（SQLite FTS5＋bm25＋中文 bigram，features/site-search），一次只回前 10 篇的標題與片段（約 3～6 KB）。
// 沒有 JS 時整塊不出現（noscript:hidden＝@media (scripting: none)），文章清單照常可以用。
// 2026-11-30 以前是先 hidden、水合後才拿掉：搜尋框水合完才冒出來，把下面整頁往下推
// （A21s 實機在載入後約 1.8 秒、CLS 0.058；桌機 Playwright 也有 0.037）。改成一開始就佔好位置，只在瀏覽器回報「沒有 JS」時藏起來。
export default function BlogSearch() {
  const [query, setQuery] = useState("");
  const term = query.trim();
  const searching = term.length > 0;

  // 結果連同它回答的字一起存：字改了舊結果就不顯示（不用在 effect 裡同步清空 state）；失敗也記是哪個字失敗
  const [result, setResult] = useState<{ q: string; hits: SearchResult[] } | null>(null);
  const [failedQ, setFailedQ] = useState("");
  useEffect(() => {
    if (!term) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch(`/api/search/text?kind=post&limit=10&q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
          if (!res.ok) throw new Error(String(res.status));
          const data = (await res.json()) as SearchResponse;
          setResult({ q: term, hits: data.results });
        } catch (e) {
          if ((e as Error).name !== "AbortError") setFailedQ(term);
        }
      })();
    }, 150);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [term]);
  const settled = result?.q === term;
  // 新的結果回來之前先留著上一批（打字時清單不會一下空一下滿、頁面不跳）；上方的狀態列會寫「搜尋中…」
  const hits = searching && result ? result.hits : [];
  const failed = searching && failedQ === term;

  // 意思相近（TODO H5）：字面找到少於 3 篇時，停下打字 0.5 秒後問本機 AI 的 embedding（/api/search，跟 Ctrl+K 同一支）。
  // 結果連同查的字一起存，字改了舊結果就不顯示；AI 沒開、被限流就安靜地只顯示字面結果
  const [semantic, setSemantic] = useState<{ q: string; items: { title: string; href: string }[] } | null>(null);
  const wantSemantic = term.length >= 2 && (settled || failed) && hits.length < 3;
  useEffect(() => {
    if (!wantSemantic) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
          if (!res.ok) return;
          const data: { results?: { title: string; href: string }[] } = await res.json();
          setSemantic({ q: term, items: data.results ?? [] });
        } catch {
          // AI 沒開、被限流、已中止：安靜地只顯示字面結果
        }
      })();
    }, 500);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [wantSemantic, term]);
  const literal = new Set(hits.map((h) => h.href));
  const related = wantSemantic && semantic?.q === term ? semantic.items.filter((r) => r.href.startsWith("/blog/") && !literal.has(r.href)) : [];

  return (
    <div className="mb-6 noscript:hidden">
      <label htmlFor="blog-search" className="sr-only">
        搜尋文章
      </label>
      <input
        id="blog-search"
        type="search"
        value={query}
                onChange={(e) => setQuery(e.target.value)}
        placeholder="搜尋文章（標題、內文、指令…）"
        autoComplete="off"
        className="w-full bg-transparent border-b border-(--field-border) focus:border-(--accent) outline-hidden py-2 text-sm font-light text-(--text) placeholder:text-(--muted) transition-colors"
      />
      <p aria-live="polite" className="text-xs text-(--muted) font-mono mt-2 min-h-4">
        {searching && (failed ? "搜尋失敗，請稍後再試" : !settled ? "搜尋中…" : `${hits.length} 篇`)}
      </p>
      {hits.length > 0 && (
        <ul className="mt-3 divide-y divide-(--border) border-y border-(--border)">
          {hits.map((h) => (
            <li key={h.href}>
              <Link href={h.href as Route} className="group block py-3">
                <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors">{h.title}</span>
                {h.snippet && (
                  <span className="block text-xs text-(--muted) font-light mt-1 leading-relaxed">
                    {h.snippet.before}
                    <mark className="bg-(--accent-lt) text-(--text) rounded-xs px-0.5">{h.snippet.match}</mark>
                    {h.snippet.after}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {related.length > 0 && (
        <div className="mt-6">
          <p className="text-xs text-(--muted) font-mono mb-1">意思相近 · Related（AI）</p>
          <ul className="divide-y divide-(--border) border-y border-(--border)">
            {related.map((r) => (
              <li key={r.href}>
                <Link href={r.href as Route} className="group block py-3">
                  <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors">{r.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
