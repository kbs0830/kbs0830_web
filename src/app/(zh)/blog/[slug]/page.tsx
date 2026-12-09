import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { mdxOptions } from "@/features/blog/lib/mdx-options";
import Link from "next/link";
import { ViewTransition } from "react";
import {
  getAdjacentPosts,
  getAllPosts,
  getHeadings,
  getPostBySlug,
  getRelatedPosts,
  getSeriesPosts,
  readingMinutes,
  tagSlug,
  type BlogPost,
} from "@/features/blog/lib/blog";
import { PERSON_ID, REPO_URL, SITE_URL } from "@/shared/site/site";
import TagBadge from "@/shared/ui/TagBadge";
import JsonLd from "@/shared/ui/JsonLd";
import PageShell from "@/shared/layout/PageShell";
import { postMdxComponents } from "@/features/blog/components/post-mdx";
import { languageAlternates, ogLocale } from "@/shared/i18n/seo";
import Comments from "@/features/blog/components/Comments";
import { RelatedTools } from "@/features/blog/components/RelatedLinks";
import PostFeedback from "@/features/blog/components/PostFeedback";
import Phrase from "@/shared/ui/Phrase";
import PostTranslate from "@/features/blog/components/PostTranslate";
import { MIN_TOC_HEADINGS, PostTocInline, PostTocSide } from "@/features/blog/components/PostToc";
import { END_LABEL, PostAuthor, PostNav, RelatedPosts } from "@/features/blog/components/PostEnd";

type BlogPostPageProps = { params: Promise<{ slug: string }> };

// 整頁一定要是靜態（Next 16.4，TODO C13）：清單外的網址會等整頁產生完才回應，notFound() 才會是真的 404（不加的話先串流外殼、狀態碼變 200）；
// 以後有人在這頁加了即時資料，build 會直接失敗
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) return {};
  const languages = languageAlternates(`/blog/${post.slug}`);

  return {
    title: `${post.seoTitle ?? post.title} — PINGWEI LI`,
    description: post.description,
    alternates: {
      canonical: `/blog/${post.slug}`,
      types: { "text/markdown": `/blog/${post.slug}.md`, "application/rss+xml": "/feed.xml" },
      // 有英文版的文章（shared/i18n/config.ts 的 EN_POSTS）跟 /en/blog/<slug> 互指；hreflang 一定要雙向，只有英文那邊寫 Google 會整組忽略
      ...(languages && { languages }),
    },
    // 沒寫的話會整個繼承 layout 的 openGraph，分享出去標題是「PINGWEI LI — Portfolio」。
    // 圖片不用寫：同資料夾的 opengraph-image.tsx 會自動掛上（twitter 卡片也沿用它）
    openGraph: {
      title: post.title,
      description: post.description,
      url: `/blog/${post.slug}`,
      ...ogLocale(`/blog/${post.slug}`),
      type: "article",
      publishedTime: post.date,
      authors: ["PINGWEI LI"],
      tags: post.tags,
    },
    twitter: { card: "summary_large_image", title: post.title, description: post.description },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();
  const { older, newer } = getAdjacentPosts(post.slug);
  // 相關文章不重複列上一篇／下一篇（2026-12-01 改版：turbopack 那篇的「下一篇」跟相關文章第一篇是同一篇，同一個連結在文末出現兩次）
  const related = getRelatedPosts(post, 5)
    .filter((p) => p.slug !== older?.slug && p.slug !== newer?.slug)
    .slice(0, 2);
  const series = post.series ? getSeriesPosts(post.series) : [];
  const seriesNext = series[series.findIndex((p) => p.slug === post.slug) + 1];
  const headings = getHeadings(post.content);

  return (
    <PageShell backHref="/blog" backLabel="返回部落格" printable>
      {/* 上一篇／下一篇的方向動畫（TODO O3 後半，2026-11-26）：按「下一篇 →」內容往左淡出、新的從右邊進來，「← 上一篇」反過來。
          只有帶 transitionTypes 的連結會觸發（PostNav），其他導覽（瀏覽器上一頁、從列表點進來）照舊。位移 24px、--ease-ma，不跳不彈 */}
      <ViewTransition
        enter={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
        exit={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
        default="none"
      >
      {/* ViewTransition 底下只能有一個 DOM 元素（換頁動畫套在它上面），文章欄、目錄、文末都包在這一層 */}
      <div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: post.title,
          description: post.description,
          datePublished: post.date,
          dateModified: post.date,
          url: `${SITE_URL}/blog/${post.slug}`,
          author: { "@type": "Person", "@id": PERSON_ID, name: "PINGWEI LI", url: SITE_URL },
        }}
      />
      {/* 麵包屑：作品頁原本就有，文章頁補上（TODO B5）。搜尋結果的網址列會顯示「kbs0830.com › 部落格 › 標題」 */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "首頁", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "部落格", item: `${SITE_URL}/blog` },
            { "@type": "ListItem", position: 3, name: post.title, item: `${SITE_URL}/blog/${post.slug}` },
          ],
        }}
      />

      {/* 2026-11-30（美編）：整篇收到 max-w-2xl（約 670px）。原本內文一行約 630px，程式碼框、表格卻拉到 1,152px，
          讀到一半冒出一個兩倍寬的灰框，右半邊大多是空的；現在標題、內文、程式碼、表格對齊同一條右緣，太長的程式碼照舊左右捲。
          2026-12-01 改版：桌機（lg 以上）右邊空出來的地方放目錄側欄（PostTocSide），內文欄寬不變、左緣不動 */}
      <div className="lg:grid lg:grid-cols-[minmax(0,42rem)_minmax(0,13rem)] lg:gap-x-16 xl:gap-x-24">
      <div className="min-w-0 max-w-2xl print:max-w-none">
      {/* 列印版（TODO B11）：紙上看不到網址列，開頭印一行原文網址；文章底下的導覽、相關文章、留言不印 */}
      <p className="hidden print:block text-xs font-mono mb-2">原文：{`${SITE_URL}/blog/${post.slug}`}</p>
      <ViewTransition name={`post-title-${post.slug}`} share="morph" default="none">
        <h1 className="mt-10 text-2xl sm:text-3xl font-light text-(--text) mb-4 leading-snug font-serif"><Phrase>{post.title}</Phrase></h1>
      </ViewTransition>
      <p className="text-sm font-light text-(--muted) mb-3">{post.titleEn}</p>
      {/* 日期與閱讀時間跟文章列表同一個來源（post.date／readingMinutes）；文章沒有「更新日期」欄位，只有發布日 */}
      <p className="text-xs text-(--muted) tracking-[0.15em] mb-6 font-mono">
        <time dateTime={post.date}>{post.date}</time> · 約 {readingMinutes(post.content)} 分鐘
      </p>

      {/* 分類標籤＋翻譯按鈕同一行（手機放不下就換行）；翻譯按鈕只有支援的瀏覽器才出現 */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 mb-10 print:hidden">
        <div className="flex flex-wrap gap-1.5">
          {post.tags.map((tag) => (
            <Link key={tag} href={`/blog/tags/${tagSlug(tag)}`} className="hover:opacity-70 transition-opacity">
              <TagBadge>{tag}</TagBadge>
            </Link>
          ))}
        </div>
        {/* 瀏覽器內建翻譯（Q15）：不支援的瀏覽器整個不顯示 */}
        <PostTranslate />
      </div>

      {/* 標籤、系列清單、目錄都是導覽，列印時不印（不然每個連結後面都印一串網址）。
          目錄在這裡的是手機／平板版（lg 以上隱藏，改用右邊側欄）；桌機又沒有系列框時整塊不佔位 */}
      {(series.length > 1 || headings.length >= MIN_TOC_HEADINGS) && (
        <div className={`print:hidden mb-10 space-y-4 ${series.length > 1 ? "" : "lg:hidden"}`}>
          {series.length > 1 && <SeriesBox post={post} posts={series} />}
          <PostTocInline headings={headings} locale="zh-Hant" />
        </div>
      )}

      <article className="blog-article">
        <MDXRemote source={post.content} components={postMdxComponents()} options={mdxOptions} />
      </article>
      </div>
      <PostTocSide headings={headings} locale="zh-Hant" />
      </div>

      {/* 文章最後（2026-12-01 改版）：對應的修改 → 有幫到你嗎 → 作者 → 相關工具 → 系列下一篇 → 上一篇／下一篇 → 相關文章 → 留言。
          每塊之間一律 mt-12、小標同一款（PostEnd.tsx 的 END_LABEL） */}
      <div className="max-w-2xl print:max-w-none">
      {/* 這篇講的修正對應的 commit（frontmatter commits，TODO A6）：想看實際改了什麼的人可以直接看 diff */}
      {post.commits && post.commits.length > 0 && (
        <p className="mt-10 text-xs text-(--muted) font-mono">
          對應的修改：
          {post.commits.map((sha, i) => (
            <span key={sha}>
              {i > 0 && "、"}
              <a
                href={`${REPO_URL}/commit/${sha}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)"
              >
                {sha}
              </a>
            </span>
          ))}
          （GitHub）
        </p>
      )}

      {/* 「這篇有幫到你嗎？」（TODO B20）：只記次數，後台報表看哪種文章值得多寫 */}
      <PostFeedback slug={post.slug} />

      <PostAuthor locale="zh-Hant" />

      {/* 這篇相關的工具（TODO V8，對應表在 features/blog/lib/related.ts） */}
      <RelatedTools slug={post.slug} />

      {/* 讀完的下一步（TODO I8）：系列文直接接下一篇。2026-11-25 拿掉底下的「想收到新文章？RSS 訂閱」：使用者沒有要做訂閱功能 */}
      {seriesNext && (
        <Link
          href={`/blog/${seriesNext.slug}`}
          data-track="post-series-next"
          className="group mt-12 block border border-(--border) rounded-sm bg-(--surface) px-5 py-4 hover:border-(--accent) transition-colors print:hidden"
        >
          <span className={`block ${END_LABEL} mb-2`}>系列「{post.series}」下一篇 →</span>
          <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors leading-relaxed">
            <Phrase>{seriesNext.title}</Phrase>
          </span>
        </Link>
      )}

      <PostNav older={older} newer={newer} base="/blog" locale="zh-Hant" />

      <RelatedPosts posts={related.map((p) => ({ slug: p.slug, title: p.title, meta: p.tags.join(" · ") }))} base="/blog" locale="zh-Hant" />

      <div className="print:hidden">
        <Comments slug={post.slug} />
      </div>
      </div>
      </div>
      </ViewTransition>
    </PageShell>
  );
}

// 系列文導覽：放在內文前面，看得出這篇是第幾篇。
// 2026-11-29 美編：原本整個清單攤開，系列長到 13 篇後手機要滑一個半畫面才看到正文；
// 改成跟目錄一樣的一行 <details>（零 JS），平常只顯示「第幾篇」，點開才列全部
function SeriesBox({ post, posts }: { post: BlogPost; posts: BlogPost[] }) {
  const n = posts.findIndex((p) => p.slug === post.slug) + 1;
  return (
    <details className="border-l-2 border-(--border) pl-4 group">
      <summary className="block min-h-11 py-3 cursor-pointer text-xs text-(--muted) font-mono tracking-wide hover:text-(--accent) transition-colors list-none [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="group-open:hidden">▸</span>
        <span aria-hidden="true" className="hidden group-open:inline">▾</span> 系列 · <span className="text-(--accent)">{post.series}</span>（第 {n}／{posts.length} 篇）
      </summary>
      <ol className="mb-2">
        {posts.map((p, i) => (
          <li key={p.slug} className="flex gap-3 text-[13px] leading-relaxed">
            <span className="text-(--muted) font-mono shrink-0 py-3">{i + 1}.</span>
            {p.slug === post.slug ? (
              <span className="py-3 text-(--text)" aria-current="page">{p.title}</span>
            ) : (
              <Link href={`/blog/${p.slug}`} className="block py-3 text-(--muted) hover:text-(--accent) transition-colors">
                {p.title}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </details>
  );
}
