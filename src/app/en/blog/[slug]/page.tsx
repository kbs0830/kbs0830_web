import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { ViewTransition } from "react";
import { postMdxComponents } from "@/components/content/post-mdx";
import PageShell from "@/components/layout/PageShell";
import JsonLd from "@/components/ui/JsonLd";
import TagBadge from "@/components/ui/TagBadge";
import { getHeadings, readingMinutes } from "@/lib/content/blog";
import { getAdjacentPostsEn, getAllPostsEn, getPostEnBySlug, topicLabelEn, type EnglishPost } from "@/lib/content/blog-en";
import { mdxOptions } from "@/lib/content/mdx-options";
import { withShare } from "@/lib/site/share-meta";
import { PERSON_ID, REPO_URL, SITE_URL } from "@/lib/site/site";
import "@/app/(zh)/blog/[slug]/article-measure.css";

// 英文文章頁 /en/blog/<slug>（2026-12-01，待辦 A5）。內文元件跟中文文章頁共用（components/content/post-mdx.tsx）。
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
      title: `${post.title} — PINGWEI LI`,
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

  return (
    <PageShell locale="en" backHref="/en/blog" backLabel="Notes" printable>
      <ViewTransition
        enter={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
        exit={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
        default="none"
      >
        <div className="max-w-2xl print:max-w-none">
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

          <p className="text-xs text-(--muted) tracking-[0.15em] mt-10 mb-4 font-mono">
            {post.date} · {readingMinutes(post.content)} min read
          </p>
          <p className="hidden print:block text-xs font-mono mb-2">Source: {url}</p>
          <ViewTransition name={`post-title-${post.slug}`} share="morph" default="none">
            <h1 className="text-2xl sm:text-3xl font-light text-(--text) mb-6 leading-snug font-serif">{post.title}</h1>
          </ViewTransition>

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

          {headings.length >= 4 && (
            <div className="print:hidden mb-10">
              <Toc headings={headings} />
            </div>
          )}

          <article className="blog-article">
            <MDXRemote source={post.content} components={postMdxComponents("en")} options={mdxOptions} />
          </article>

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

          <nav aria-label="Previous and next post" className="print:hidden grid sm:grid-cols-2 gap-4 mt-16 pt-8 border-t border-(--border)">
            {older ? <PostLink post={older} label="← Older" direction="nav-back" /> : <span />}
            {newer && <PostLink post={newer} label="Newer →" direction="nav-forward" className="sm:text-right" />}
          </nav>
        </div>
      </ViewTransition>
    </PageShell>
  );
}

function PostLink({ post, label, direction, className = "" }: { post: EnglishPost; label: string; direction: "nav-forward" | "nav-back"; className?: string }) {
  return (
    <Link href={`/en/blog/${post.slug}`} transitionTypes={[direction]} className={`group block ${className}`}>
      <span className="block text-xs text-(--muted) font-mono tracking-wide mb-1">{label}</span>
      {/* block text-balance：跟中文文章頁一樣，標題折兩行時平均分 */}
      <span className="block text-balance text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors leading-relaxed">{post.title}</span>
    </Link>
  );
}

// 長文目錄（4 個小標以上才出現）。原生 <details>，零 JS；預設收起來
function Toc({ headings }: { headings: { text: string; id: string }[] }) {
  return (
    <details className="border-l-2 border-(--border) pl-4 group">
      <summary className="cursor-pointer text-xs text-(--muted) font-mono tracking-wide hover:text-(--accent) transition-colors list-none [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="group-open:hidden">▸</span>
        <span aria-hidden="true" className="hidden group-open:inline">▾</span> Contents ({headings.length})
      </summary>
      <ol className="mt-3 space-y-1.5">
        {headings.map((h) => (
          <li key={h.id}>
            <a href={`#${h.id}`} className="text-[13px] text-(--muted) hover:text-(--accent) transition-colors">
              {h.text}
            </a>
          </li>
        ))}
      </ol>
    </details>
  );
}
