"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import type { SearchResponse, SearchResult, SearchSnippet } from "@/shared/site/search-types";
import { matchPostsLite, mergeHits } from "@/shared/site/posts-lite";
import { searchTerm } from "@/shared/site/search-text";
import { isGuideIntent, JP_TRIP_ANCHOR, suggestWords } from "@/shared/site/search-synonyms";
import { loadPostsLite, usePostsLite } from "@/shared/client/use-posts-lite";

// /blog 的全文搜尋框（TODO A6，2026-11-21；2026-12-10 改成伺服器端，同日再提速）。
// 以前第一次聚焦就下載整份索引（/blog/search-index.json，原始 626 KB、br 274 KB）再在瀏覽器裡比對；
// 改成伺服器端（/api/search/text，SQLite FTS5＋bm25＋中文 bigram）之後不用下載索引，但 A21s 實機打完字要 0.51 秒才看到結果
// （0.15 秒等打字停＋約 0.335 秒 Cloudflare Tunnel 來回）。現在兩層：
// 1. 即時層：第一次 focus 下載文章的標題、標籤、摘要前 80 字（/posts-lite.json，br 約 22 KB），打字當下在瀏覽器比對、馬上顯示；
// 2. 全文：每個字都送 /api/search/text（不再等打字停，新的字一到就 abort 舊請求），回來後只在後面補上「內文才有」的文章。
//    已經顯示的列不換位置（mergeHits），即時層的列一開始就留好一行放片段（先放日期），全文回來時同一行換成命中片段——列高不變，手機版面不跳。
// 沒有 JS 時整塊不出現（noscript:hidden＝@media (scripting: none)），文章清單照常可以用。
// 2026-11-30 以前是先 hidden、水合後才拿掉：搜尋框水合完才冒出來，把下面整頁往下推
// （A21s 實機在載入後約 1.8 秒、CLS 0.058；桌機 Playwright 也有 0.037）。改成一開始就佔好位置，只在瀏覽器回報「沒有 JS」時藏起來。

const LIMIT = 10;
/** 片段只留一行（列高固定）：命中字前面最多留幾個字，手機一行約 28 個字，反白的字才不會被截到看不見 */
const BEFORE = 12;

type Hit = { href: string; title: string; sub: string; snippet: SearchSnippet | null };

export default function BlogSearch() {
  const [query, setQuery] = useState("");
  const term = searchTerm(query);
  const searching = term.length > 0;

  const lite = usePostsLite();
  const instant: Hit[] = searching && lite ? matchPostsLite(lite.zh, term, LIMIT).map((p) => ({ href: p.h, title: p.t, sub: p.d, snippet: null })) : [];

  // 全文結果連同它回答的字一起存：字改了舊結果就不算數（不用在 effect 裡同步清空 state）；失敗也記是哪個字失敗
  const [result, setResult] = useState<{ q: string; hits: SearchResult[] } | null>(null);
  const [failedQ, setFailedQ] = useState("");
  // 在 onChange 當下就送（不是 render 完才在 effect 裡送）：慢手機 render 一次十幾篇要幾十毫秒，這段時間請求已經在路上了。
  // 同一個字（例如只多打了注音符號、空白）不重送；新的字一到就 abort 上一個
  const inflight = useRef<{ q: string; ctrl: AbortController } | null>(null);
  const ask = (q: string) => {
    if (inflight.current?.q === q || (q && result?.q === q)) return;
    inflight.current?.ctrl.abort();
    inflight.current = null;
    if (!q) return;
    const ctrl = new AbortController();
    inflight.current = { q, ctrl };
    void (async () => {
      try {
        const res = await fetch(`/api/search/text?kind=post&limit=${LIMIT}&q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as SearchResponse;
        setResult({ q, hits: data.results });
      } catch (e) {
        if ((e as Error).name !== "AbortError") setFailedQ(q);
      } finally {
        if (inflight.current?.ctrl === ctrl) inflight.current = null;
      }
    })();
  };
  useEffect(() => () => inflight.current?.ctrl.abort(), []);
  const settled = result?.q === term;
  const failed = searching && failedQ === term;
  // 全文還沒回來時，後面先留著上一批全文結果（打字時清單不會一下空一下滿）——只限「同一個字多打或少打幾個字」（前一批的字是這次的開頭，或反過來）；
  // 換了一個字就不留，免得無關的舊結果接在即時層後面。舊的那批不顯示片段（反白的是上一個字），先放日期
  const stale = !settled && result && (term.startsWith(result.q) || result.q.startsWith(term));
  const server: Hit[] = !searching || !result ? [] : settled ? result.hits : stale ? result.hits.map((h) => ({ ...h, snippet: null })) : [];
  // 即時層的列在全文回來後換上片段（同一行，列高不變）
  const snippets = new Map(server.map((h) => [h.href, h.snippet] as const));
  const hits: Hit[] = searching ? mergeHits(instant, server, LIMIT).map((h) => ({ ...h, snippet: snippets.get(h.href) ?? h.snippet })) : [];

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

  // 查無結果的下一步（2026-12-13，S-17）：換個說法（同義詞，點了直接搜）＋去小工具總覽；全文搜尋回來、字面沒有、AI 也沒補到時才顯示，不是死路
  const empty = searching && settled && hits.length === 0 && related.length === 0;
  const suggestions = empty ? suggestWords(term).slice(0, 4) : [];
  const trySuggestion = (w: string) => {
    setQuery(w);
    ask(searchTerm(w));
  };

  return (
    <div className="mb-6 noscript:hidden">
      <label htmlFor="blog-search" className="sr-only">
        搜尋文章
      </label>
      <input
        id="blog-search"
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          ask(searchTerm(e.target.value));
        }}
        onFocus={loadPostsLite}
        placeholder="搜尋文章（標題、內文、指令…）"
        autoComplete="off"
        className="w-full bg-transparent border-b border-(--field-border) focus:border-(--accent) outline-hidden py-2 text-sm font-light text-(--text) placeholder:text-(--muted) transition-colors"
      />
      <p aria-live="polite" className="text-xs text-(--muted) font-mono mt-2 min-h-4">
        {searching &&
          (settled
            ? `${hits.length} 篇`
            : failed
              ? instant.length > 0
                ? `${instant.length} 篇（內文搜尋失敗，只比對標題與摘要）`
                : "搜尋失敗，請稍後再試"
              : instant.length > 0
                ? `${instant.length} 篇・搜尋內文中…`
                : "搜尋中…")}
      </p>
      {hits.length > 0 && (
        <ul className="mt-3 divide-y divide-(--border) border-y border-(--border)">
          {hits.map((h) => (
            <li key={h.href}>
              <Link href={h.href as Route} className="group block py-3">
                <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors">{h.title}</span>
                {/* 一律一行（truncate）：即時層先放日期，全文回來換成命中片段，列高不變 */}
                <span className="block truncate text-xs text-(--muted) font-light mt-1 leading-relaxed">
                  {h.snippet ? (
                    <>
                      {h.snippet.before.length > BEFORE ? `…${h.snippet.before.slice(-BEFORE)}` : h.snippet.before}
                      <mark className="bg-(--accent-lt) text-(--text) rounded-xs px-0.5">{h.snippet.match}</mark>
                      {h.snippet.after}
                    </>
                  ) : (
                    <span className="font-mono">{h.sub}</span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {empty && (
        <div data-testid="blog-search-empty" className="mt-4 space-y-3">
          <p className="text-sm font-light text-(--text) [overflow-wrap:anywhere]">找不到「{term}」的文章</p>
          {suggestions.length > 0 && (
            <div>
              <p className="text-xs text-(--muted) font-mono mb-1.5">換個說法試試</p>
              <ul className="flex flex-wrap gap-2">
                {suggestions.map((w) => (
                  <li key={w}>
                    <button type="button" onClick={() => trySuggestion(w)} className="min-h-11 sm:min-h-0 px-3 py-1.5 text-sm font-light text-(--accent) border border-(--accent) rounded-sm hover:bg-(--accent-lt) transition-colors">
                      {w}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-sm font-light text-(--muted)">
            也可以到
            <Link href={(isGuideIntent(term) ? JP_TRIP_ANCHOR : "/tools") as Route} className="mx-1 text-(--accent) underline underline-offset-4">
              {isGuideIntent(term) ? "日本旅行工具" : "小工具總覽"}
            </Link>
            找找看。
          </p>
        </div>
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
