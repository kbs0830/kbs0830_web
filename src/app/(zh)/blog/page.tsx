import type { Metadata } from "next";
import DotList from "@/components/ui/DotList";
import { ViewTransition } from "react";
import { withShare } from "@/lib/site/share-meta";
import Link from "next/link";
import { getAllPosts, getAllTags, getSeriesPosts, type BlogPost } from "@/lib/content/blog";
import PageShell from "@/components/layout/PageShell";
import BlogSearch from "@/components/content/BlogSearch";
import { OWNER_NAME } from "@/lib/site/site";
import Phrase from "@/components/ui/Phrase";

export const metadata: Metadata = withShare({
  title: `記事 · 技術部落格 — ${OWNER_NAME}`,
  description: "Next.js 16、Tailwind v4、Cloudflare Tunnel、Windows 自架網站的踩坑紀錄：每篇都是真的發生過、附解法，下次就不用再踩一次。",
  alternates: { canonical: "/blog", types: { "text/markdown": "/blog.md", "application/rss+xml": "/feed.xml" } },
});

export default function BlogIndexPage() {
  const posts = getAllPosts();
  const tags = getAllTags();
  // 2026-11-30 整理（使用者：「BLOG 跟小工具現在增長有點胖」，選了「加系列＋精簡列表」）：
  // 手機原本要滑約 12 個畫面——系列卡散在列表中間、其他 28 篇每篇都是標題＋整段描述＋標籤。
  // 改成：①所有系列集中在最上面一區（依最新一篇排）②其他文章依月份分組、一篇一行（日期＋標題，描述只留一行，標籤到文章頁才看）
  const seriesNames = [...new Set(posts.flatMap((p) => (p.series ? [p.series] : [])))];
  const series = seriesNames.map((name) => ({ name, posts: getSeriesPosts(name) }));
  const singles = posts.filter((p) => !p.series);
  const months = Map.groupBy(singles, (p) => p.date.slice(0, 7));
  // 2026-11-26（TODO N6）：導覽列、首頁區塊、這頁統一叫「記事 · Notes」；<title> 留「技術部落格」給搜尋

  return (
    <PageShell eyebrow="Blog" title={<DotList items={["記事", "Notes"]} />} intro="踩過的坑都寫下來，下次就不用再踩一次。">

      {/* 2026-11-29（美編建議 3）：搜尋框放最上面，標籤收成一列「依主題 · Topics」點開才列。
          原本 38 個標籤攤開，手機上 13 行、第一篇文章要滑到第二屏；來這頁是要看文章，不是看標籤。
          （更早：2026-11-25 拿掉「RSS 訂閱 · Feed」連結，/feed.xml 只寫在 <head>。）
          標籤連結 py-1 -my-1：點擊範圍 16→24px（TODO M12），行距不變；summary 同樣 py-1 */}
      <BlogSearch />

      <details className="group mb-12">
        <summary className="inline-flex items-center gap-2 py-1 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-xs font-mono text-(--muted) hover:text-(--accent) transition-colors">
          依主題 · Topics <span>{tags.length}</span>
          <span aria-hidden className="group-open:hidden">▾</span>
          <span aria-hidden className="hidden group-open:inline">▴</span>
        </summary>
        <nav aria-label="依標籤瀏覽" className="flex flex-wrap gap-x-4 gap-y-2 mt-4 text-xs font-mono">
          {tags.map((t) => (
            <Link key={t.slug} href={`/blog/tags/${t.slug}`} className="inline-block py-1 -my-1 text-(--muted) hover:text-(--accent) transition-colors">
              #{t.tag} <span>{t.count}</span>
            </Link>
          ))}
        </nav>
      </details>

      {/* 系列（2026-11-26 TODO M10 起合成「系列卡」，點開才列篇目、照 1、2、3… 的順序；2026-11-30 集中到最上面一區） */}
      <section aria-labelledby="blog-series" className="mb-14">
        <h2 id="blog-series" className={sectionLabel}>
          系列 · Series <span>{series.length}</span>
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
          {series.map((s) => (
            <SeriesCard key={s.name} name={s.name} posts={s.posts} />
          ))}
        </div>
      </section>

      <section aria-labelledby="blog-notes">
        <h2 id="blog-notes" className={sectionLabel}>
          單篇 · Notes <span>{singles.length}</span>
        </h2>
        <div className="space-y-8">
          {[...months].map(([month, items]) => (
            <div key={month}>
              <h3 className="text-xs font-mono tracking-[0.15em] text-(--muted) pb-2 border-b border-(--border)">
                {month.replace("-", " · ")}
              </h3>
              <ul>
                {items.map((post) => (
                  <PostRow key={post.slug} post={post} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </PageShell>
  );
}

const sectionLabel = "mb-4 text-xs font-mono tracking-[0.2em] uppercase text-(--muted)";

function PostRow({ post }: { post: BlogPost }) {
  return (
    <li className="border-b border-(--border)">
      <Link href={`/blog/${post.slug}`} className="group grid grid-cols-[2.75rem_1fr] gap-x-3 py-3">
        <span className="text-xs text-(--muted) font-mono pt-1">{post.date.slice(5)}</span>
        <span className="min-w-0">
          {/* O3（2026-11-26）：點進文章時標題 morph 到文章頁的 <h1>，跟作品卡→作品頁同一套 */}
          <ViewTransition name={`post-title-${post.slug}`} share="morph" default="none">
            <span className="block text-[15px] sm:text-base font-light text-(--text) group-hover:text-(--accent) transition-colors leading-relaxed">
              <Phrase>{post.title}</Phrase>
            </span>
          </ViewTransition>
          <span className="mt-0.5 text-sm font-light text-(--muted) line-clamp-1">{post.description}</span>
        </span>
      </Link>
    </li>
  );
}

function SeriesCard({ name, posts }: { name: string; posts: BlogPost[] }) {
  const first = posts[0];
  const last = posts.at(-1)!;
  const dates = posts.map((p) => p.date).toSorted();
  const range = dates[0] === dates.at(-1) ? dates[0] : `${dates[0]} – ${dates.at(-1)}`;
  return (
    <details className="group border border-(--border) rounded-sm bg-(--surface) px-4 py-4">
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span className="block text-base font-light text-(--text) group-hover:text-(--accent) transition-colors">
          {name} <span className="text-sm text-(--muted)">· {posts.length} 篇</span>
        </span>
        <span className="block mt-1 text-xs text-(--muted) font-mono">{range}</span>
        <span className="mt-1 text-sm font-light text-(--muted) line-clamp-1">從「{first.title}」開始讀</span>
        <span className="block mt-2 text-xs text-(--accent) font-mono">
          <span className="group-open:hidden">展開篇目 ▾</span>
          <span className="hidden group-open:inline">收合 ▴</span>
        </span>
        <span className="sr-only">最新一篇：{last.title}</span>
      </summary>
      <ol className="mt-4 pt-3 border-t border-(--border) space-y-3">
        {posts.map((p, i) => (
          <li key={p.slug}>
            <Link href={`/blog/${p.slug}`} className="group/item flex gap-3 py-1 -my-1">
              <span className="text-xs text-(--muted) font-mono shrink-0 w-5 pt-0.5">{i + 1}.</span>
              <span className="min-w-0">
                <ViewTransition name={`post-title-${p.slug}`} share="morph" default="none">
                  <span className="block text-[15px] font-light text-(--text) group-hover/item:text-(--accent) transition-colors leading-relaxed"><Phrase>{p.title}</Phrase></span>
                </ViewTransition>
                <span className="block text-xs text-(--muted) font-mono mt-0.5">{p.date}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </details>
  );
}
