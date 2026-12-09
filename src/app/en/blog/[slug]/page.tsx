import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { ViewTransition } from "react";
import { postMdxComponents } from "@/features/blog/components/post-mdx";
import PageShell from "@/shared/layout/PageShell";
import JsonLd from "@/shared/ui/JsonLd";
import TagBadge from "@/shared/ui/TagBadge";
import { getHeadings, readingMinutes } from "@/features/blog/lib/blog";
import { getAdjacentPostsEn, getAllPostsEn, getPostEnBySlug, topicLabelEn } from "@/features/blog/lib/blog-en";
import { MIN_TOC_HEADINGS, PostTocInline, PostTocSide } from "@/features/blog/components/PostToc";
import { PostAuthor, PostNav, RelatedPosts } from "@/features/blog/components/PostEnd";
import { RelatedTools } from "@/features/blog/components/RelatedLinks";
import { mdxOptionsEn } from "@/features/blog/lib/mdx-options";
import { withShare } from "@/shared/site/share-meta";
import { PERSON_ID, REPO_URL, SITE_URL } from "@/shared/site/site";
import "@/app/(zh)/blog/[slug]/article.css";

// 英文文章頁 /en/blog/<slug>（2026-12-01，待辦 A5）。內文元件跟中文文章頁共用（features/blog/components/post-mdx.tsx）。
// 跟中文版的差別：沒有留言、「有幫到你嗎」、瀏覽器翻譯、相關工具、系列導覽（那些介面跟資料都是中文）；
// 多一行連回中文原文。hreflang（⇄ /blog/<slug>）由 withShare 依 canonical 自動產生。
type PostPageProps = { params: Promise<{ slug: string }> };

// 跟中文版一樣整頁靜態：清單外的網址才會是真的 404（Cache Components 規則）
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return getAllPostsEn().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostEnBySlug(slug);
  if (!post) return {};

  const url = `/en/blog/${post.slug}`;
  const shared = withShare(
    {
      title: `${post.seoTitle ?? post.title} — PINGWEI LI`,
      description: post.description,
      alternates: { canonical: url, types: { "text/markdown": `${url}.md`, "application/rss+xml": "/en/feed.xml" } },
    },
    { ownImage: true }, // 分享圖是同資料夾的 opengraph-image.tsx
  );
  return {
    ...shared,
    openGraph: { ...shared.openGraph, title: post.title, type: "article", publishedTime: post.date, authors: ["PINGWEI LI"], tags: post.tags.map(topicLabelEn) },
    twitter: { ...shared.twitter, title: post.title },
  };
}

export default async function EnglishBlogPostPage({ params }: PostPageProps) {
  const { slug } = await params;
  const post = getPostEnBySlug(slug);
  if (!post) notFound();
  const { older, newer } = getAdjacentPostsEn(post.slug);
  const headings = getHeadings(post.content);
  const url = `${SITE_URL}/en/blog/${post.slug}`;
  // 相關文章：英文版只有幾篇，沒有語意相似度的對照表，用共同主題挑（多的在前、同分新的在前），上下篇已經列的不重複
  const shown = new Set([post.slug, older?.slug, newer?.slug]);
  const related = getAllPostsEn()
    .filter((p) => !shown.has(p.slug))
    .map((p) => ({ p, shared: p.tags.filter((t) => post.tags.includes(t)).length }))
    .filter(({ shared }) => shared > 0)
    .toSorted((a, b) => b.shared - a.shared || b.p.date.localeCompare(a.p.date))
    .slice(0, 2)
    .map(({ p }) => ({ slug: p.slug, title: p.title, meta: p.tags.map(topicLabelEn).join(" · ") }));

  return (
    <PageShell locale="en" backHref="/en/blog" backLabel="Notes" printable>
      <ViewTransition
        enter={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
        exit={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
        default="none"
      >
        <div>
          <JsonLd
            data={{
              "@context": "https://schema.org",
              "@type": "BlogPosting",
              headline: post.title,
              description: post.description,
              datePublished: post.date,
              dateModified: post.date,
              inLanguage: "en",
              url,
              // 這篇是中文原文的翻譯：告訴搜尋引擎兩篇是同一份內容的不同語言
              translationOfWork: { "@type": "BlogPosting", "@id": `${SITE_URL}/blog/${post.slug}`, inLanguage: "zh-Hant" },
              author: { "@type": "Person", "@id": PERSON_ID, name: "PINGWEI LI", url: SITE_URL },
            }}
          />
          <JsonLd
            data={{
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/en` },
                { "@type": "ListItem", position: 2, name: "Notes", item: `${SITE_URL}/en/blog` },
                { "@type": "ListItem", position: 3, name: post.title, item: url },
              ],
            }}
          />

          {/* 跟中文文章頁同一個版面（2026-12-01 改版）：lg 以上右邊是目錄側欄，文末作者／上下篇／相關文章共用 PostEnd.tsx */}
          <div className="lg:grid lg:grid-cols-[minmax(0,42rem)_minmax(0,13rem)] lg:gap-x-16 xl:gap-x-24">
            <div className="min-w-0 max-w-2xl print:max-w-none">
              <p className="hidden print:block text-xs font-mono mb-2">Source: {url}</p>
              <ViewTransition name={`post-title-${post.slug}`} share="morph" default="none">
                <h1 className="mt-10 text-2xl sm:text-3xl font-light text-(--text) mb-3 leading-snug font-serif">{post.title}</h1>
              </ViewTransition>
              <p className="text-xs text-(--muted) tracking-[0.15em] mb-6 font-mono">
                <time dateTime={post.date}>{post.date}</time> · {readingMinutes(post.content)} min read
              </p>

              {/* 主題頁（/blog/tags/…）只有中文，這裡的標籤不連過去 */}
              <div className="flex flex-wrap gap-1.5 mb-6 print:hidden">
                {post.tags.map((tag) => (
                  <TagBadge key={tag}>{topicLabelEn(tag)}</TagBadge>
                ))}
              </div>

              <p className="mb-10 text-xs text-(--muted) font-mono print:hidden">
                Translated from the Chinese original:{" "}
                <Link href={`/blog/${post.slug}`} hrefLang="zh-Hant" className="text-(--accent) underline decoration-(--border) underline-offset-4 hover:decoration-(--accent) transition-colors">
                  read it in Chinese
                </Link>
              </p>

              {headings.length >= MIN_TOC_HEADINGS && (
                <div className="print:hidden mb-10 lg:hidden">
                  <PostTocInline headings={headings} locale="en" />
                </div>
              )}

              <article className="blog-article">
                <MDXRemote source={post.content} components={postMdxComponents("en")} options={mdxOptionsEn} />
              </article>
            </div>
            <PostTocSide headings={headings} locale="en" />
          </div>

          <div className="max-w-2xl print:max-w-none">
            {post.commits && post.commits.length > 0 && (
              <p className="mt-10 text-xs text-(--muted) font-mono">
                Related commits:{" "}
                {post.commits.map((sha, i) => (
                  <span key={sha}>
                    {i > 0 && ", "}
                    <a
                      href={`${REPO_URL}/commit/${sha}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)"
                    >
                      {sha}
                    </a>
                  </span>
                ))}{" "}
                (GitHub)
              </p>
            )}

            <PostAuthor locale="en" />
            <RelatedTools slug={post.slug} locale="en" />
            <PostNav older={older} newer={newer} base="/en/blog" locale="en" />
            <RelatedPosts posts={related} base="/en/blog" locale="en" />
          </div>
        </div>
      </ViewTransition>
    </PageShell>
  );
}
