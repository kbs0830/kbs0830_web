import type { Metadata } from "next";
import DotList from "@/shared/ui/DotList";
import { withShare } from "@/shared/site/share-meta";
import { getAllPosts, getSeriesPosts } from "@/features/blog/lib/blog";
import PageShell from "@/shared/layout/PageShell";
import BlogSearch from "@/features/blog/components/BlogSearch";
import { ArchiveNav, BlogLayout, PostArchive, SeriesShelf, TopicNav, groupByYearMonth, toListPost } from "@/features/blog/components/BlogIndex";
import { OWNER_NAME } from "@/shared/site/site";

export const metadata: Metadata = withShare({
  title: `記事 · 技術部落格 — ${OWNER_NAME}`,
  description: "自己架網站時真的踩過的坑與解法：Next.js、Tailwind、Cloudflare Tunnel、Windows 部署，也有日本旅遊與航班資料的整理。每篇都附實測過程，照著做就能避開。",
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
        {/* 搜尋放右欄最上面：桌機跟左欄「主題」頂端對齊（以前搜尋獨立一列在兩欄上面，差 85px） */}
        <BlogSearch />

        {/* 系列書架（2026-12-10 結論先行包 P2-10）：以前桌機、手機各渲染一份 DOM（max-lg:hidden＋lg:hidden），
            文字版（爬蟲、AI 讀到的 HTML）每個系列名、32 篇系列文的連結都出現兩次。現在只有一份 <details>：
            手機預設收合成一行，最新一篇單篇進第一～二屏（2026-12-07 U8）；桌機用 CSS（globals.css .blog-series）讓內容永遠攤開、不能收合，看起來跟以前一樣。
            零 JS：沒有用 JS 判斷螢幕寬度，水合後版面不會跳 */}
        <details className="blog-series group mb-6 lg:mb-14">
          <summary className="flex min-h-11 items-center gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-xs font-mono tracking-[0.2em] uppercase text-(--muted) hover:text-(--accent) transition-colors">
            <span aria-hidden="true" className="blog-series-arrow group-open:hidden">▸</span>
            <span aria-hidden="true" className="blog-series-arrow hidden group-open:inline">▾</span>
            <h2 id="blog-series" className="font-normal">
              系列 · Series <span>{series.length}</span>
            </h2>
          </summary>
          <SeriesShelf series={series} />
        </details>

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
