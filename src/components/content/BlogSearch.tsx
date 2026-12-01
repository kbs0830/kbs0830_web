"use client";

import { useDeferredValue, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { searchPosts, warmSearchIndex, type IndexedPost, type SearchHit } from "@/lib/content/blog-search";
import { yieldToMain } from "@/lib/client/yield-to-main";

// /blog 的全文搜尋框（TODO A6，2026-11-21）。第一次聚焦才下載索引（/blog/search-index.json，build 時產生），之後在瀏覽器裡比對。
// 沒有 JS 時整塊不出現（noscript:hidden＝@media (scripting: none)），文章清單照常可以用。
// 2026-11-30 以前是先 hidden、水合後才拿掉：搜尋框水合完才冒出來，把下面整頁往下推
// （A21s 實機在載入後約 1.8 秒、CLS 0.058；桌機 Playwright 也有 0.037）。改成一開始就佔好位置，只在瀏覽器回報「沒有 JS」時藏起來。
export default function BlogSearch() {
  const [index, setIndex] = useState<IndexedPost[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const loading = useRef<AbortController | null>(null);

  useEffect(() => () => loading.current?.abort(), []);

  const load = async () => {
    if (index || loading.current) return;
    const ctrl = new AbortController();
    loading.current = ctrl;
    try {
      const res = await fetch("/blog/search-index.json", { signal: ctrl.signal });
      const data: IndexedPost[] = await res.json();
      await warmSearchIndex(data, yieldToMain); // 小寫版先分段算好，第一個字不用在 render 裡一次算完
      setIndex(data);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setFailed(true);
    }
  };

  // 結果跟著「晚一拍的字」算（2026-11-30，A21s 實測打字會頓）：輸入框先更新，比對在可中斷的背景渲染裡做，打快的時候中間的字直接跳過
  const deferred = useDeferredValue(query);
  const hits: SearchHit[] = index && deferred.trim() ? searchPosts(index, deferred) : [];
  const searching = query.trim().length > 0;
  const term = deferred.trim();

  // 意思相近（TODO H5）：字面找到少於 3 篇時，停下打字 0.5 秒後問本機 AI 的 embedding（/api/search，跟 Ctrl+K 同一支）。
  // 結果連同查的字一起存，字改了舊結果就不顯示；AI 沒開、被限流就安靜地只顯示字面結果
  const [semantic, setSemantic] = useState<{ q: string; items: { title: string; href: string }[] } | null>(null);
  const wantSemantic = term.length >= 2 && (index !== null || failed) && hits.length < 3;
  useEffect(() => {
    if (!wantSemantic) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
        .then((data: { results?: { title: string; href: string }[] }) => setSemantic({ q: term, items: data.results ?? [] }))
        .catch(() => {});
    }, 500);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [wantSemantic, term]);
  const literal = new Set(hits.map((h) => `/blog/${h.slug}`));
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
        onFocus={() => void load()}
        onChange={(e) => {
          setQuery(e.target.value);
          void load();
        }}
        placeholder="搜尋文章（標題、內文、指令…）"
        autoComplete="off"
        className="w-full bg-transparent border-b border-(--border) focus:border-(--accent) outline-hidden py-2 text-sm font-light text-(--text) placeholder:text-(--muted) transition-colors"
      />
      <p aria-live="polite" className="text-xs text-(--muted) font-mono mt-2 min-h-4">
        {searching && (failed ? "搜尋索引載入失敗" : !index ? "載入中…" : `${hits.length} 篇`)}
      </p>
      {hits.length > 0 && (
        <ul className="mt-3 divide-y divide-(--border) border-y border-(--border)">
          {hits.map((h) => (
            <li key={h.slug}>
              <Link href={`/blog/${h.slug}`} className="group block py-3">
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
