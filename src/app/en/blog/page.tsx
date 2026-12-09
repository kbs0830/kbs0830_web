import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageShell from "@/shared/layout/PageShell";
import { PostArchive, groupByYearMonth } from "@/features/blog/components/BlogIndex";
import { getAllPosts, readingMinutes } from "@/features/blog/lib/blog";
import { getAllPostsEn } from "@/features/blog/lib/blog-en";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版文章列表 /en/blog（2026-12-01，待辦 A5）：只列有英文版的幾篇（content/blog-en），最下面連回完整的中文列表。
// 篇數少，不做搜尋、主題篩選、系列。2026-12-01 改版：跟中文列表同一套「依年月分段＋一篇一列」（標題、一行摘要、日期・閱讀時間・主題），
// 主題只顯示、不做篩選——8 篇分到 11 個主題，每個篩選頁只剩一兩篇，還要多一組 /en/blog/tags 路由跟 hreflang 配對。
export const metadata: Metadata = withShare({
  title: `Notes · Tech blog — ${OWNER_NAME}`,
  description:
    "Things that broke on a self-hosted Next.js site (Windows desktop, Cloudflare Tunnel, Tailwind v4) and how each one was fixed. A selection translated from the Chinese blog.",
  alternates: { canonical: "/en/blog", types: { "text/markdown": "/en/blog.md", "application/rss+xml": "/en/feed.xml" } },
});

export default function EnglishBlogIndexPage() {
  const posts = getAllPostsEn();
  if (posts.length === 0) notFound();
  const total = getAllPosts().length;
  const groups = groupByYearMonth(
    posts.map((p) => ({ slug: p.slug, href: `/en/blog/${p.slug}` as Route, title: p.title, date: p.date, description: p.description, minutes: readingMinutes(p.content), topics: p.tags })),
  );

  return (
    <PageShell
      locale="en"
      eyebrow="Blog"
      title="Notes"
      intro="Every pitfall gets written down, so I only have to hit it once. These are the posts available in English."
    >
      <div className="max-w-3xl">
        <PostArchive groups={groups} locale="en" yearLevel={2} />
      </div>

      <p className="mt-10 text-sm font-light text-(--muted)">
        The full blog has {total} posts, written in Traditional Chinese:{" "}
        <Link href="/blog" hrefLang="zh-Hant" className="text-(--accent) underline decoration-(--border) underline-offset-4 hover:decoration-(--accent) transition-colors">
          all posts
        </Link>
        .
      </p>
    </PageShell>
  );
}
