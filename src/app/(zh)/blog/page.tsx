import type { Metadata } from "next";
import DotList from "@/components/ui/DotList";
import { withShare } from "@/lib/site/share-meta";
import { getAllPosts, getSeriesPosts } from "@/lib/content/blog";
import PageShell from "@/components/layout/PageShell";
import BlogSearch from "@/components/content/BlogSearch";
import { ArchiveNav, BlogLayout, PostArchive, SeriesShelf, TopicNav, groupByYearMonth, toListPost } from "@/components/content/BlogIndex";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `記事 · 技術部落格 — ${OWNER_NAME}`,
  description: "Next.js 16、Tailwind v4、Cloudflare Tunnel、Windows 自架網站的踩坑紀錄：每篇都是真的發生過、附解法，下次就不用再踩一次。",
  alternates: { canonical: "/blog", types: { "text/markdown": "/blog.md", "application/rss+xml": "/feed.xml" } },
});

// 2026-12-01 改版（待辦「改版：記事列表頁」，使用者：「我要網站改版！」）：
// - 主題：11 個主題直接攤開（以前收在「依主題」<details> 裡），點了到 /blog/tags/<slug>——原本就有的靜態頁，網址可以分享。
//   不用 ?topic=：讀 searchParams 會讓這頁從靜態變成「外殼＋串流」（Cache Components），還跟 tag 頁重複一份
// - 系列：一個系列一列（名稱・篇數・期間・總閱讀時間），點開照 seriesOrder 列篇目。2026-11-30 版每個系列是一張大卡，手機第一屏被四張卡佔滿、一篇單篇都看不到
// - 單篇：依年 → 月分段，左欄（手機是一行）可以跳到某個月；每列加上閱讀時間、主題
// 更早的經過：2026-11-30 精簡（系列集中、一篇一行）、2026-11-29 搜尋框放最上面、2026-11-26 統一叫「記事 · Notes」（<title> 留「技術部落格」給搜尋）
export default function BlogIndexPage() {
  const posts = getAllPosts();
  const seriesNames = [...new Set(posts.flatMap((p) => (p.series ? [p.series] : [])))]; // 最新一篇所在的系列在前
  const series = seriesNames.map((name) => ({ name, posts: getSeriesPosts(name).map((p) => toListPost(p)) }));
  const singles = groupByYearMonth(posts.filter((p) => !p.series).map((p) => toListPost(p)));
  const singleCount = singles.reduce((n, y) => n + y.count, 0);

  return (
    <PageShell eyebrow="Blog" title={<DotList items={["記事", "Notes"]} />} intro="踩過的坑都寫下來，下次就不用再踩一次。">
      <div className="lg:ml-60">
        <BlogSearch />
      </div>

      <BlogLayout
        aside={
          <>
            <TopicNav posts={posts} />
            <div className="hidden lg:block">
              <ArchiveNav groups={singles} />
            </div>
          </>
        }
      >
        <section aria-labelledby="blog-series" className="mb-10 sm:mb-14">
          <h2 id="blog-series" className="mb-3 text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
            系列 · Series <span>{series.length}</span>
          </h2>
          <SeriesShelf series={series} />
        </section>

        <section aria-labelledby="blog-notes">
          <h2 id="blog-notes" className="mb-3 text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
            單篇 · Notes <span>{singleCount}</span>
          </h2>
          <PostArchive groups={singles} jump />
        </section>
      </BlogLayout>
    </PageShell>
  );
}
