"use client";

import { useDeferredValue, useEffect, useEffectEvent, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import type { Route } from "next";
import Link from "next/link";
import Modal from "@/shared/ui/Modal";
import { SearchIcon } from "@/shared/ui/icons";
import { OPEN_QUICK_JUMP, PAGE_ITEMS, QUICK_JUMP_ID, isMonthPage, rankItems, searchPages, type JumpItem } from "@/shared/registry/site-map";
import { useLocale } from "@/shared/client/use-locale";
import { localeHref } from "@/shared/i18n/config";
import { JA_JUMP_ITEMS } from "@/shared/registry/tool-ja";
import type { SearchResponse } from "@/shared/site/search-types";
import { matchPostsLite, mergeHits, type PostLite } from "@/shared/site/posts-lite";
import { searchTerm } from "@/shared/site/search-text";
import { JP_TRIP_ANCHOR, suggestWords } from "@/shared/site/search-synonyms";
import { loadPostsLite, usePostsLite } from "@/shared/client/use-posts-lite";

type Index = { projects: JumpItem[]; toolsEn?: JumpItem[] };

// 全站快速跳轉（2026-11-23）：Ctrl+K／⌘K，或 NavBar／PageShell 的搜尋按鈕（送 OPEN_QUICK_JUMP 事件）。
// 掛在 layout，每一頁都能用。頁面清單編在 client 裡（shared/registry/site-map.ts）；作品清單第一次打開才下載 /jump-index.json。
// 文章（2026-12-10）不再整份下載全文：兩層，跟 /blog 搜尋框同一套——
//   即時層：第一次打開時另外下載文章的標題、標籤、摘要前 80 字（/posts-lite.json，br 約 22 KB），打字當下就比對、先列出來；
//   全文：每個字都問 /api/search/text（伺服器端 SQLite FTS5＋bm25，新的字一到就 abort 舊的），回來後只在每一組後面補上「內文才有」的文章，已經列出的不換位置。
// 頁面、作品、工具名稱還是在瀏覽器裡即時比對（不用等網路）；文章那一區失敗或還沒回來，不影響其他結果。
// 結果是一般的 <Link>（可以中鍵開新分頁）；↑↓ 只是移動高亮，Enter 等於點那一個連結。
/** 文章每一組最多幾篇（即時層＋全文合起來） */
const POST_LIMIT = 6;
/** 查無結果時列的熱門工具（2026-12-13，S-17）；找不到對應語言版本的就略過 */
const POPULAR_TOOLS = ["/tools/jpy", "/tools/japan-weather", "/tools/jp-holidays"] as const;

export default function QuickJump() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [index, setIndex] = useState<Index | null>(null);
  const [failed, setFailed] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const loading = useRef<AbortController | null>(null);
  const [sent, setSent] = useState(""); // 這一次打開已經送過紀錄的字

  // 打開：清空輸入、第一次打開時下載作品／文章清單。Ctrl+K、OPEN_QUICK_JUMP 事件、搜尋鈕（command="show-modal"，
  // 瀏覽器原生打開後 <Modal> 呼叫 onOpen）都走這裡
  const show = () => {
    setQuery("");
    setActive(0);
    setSent("");
    setOpen(true);
    loadPostsLite();
    if (loading.current) return;
    const ctrl = new AbortController();
    loading.current = ctrl;
    void (async () => {
      try {
        const res = await fetch("/jump-index.json", { signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        setIndex((await res.json()) as Index);
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setFailed(true);
        loading.current = null; // 下次打開再試一次
      }
    })();
  };
  const showFromEffect = useEffectEvent(show);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
      // 終端機、快捷鍵說明這些別的彈窗開著時不疊上去
      const other = document.querySelector("dialog[open]:not(.quick-jump)");
      if (other) return;
      e.preventDefault();
      if (document.querySelector("dialog.quick-jump[open]")) setOpen(false);
      else showFromEffect();
    };
    const onOpenEvent = () => showFromEffect();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_QUICK_JUMP, onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_QUICK_JUMP, onOpenEvent);
      loading.current?.abort();
    };
  }, []);

  // 英文頁（2026-12-01 雙語版）：介面字換英文、頁名英文在前（有英文版的頁面連英文版）；作品連英文作品頁、標題用英文；
  // 文章先列有英文版的（postsEn），中文文章另外一組、標明 in Chinese
  const locale = useLocale();
  const en = locale === "en";
  const ja = locale === "ja";
  // 英文頁的小工具：index 下載好之後換成英文名稱＋英文說明（toolsEn，jump-index.json），之前先用中文那份撐著
  const toolsEn = new Map((en ? (index?.toolsEn ?? []) : []).map((i) => [i.href, i]));
  const pageItems = ja
    ? JA_JUMP_ITEMS
    : en
      ? PAGE_ITEMS.map((p) => {
          const href = localeHref("en", p.href as Route);
          return toolsEn.get(href) ?? { ...p, title: p.sub || p.title, sub: p.title, href };
        })
      : PAGE_ITEMS;
  // 比對跟清單吃「晚一拍的字」（2026-12-02，A2）：輸入框先更新、先畫，幾十個 <Link> 的清單在可中斷的背景渲染裡換，打快時中間的字直接跳過
  const dq = useDeferredValue(query);
  const searching = dq.trim().length > 0;
  // 「日本指南」「福岡攻略」「懶人包」：站上沒有獨立的指南頁，導到 /tools 的日本旅行分組，放第一筆（2026-12-13，S-13）
  const guide: JumpItem = {
    href: localeHref(locale, JP_TRIP_ANCHOR as Route),
    title: ja ? "日本旅行ツール一覧" : en ? "Japan trip tools" : "日本旅行工具（入境、天氣、連假）",
    sub: ja ? "ガイド" : en ? "guide" : "指南",
  };
  const pages = searchPages(pageItems, dq, isMonthPage, guide);
  // 英文頁：作品的英文名在前、連 /en/projects/…（每個作品都有英文頁）
  const projectItems = index && !ja ? (en ? index.projects.map((p) => ({ ...p, title: p.sub || p.title, sub: "", keywords: `${p.title} ${p.keywords ?? ""}`, href: localeHref("en", p.href as Route) })) : index.projects) : [];
  const projects = searching ? rankItems(projectItems, dq) : [];
  const term = searchTerm(dq);

  // 文章：即時層（瀏覽器裡比對標題、標籤、摘要）先列，伺服器端全文搜尋的結果回來後接在後面（mergeHits：已經列出的不換位置）。
  // 全文結果連同它回答的字一起存，字改了舊結果就不顯示；失敗記下是哪個字（安靜失敗：即時層跟其他區照常）。
  // 英文頁：有英文版的文章（lang=en）一區、沒有英文版的中文文章（lang=zh）另一區，伺服器照這個順序回
  const lite = usePostsLite();
  // key＝語言＋字（同一個字在中文頁、英文頁的結果不一樣；Ctrl+K 掛在 layout，換頁不會重新掛載）
  const [apiPosts, setApiPosts] = useState<{ key: string; items: (JumpItem & { lang: string })[] } | null>(null);
  const [postsFailed, setPostsFailed] = useState("");
  const wantPosts = !ja && open && term.length > 0;
  // 在 onChange 當下就送：清單吃的是晚一拍的字（useDeferredValue），等它畫完才在 effect 裡送，慢手機上請求要晚出發幾十到一百毫秒。
  // 回來的結果照樣連同字一起存，畫面用的是 dq 那個字，追上了就對得起來。同一個字不重送；新的字一到就 abort 上一個
  const inflight = useRef<{ key: string; ctrl: AbortController } | null>(null);
  const keyOf = (q: string) => `${locale}:${q}`;
  const askPosts = (q: string) => {
    const key = keyOf(q);
    if (inflight.current?.key === key || (q && apiPosts?.key === key)) return;
    inflight.current?.ctrl.abort();
    inflight.current = null;
    if (!q || ja) return;
    const ctrl = new AbortController();
    inflight.current = { key, ctrl };
    void (async () => {
      try {
        const res = await fetch(`/api/search/text?kind=post&limit=${POST_LIMIT}${en ? "&locale=en" : ""}&q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as SearchResponse;
        setApiPosts({ key, items: data.results.map((r) => ({ href: r.href, title: r.title, sub: r.sub, lang: r.lang })) });
      } catch (e) {
        if ((e as Error).name !== "AbortError") setPostsFailed(key);
      } finally {
        if (inflight.current?.ctrl === ctrl) inflight.current = null;
      }
    })();
  };
  useEffect(() => () => inflight.current?.ctrl.abort(), []);
  const postsDone = ja || !term || apiPosts?.key === keyOf(term) || postsFailed === keyOf(term);
  const postItems = wantPosts && apiPosts?.key === keyOf(term) ? apiPosts.items : [];
  const instantOf = (items: readonly PostLite[] | undefined) =>
    wantPosts && items ? matchPostsLite(items, term, POST_LIMIT).map((p): JumpItem => ({ href: p.h, title: p.t, sub: p.d })) : [];
  const postsEn = en ? mergeHits(instantOf(lite?.en), postItems.filter((p) => p.lang === "en"), POST_LIMIT) : [];
  const posts = mergeHits(instantOf(lite?.zh), en ? postItems.filter((p) => p.lang !== "en") : postItems, POST_LIMIT);
  const literal = pages.length + projects.length + postsEn.length + posts.length;

  // 語意搜尋（TODO H5）：字面比對找不到幾個結果時，停下打字 0.5 秒後問本機 AI 的 embedding（/api/search）。
  // 結果連同它回答的字一起存，字改了舊結果就不顯示（不用在 effect 裡同步清空 state）
  const [semantic, setSemantic] = useState<{ q: string; items: JumpItem[] } | null>(null);
  const wantSemantic = !ja && open && term.length >= 2 && literal < 3 && (index !== null || failed) && postsDone;
  useEffect(() => {
    if (!wantSemantic) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
          if (!res.ok) return;
          const data: { results?: { title: string; href: string }[] } = await res.json();
          setSemantic({ q: term, items: (data.results ?? []).map((r) => ({ ...r, sub: "" })) });
        } catch {
          // AI 沒開或被限流：安靜地只顯示字面結果
        }
      })();
    }, 500);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [wantSemantic, term]);
  const shown = new Set([...pages, ...projects, ...postsEn, ...posts].map((i) => i.href));
  const related = wantSemantic && semantic?.q === term ? semantic.items.filter((i) => !shown.has(i.href)) : [];

  const groups = [
    { label: ja ? "ページ" : en ? "Pages" : "頁面 · Pages", items: pages },
    // 沒輸入時只列頁面，清單不會一打開就很長
    { label: en ? "Work" : "作品 · Work", items: projects },
    { label: "Posts", items: postsEn },
    { label: en ? "Posts (in Chinese)" : "文章 · Blog", items: posts },
    { label: en ? "Related (AI, in Chinese)" : "相關 · Related（AI）", items: related.map((r) => ({ ...r, sub: en ? "related" : "語意相關" })) },
  ];
  const sections: { label: string; items: JumpItem[]; start: number }[] = [];
  let total = 0;
  for (const g of groups) {
    sections.push({ ...g, start: total });
    total += g.items.length;
  }
  const current = Math.min(active, Math.max(total - 1, 0));

  const close = () => setOpen(false);

  // 查無結果的下一步（2026-12-13，S-17）：同義詞建議（點了直接換成那個字）＋熱門工具 3 個。AI 語意搜尋還在找、清單還沒載好時先不顯示，免得閃一下
  const emptyState = open && searching && total === 0 && dq === query && (index !== null || failed) && postsDone && !(wantSemantic && semantic?.q !== term);
  const suggestions = emptyState ? suggestWords(term, { latinOnly: en }).slice(0, 4) : [];
  const popular = emptyState ? POPULAR_TOOLS.flatMap((h) => pageItems.find((p) => p.href === localeHref(locale, h as Route)) ?? []) : [];
  const trySuggestion = (w: string) => {
    setQuery(w);
    setActive(0);
    askPosts(searchTerm(w));
  };

  // 搜尋字紀錄（2026-12-02，流量第二輪⑤）：只記「停下打字 1.5 秒」的那個字＋有沒有結果，同一個字同一次打開只送一次；
  // 點了結果再送「字＋點了哪一頁」。匿名（沒有 cookie、IP 不存；字串先在伺服器端過濾 email、網址、長數字），站長自己逛後台不送。
  // 搜尋結果要等作品、文章清單載入（或失敗）才算數，不然會把「還沒載入」當成沒結果。細節見 features/stats/lib/site-search.ts
  const logOk = () => open && (index !== null || failed) && postsDone && !location.pathname.startsWith("/admin");
  const sendLog = (payload: { q: string; hit?: boolean; href?: string }) => {
    try {
      navigator.sendBeacon?.("/api/site-search", JSON.stringify(payload));
    } catch {
      // 紀錄失敗不影響搜尋
    }
  };
  const logSearch = useEffectEvent((q: string) => {
    if (!logOk() || sent === q) return;
    setSent(q);
    sendLog({ q, hit: total > 0 });
  });
  const loggable = open && term.length >= 2 && dq === query && (index !== null || failed) && postsDone;
  useEffect(() => {
    if (!loggable) return;
    const timer = setTimeout(() => logSearch(term), 1500);
    return () => clearTimeout(timer);
  }, [loggable, term]);
  const logClick = (href: string) => {
    if (!logOk() || term.length < 2) return;
    // 1.5 秒內就點了結果：先補送這個字的搜尋，再送點擊
    if (sent !== term) {
      setSent(term);
      sendLog({ q: term, hit: total > 0 });
    }
    sendLog({ q: term, href });
  };
  // 清單只在打開時才畫，而且晚一拍（2026-11-30，Galaxy A21s 實測）：原本對話框關著時也畫了全部頁面（57～72 個 <Link>），
  // 每一頁的 HTML 都帶著、每一頁都要水合；按搜尋鈕時整串重畫，script 189ms、回應 400～600ms，關掉時再重畫一次。
  // 現在先畫對話框跟輸入框（馬上出現、可以打字），清單用 useDeferredValue 在下一輪（可中斷的背景渲染）才掛上
  const listOpen = useDeferredValue(open);

  const linkAt = (i: number) => listRef.current?.querySelector<HTMLAnchorElement>(`[data-index="${i}"]`);

  const onInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (dq !== query) return; // 清單還停在上一個字（背景渲染沒跑完）：不要跳到舊結果，再按一次
      linkAt(current)?.click();
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    if (total === 0) return;
    const next = (current + (e.key === "ArrowDown" ? 1 : -1) + total) % total;
    setActive(next);
    linkAt(next)?.scrollIntoView({ block: "nearest" });
  };

  // Enter 會開的那一筆（畫面上高亮的）：右下角的提示照實寫出它的名字，跟實際第一筆一致（S-14）
  const target = dq === query && total > 0 ? sections.flatMap((s) => s.items)[current] : undefined;
  const status = ja
    ? searching
      ? total === 0 ? "該当するページがありません" : `${total} 件`
      : "ページ名やキーワードを入力"
    : en
    ? failed && searching
      ? "Couldn't load projects — searching pages and posts only"
      : searching && !index
        ? "Loading projects…"
        : searching
          ? total === 0 ? (wantSemantic && semantic?.q !== term ? "No exact match — asking the AI for related pages…" : "No results") : `${total} results`
          : "Type to search projects and posts too"
    : failed && searching
      ? "作品清單載入失敗，只搜尋頁面與文章"
      : searching && !index
        ? "載入作品中…"
        : searching
          ? total === 0 ? (wantSemantic && semantic?.q !== term ? "沒有字面符合，AI 找相關內容中…" : "沒有符合的結果") : `${total} 筆`
          : "輸入關鍵字也會搜尋作品跟文章";

  return (
    <Modal
      open={open}
      onClose={close}
      onOpen={show}
      id={QUICK_JUMP_ID}
      // 2026-12-12（手機 INP）：搜尋鈕、Ctrl+K、點外面關，都先畫這一格才 showModal()／close()——整頁 inert 的重算不再算進按下去的回應時間（細節見 Modal）
      paintFirst
      label={ja ? "クイック移動" : en ? "Quick jump" : "快速跳轉"}
      className="quick-jump w-[calc(100%-2rem)] max-w-lg mt-[12svh]"
    >
      <div className="border border-(--border) rounded-sm bg-(--surface) overflow-hidden">
        {/* 焦點提示改成這條底線變靛藍：全站 :focus-visible 的外框（沒包 layer，outline-hidden 蓋不掉）框在輸入框上很擠，用 inline style 關掉 */}
        <div className="flex items-center gap-3 px-4 border-b border-(--border) focus-within:border-(--accent) transition-colors">
          <SearchIcon className="shrink-0 text-(--muted)" />
          {open && (
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
                askPosts(searchTerm(e.target.value));
              }}
              onKeyDown={onInputKeyDown}
              aria-label={ja ? "ページを検索" : en ? "Search pages, projects and posts" : "搜尋頁面、作品、文章"}
              placeholder={ja ? "どこへ移動しますか？ページ名・キーワード…" : en ? "Where to? Pages, projects, posts…" : "要去哪裡？頁面、作品、文章…"}
              autoComplete="off"
              enterKeyHint="go"
              style={{ outline: "none" }}
              className="w-full bg-transparent py-4 text-[15px] sm:text-sm font-light text-(--text) placeholder:text-(--muted)"
            />
          )}
          <kbd className="hidden pointer-fine:inline shrink-0 px-1.5 py-0.5 text-[10px] text-(--muted) border border-(--border) rounded-sm font-mono">
            Esc
          </kbd>
        </div>

        <div ref={listRef} className="max-h-[min(60svh,28rem)] overflow-y-auto overscroll-contain py-2">
          {open &&
            listOpen &&
            sections.map(
            (s) =>
              s.items.length > 0 && (
                <section key={s.label} aria-label={s.label}>
                  <p className="px-4 pt-3 pb-1 text-[11px] sm:text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono">{s.label}</p>
                  <ul>
                    {s.items.map((item, j) => {
                      const i = s.start + j;
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href as Route}
                            data-index={i}
                            onClick={() => {
                              logClick(item.href);
                              close();
                            }}
                            onMouseMove={() => setActive(i)}
                            className={`flex items-baseline justify-between gap-4 px-4 py-2.5 transition-colors ${
                              i === current ? "bg-(--accent-lt) text-(--accent)" : "text-(--text)"
                            }`}
                          >
                            <span className="text-[15px] sm:text-sm font-light truncate">{item.title}</span>
                            <span className="shrink-0 text-[11px] text-(--muted) font-mono">{item.sub}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ),
          )}
          {open && listOpen && emptyState && (
            <div data-testid="quick-jump-empty" className="px-4 py-3 space-y-4">
              <p className="text-[15px] sm:text-sm font-light text-(--text) [overflow-wrap:anywhere]">
                {ja ? `「${term}」は見つかりません` : en ? `Nothing found for "${term}"` : `找不到「${term}」`}
              </p>
              {suggestions.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] sm:text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono">{ja ? "言い換えてみる" : en ? "Try instead" : "換個說法試試"}</p>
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
              {popular.length > 0 && (
                <div>
                  <p className="pb-1 text-[11px] sm:text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono">{ja ? "よく使うツール" : en ? "Popular tools" : "熱門小工具"}</p>
                  <ul className="-mx-4">
                    {popular.map((item) => (
                      <li key={item.href}>
                        <Link href={item.href as Route} onClick={close} className="flex items-baseline justify-between gap-4 px-4 py-2.5 text-(--text) hover:bg-(--accent-lt) hover:text-(--accent) transition-colors">
                          <span className="text-[15px] sm:text-sm font-light truncate">{item.title}</span>
                          <span className="shrink-0 text-[11px] text-(--muted) font-mono">{item.sub}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 px-4 py-2.5 border-t border-(--border) text-[11px] text-(--muted) font-mono">
          <p aria-live="polite">{status}</p>
          <p data-testid="quick-jump-enter" className="hidden pointer-fine:block min-w-0 truncate text-right">
            {ja ? "↑↓ 選択 · Enter " : en ? "↑↓ select · Enter " : "↑↓ 選擇 · Enter "}
            {target ? `→ ${target.title}` : ja ? "移動" : en ? "go" : "前往"}
          </p>
        </div>
      </div>
    </Modal>
  );
}
