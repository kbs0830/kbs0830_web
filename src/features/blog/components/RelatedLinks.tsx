import type { Route } from "next";
import Link from "next/link";
import { getAllPosts } from "@/features/blog/lib/blog";
import { getAllPostsEn } from "@/features/blog/lib/blog-en";
import { EN_POSTS, hasEnglish, type Locale } from "@/shared/i18n/config";
import { TOOL_EN, toolUiEn } from "@/shared/registry/tool-en";
import { postsForTool, toolsForPost } from "@/features/blog/lib/related";
import { ALL_TOOL_PAGES } from "@/shared/registry/tool-registry";

// 文章 ↔ 工具互相連結的那一塊（TODO V8，2026-11-27）。對應表在 features/blog/lib/related.ts。沒有對應就什麼都不顯示。
// 樣式沿用文章頁「下一篇」那種細框卡片，不新增設計。列印不印。

function Block({ label, items, track }: { label: string; track: string; items: { href: Route; title: string; sub?: string }[] }) {
  if (items.length === 0) return null;
  return (
    <aside className="mt-12 print:hidden">
      <p className="mb-3 text-[11px] sm:text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono">{label}</p>
      <ul className="space-y-2">
        {items.map((it, i) => (
          <li key={it.href}>
            <Link
              href={it.href}
              data-track={`${track}-${i + 1}`}
              className="group block min-h-11 border border-(--border) rounded-sm bg-(--surface) px-4 py-3 hover:border-(--accent) transition-colors"
            >
              <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors">{it.title}</span>
              {it.sub && <span className="block mt-0.5 text-xs font-light text-(--muted) leading-relaxed">{it.sub}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** 文章頁：這篇相關的工具（英文頁：只列有英文版的工具，連 /en 頁；文章本身有英文版時才會出現在英文頁） */
export function RelatedTools({ slug, locale = "zh-Hant" }: { slug: string; locale?: Locale }) {
  if (locale === "en") {
    const items = toolsForPost(slug).flatMap((href) => {
      const e = TOOL_EN[href];
      return e && hasEnglish(href) ? [{ href: `/en${href}` as Route, title: e.name, sub: e.desc }] : [];
    });
    return <Block label="Related tools" track="rel-tool" items={items} />;
  }
  const items = toolsForPost(slug).flatMap((href) => {
    const t = ALL_TOOL_PAGES.find((p) => p.href === href);
    return t ? [{ href, title: `${t.zh} · ${t.en}`, sub: t.desc }] : [];
  });
  return <Block label="相關工具 · Related tools" track="rel-tool" items={items} />;
}

/** 工具頁：寫過這個工具背後的故事的文章 */
export function RelatedPostsForTool({ href, locale = "zh-Hant", inFold = false }: { href: string; locale?: Locale; inFold?: boolean }) {
  // inFold：放進 ToolNote「出處與說明」收合區（2026-12-13 使用者決定）：只留一行文字連結、最多 2 篇、不另開區塊；中文頁與有英文版的文章才顯示
  if (inFold) {
    if (locale === "ja") return null;
    const bySlug = new Map((locale === "en" ? getAllPostsEn() : getAllPosts()).map((p) => [p.slug, p]));
    const posts = postsForTool(href)
      .filter((slug) => locale !== "en" || EN_POSTS.includes(slug))
      .flatMap((slug) => bySlug.get(slug) ?? [])
      .slice(0, 2);
    if (posts.length === 0) return null;
    const base = locale === "en" ? "/en/blog" : "/blog";
    return (
      <p>
        {locale === "en" ? "Behind this tool: " : "這個工具背後的故事："}
        {posts.map((p, i) => (
          <span key={p.slug}>
            {i > 0 && (locale === "en" ? " · " : "、")}
            <Link href={`${base}/${p.slug}` as Route} data-track={`rel-post-${i + 1}`} className="underline underline-offset-4 decoration-(--border) hover:text-(--accent) transition-colors">
              {p.title}
            </Link>
          </span>
        ))}
      </p>
    );
  }
  if (locale === "en") {
    // 英文頁：只列有英文版的文章，連到 /en/blog/<slug>
    const enBySlug = new Map(getAllPostsEn().map((p) => [p.slug, p]));
    const items = postsForTool(href).flatMap((slug) => {
      const p = EN_POSTS.includes(slug) ? enBySlug.get(slug) : undefined;
      return p ? [{ href: `/en/blog/${p.slug}` as Route, title: p.title, sub: p.description }] : [];
    });
    return <Block label={toolUiEn.relatedPosts} track="rel-post" items={items} />;
  }
  const bySlug = new Map(getAllPosts().map((p) => [p.slug, p]));
  const items = postsForTool(href).flatMap((slug) => {
    const p = bySlug.get(slug);
    return p ? [{ href: `/blog/${p.slug}` as Route, title: p.title, sub: p.description }] : [];
  });
  return <Block label="相關記事 · Related posts" track="rel-post" items={items} />;
}
