import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import PageShell from "@/components/layout/PageShell";
import { getAllPosts } from "@/lib/content/blog";
import { getAllPostsEn } from "@/lib/content/blog-en";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版文章列表 /en/blog（2026-12-01，待辦 A5）：只列有英文版的幾篇（content/blog-en），最下面連回完整的中文列表。
// 篇數少，不做搜尋、主題、系列——一篇一行（日期＋標題＋一行描述），跟中文列表的「單篇」同一個樣子。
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

  return (
    <PageShell
      locale="en"
      eyebrow="Blog"
      title="Notes"
      intro="Every pitfall gets written down, so I only have to hit it once. These are the posts available in English."
    >
      <ul className="border-t border-(--border)">
        {posts.map((post) => (
          <li key={post.slug} className="border-b border-(--border)">
            {/* 手機（390px）日期放標題上面：完整日期佔 5.5rem 一欄的話，標題只剩 240px、一篇要折三行 */}
            <Link href={`/en/blog/${post.slug}`} className="group grid sm:grid-cols-[5.5rem_1fr] gap-x-3 gap-y-1 py-3">
              <span className="text-xs text-(--muted) font-mono sm:pt-1">{post.date}</span>
              <span className="min-w-0">
                <ViewTransition name={`post-title-${post.slug}`} share="morph" default="none">
                  <span className="block text-[15px] sm:text-base font-light text-(--text) group-hover:text-(--accent) transition-colors leading-relaxed">
                    {post.title}
                  </span>
                </ViewTransition>
                <span className="mt-0.5 text-sm font-light text-(--muted) line-clamp-2 sm:line-clamp-1">{post.description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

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
