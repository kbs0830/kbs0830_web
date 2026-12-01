import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { mdxOptions } from "@/lib/content/mdx-options";
import Link from "next/link";
import { Fragment, ViewTransition, type ReactNode } from "react";
import {
  getAdjacentPosts,
  getAllPosts,
  getHeadings,
  getPostBySlug,
  getRelatedPosts,
  getSeriesPosts,
  headingId,
  readingMinutes,
  tagSlug,
  type BlogPost,
} from "@/lib/content/blog";
import SectionHeading from "@/components/ui/SectionHeading";
import { PERSON_ID, REPO_URL, SITE_URL } from "@/lib/site/site";
import TagBadge from "@/components/ui/TagBadge";
import JsonLd from "@/components/ui/JsonLd";
import PageShell from "@/components/layout/PageShell";
import CopyCodeButton from "@/components/ui/CopyCodeButton";
import Comments from "@/components/content/Comments";
import { RelatedTools } from "@/components/content/RelatedLinks";
import PostFeedback from "@/components/content/PostFeedback";
import Phrase from "@/components/ui/Phrase";
import PostTranslate from "@/components/content/PostTranslate";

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

  return {
    title: `${post.seoTitle ?? post.title} — PINGWEI LI`,
    description: post.description,
    alternates: {
      canonical: `/blog/${post.slug}`,
      types: { "text/markdown": `/blog/${post.slug}.md`, "application/rss+xml": "/feed.xml" },
    },
    // 沒寫的話會整個繼承 layout 的 openGraph，分享出去標題是「PINGWEI LI — Portfolio」。
    // 圖片不用寫：同資料夾的 opengraph-image.tsx 會自動掛上（twitter 卡片也沿用它）
    openGraph: {
      title: post.title,
      description: post.description,
      url: `/blog/${post.slug}`,
      type: "article",
      publishedTime: post.date,
      authors: ["PINGWEI LI"],
      tags: post.tags,
    },
    twitter: { card: "summary_large_image", title: post.title, description: post.description },
  };
}

// h2 的純文字（目錄的 id 要跟它一樣）
const textOf = (node: ReactNode): string =>
  typeof node === "string" || typeof node === "number"
    ? String(node)
    : Array.isArray(node)
      ? node.map(textOf).join("")
      : node && typeof node === "object" && "props" in node
        ? textOf((node.props as { children?: ReactNode }).children)
        : "";

// 標題裡的純文字段包 <Phrase>（只在詞之間換行）；<code>、<a> 這些元素原樣留著
const phrased = (node: ReactNode): ReactNode =>
  typeof node === "string" ? <Phrase>{node}</Phrase> : Array.isArray(node) ? node.map((n, i) => <Fragment key={i}>{phrased(n)}</Fragment>) : node;

const mdxComponents = {
  // id 給目錄跳過來；scroll-mt 留固定導覽列的高度
  // 小標的文字部分包 <Phrase>（2026-11-30，A21s／411px 全站掃描：17 個小標在詞中間換行，例「設／定」「政／黨」）；行內 code、連結照舊
  h2: ({ children, ...props }: React.ComponentPropsWithoutRef<"h2">) => (
    <h2 id={headingId(textOf(children))} className="text-xl font-light text-(--text) mt-10 mb-4 font-serif scroll-mt-24" {...props}>
      {phrased(children)}
    </h2>
  ),
  h3: ({ children, ...props }: React.ComponentPropsWithoutRef<"h3">) => (
    <h3 className="text-base font-normal text-(--text) mt-8 mb-3" {...props}>
      {phrased(children)}
    </h3>
  ),
  p: (props: React.ComponentPropsWithoutRef<"p">) => (
    <p className="text-[15px] sm:text-sm font-light text-(--text) leading-[1.9] sm:leading-relaxed mb-5 sm:mb-4" {...props} />
  ),
  ul: (props: React.ComponentPropsWithoutRef<"ul">) => (
    <ul className="space-y-2 mb-4 pl-1" {...props} />
  ),
  li: (props: React.ComponentPropsWithoutRef<"li">) => (
    <li className="flex items-start gap-3 text-[15px] sm:text-sm leading-[1.8] sm:leading-normal font-light text-(--text)">
      <span className="text-(--accent) mt-0.5 shrink-0" aria-hidden>▸</span>
      <span {...props} />
    </li>
  ),
  code: (props: React.ComponentPropsWithoutRef<"code">) => (
    <code
      className="text-[13px] px-1.5 py-0.5 rounded-sm bg-(--surface) border border-(--border) font-mono [overflow-wrap:anywhere]"
      {...props}
    />
  ),
  // 程式碼區塊：右上角有「複製」（CopyCodeButton 是唯一的 client 部分，程式碼本身照舊 server 產生）
  // tabIndex={0}（2026-11-30，A21s 上跑 axe 抓到 scrollable-region-focusable）：手機寬度下長的程式碼會左右捲，
  // 鍵盤要能對焦到才捲得動。桌機通常放得下所以之前的 a11y 測試沒抓到；e2e/a11y.spec.ts 的手機段加了這頁
  pre: (props: React.ComponentPropsWithoutRef<"pre">) => (
    <div className="relative group mb-5 -mx-6 sm:mx-0">
      <pre
        tabIndex={0}
        className="text-[12.5px] sm:text-[13px] leading-relaxed p-4 rounded-none sm:rounded-sm border-y sm:border-x bg-(--surface) border-(--border) overflow-x-auto [&_code]:bg-transparent [&_code]:border-0 [&_code]:p-0 font-mono print:whitespace-pre-wrap print:break-words print:overflow-visible print:border print:mx-0"
        {...props}
      />
      <span className="print:hidden">
        <CopyCodeButton />
      </span>
    </div>
  ),
  strong: (props: React.ComponentPropsWithoutRef<"strong">) => (
    <strong className="font-medium text-(--accent)" {...props} />
  ),
  // 站外連結開新分頁；站內（/blog/… 互相引用）照常在同一頁換過去
  a: (props: React.ComponentPropsWithoutRef<"a">) => (
    <a
      className="text-(--accent) underline decoration-(--border) underline-offset-2 hover:decoration-(--accent) transition-colors"
      {...(props.href?.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}
      {...props}
    />
  ),
  // Markdown 表格（remark-gfm，2026-11-09）：窄螢幕可以左右滑，不會把整頁撐寬。
  // tabIndex：可以左右捲的區塊要能用鍵盤對焦（axe scrollable-region-focusable，2026-11-30 手機寬度全站掃描）
  table: (props: React.ComponentPropsWithoutRef<"table">) => (
    <div tabIndex={0} className="overflow-x-auto mb-5 -mx-6 sm:mx-0 px-6 sm:px-0">
      <table className="w-full text-[13px] border-collapse" {...props} />
    </div>
  ),
  th: (props: React.ComponentPropsWithoutRef<"th">) => (
    <th className="text-left font-normal text-(--muted) border-b border-(--border) py-2 pr-4 whitespace-nowrap" {...props} />
  ),
  // 第一欄 break-keep（2026-12-01 A21s 全站掃描）：漢字之間都能斷行，表格自動排版會把第一欄（「軟體」「長提示」這類標籤）
  // 壓到一個字寬、一字一行。keep-all 讓漢字之間不能自己斷，只在空白、標點換行；只放第一欄，後面的長句照常折行
  td: (props: React.ComponentPropsWithoutRef<"td">) => (
    <td className="font-light text-(--text) border-b border-(--border) py-2 pr-4 align-top first:break-keep" {...props} />
  ),
};

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();
  const { older, newer } = getAdjacentPosts(post.slug);
  const related = getRelatedPosts(post);
  const series = post.series ? getSeriesPosts(post.series) : [];
  const seriesNext = series[series.findIndex((p) => p.slug === post.slug) + 1];
  const headings = getHeadings(post.content);

  return (
    <PageShell backHref="/blog" backLabel="返回部落格" printable>
      {/* 上一篇／下一篇的方向動畫（TODO O3 後半，2026-11-26）：按「下一篇 →」內容往左淡出、新的從右邊進來，「← 上一篇」反過來。
          只有帶 transitionTypes 的連結會觸發（PostLink），其他導覽（瀏覽器上一頁、從列表點進來）照舊。位移 24px、--ease-ma，不跳不彈 */}
      <ViewTransition
        enter={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
        exit={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
        default="none"
      >
      {/* 2026-11-30（美編）：整篇收到 max-w-2xl（約 670px）。原本內文一行約 630px，程式碼框、表格卻拉到 1,152px，
          讀到一半冒出一個兩倍寬的灰框，右半邊大多是空的；現在標題、內文、程式碼、表格對齊同一條右緣，太長的程式碼照舊左右捲 */}
      <div className="max-w-2xl print:max-w-none">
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

      <p className="text-xs text-(--muted) tracking-[0.15em] mt-10 mb-4 font-mono">
        {post.date} · 約 {readingMinutes(post.content)} 分鐘
      </p>
      {/* 列印版（TODO B11）：紙上看不到網址列，開頭印一行原文網址；文章底下的導覽、相關文章、留言不印 */}
      <p className="hidden print:block text-xs font-mono mb-2">原文：{`${SITE_URL}/blog/${post.slug}`}</p>
      <ViewTransition name={`post-title-${post.slug}`} share="morph" default="none">
        <h1 className="text-2xl sm:text-3xl font-light text-(--text) mb-4 leading-snug font-serif"><Phrase>{post.title}</Phrase></h1>
      </ViewTransition>
      <p className="text-sm font-light text-(--muted) mb-6">{post.titleEn}</p>

      <div className="flex flex-wrap gap-1.5 mb-12 print:hidden">
        {post.tags.map((tag) => (
          <Link key={tag} href={`/blog/tags/${tagSlug(tag)}`} className="hover:opacity-70 transition-opacity">
            <TagBadge>{tag}</TagBadge>
          </Link>
        ))}
      </div>

      {/* 標籤、系列清單、目錄都是導覽，列印時不印（不然每個連結後面都印一串網址） */}
      <div className="print:hidden mb-10 space-y-4 empty:hidden">
        {series.length > 1 && <SeriesBox post={post} posts={series} />}
        {headings.length >= 4 && <Toc headings={headings} />}
      </div>

      {/* 瀏覽器內建翻譯（Q15）：不支援的瀏覽器整個不顯示 */}
      <PostTranslate />

      <article className="blog-article">
        <MDXRemote source={post.content} components={mdxComponents} options={mdxOptions} />
      </article>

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

      {/* 這篇相關的工具（TODO V8，對應表在 lib/site/related.ts） */}
      <RelatedTools slug={post.slug} />

      {/* 讀完的下一步（TODO I8）：系列文直接接下一篇。2026-11-25 拿掉底下的「想收到新文章？RSS 訂閱」：使用者沒有要做訂閱功能 */}
      {seriesNext && (
        <Link
          href={`/blog/${seriesNext.slug}`}
          className="group mt-14 block border border-(--border) rounded-sm bg-(--surface) px-5 py-4 hover:border-(--accent) transition-colors print:hidden"
        >
          <span className="block text-xs text-(--accent) font-mono tracking-wide mb-1">
            系列「{post.series}」下一篇 →
          </span>
          <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors leading-relaxed">
            <Phrase>{seriesNext.title}</Phrase>
          </span>
        </Link>
      )}

      <nav aria-label="上一篇／下一篇" className={`print:hidden grid sm:grid-cols-2 gap-4 ${seriesNext ? "mt-10 sm:mt-16" : "mt-16"} pt-8 border-t border-(--border)`}>
        {older ? <PostLink post={older} label="← 上一篇" direction="nav-back" /> : <span />}
        {newer && <PostLink post={newer} label="下一篇 →" direction="nav-forward" className="sm:text-right" />}
      </nav>

      <div className="print:hidden">
        <Comments slug={post.slug} />
      </div>

      {related.length > 0 && (
        <section className="mt-12 print:hidden">
          <SectionHeading en="Related">相關文章</SectionHeading>
          <ul className="space-y-3">
            {related.map((p) => (
              <li key={p.slug}>
                <Link href={`/blog/${p.slug}`} className="group block">
                  <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors">
                    <Phrase>{p.title}</Phrase>
                  </span>
                  <span className="block text-xs text-(--muted) font-mono mt-0.5">{p.tags.join(" · ")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>
      </ViewTransition>
    </PageShell>
  );
}

function PostLink({ post, label, direction, className = "" }: { post: BlogPost; label: string; direction: "nav-forward" | "nav-back"; className?: string }) {
  return (
    <Link href={`/blog/${post.slug}`} transitionTypes={[direction]} className={`group block ${className}`}>
      <span className="block text-xs text-(--muted) font-mono tracking-wide mb-1">{label}</span>
      {/* block text-balance：標題折兩行時平均分，不會剩「20／處」一個字掛在第二行（2026-12-01 手機寬度掃描） */}
      <span className="block text-balance text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors leading-relaxed">
        <Phrase>{post.title}</Phrase>
      </span>
    </Link>
  );
}

// 系列文導覽：放在內文前面，看得出這篇是第幾篇。
// 2026-11-29 美編：原本整個清單攤開，系列長到 13 篇後手機要滑一個半畫面才看到正文；
// 改成跟目錄一樣的一行 <details>（零 JS），平常只顯示「第幾篇」，點開才列全部
function SeriesBox({ post, posts }: { post: BlogPost; posts: BlogPost[] }) {
  const n = posts.findIndex((p) => p.slug === post.slug) + 1;
  return (
    <details className="border-l-2 border-(--border) pl-4 group">
      <summary className="cursor-pointer text-xs text-(--muted) font-mono tracking-wide hover:text-(--accent) transition-colors list-none [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="group-open:hidden">▸</span>
        <span aria-hidden="true" className="hidden group-open:inline">▾</span> 系列 · <span className="text-(--accent)">{post.series}</span>（第 {n}／{posts.length} 篇）
      </summary>
      <ol className="mt-3 space-y-1.5">
        {posts.map((p, i) => (
          <li key={p.slug} className="flex gap-3 text-[13px] leading-relaxed">
            <span className="text-(--muted) font-mono shrink-0">{i + 1}.</span>
            {p.slug === post.slug ? (
              <span className="text-(--text)" aria-current="page">{p.title}</span>
            ) : (
              <Link href={`/blog/${p.slug}`} className="text-(--muted) hover:text-(--accent) transition-colors">
                {p.title}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </details>
  );
}

// 長文目錄（4 個小標以上才出現）。原生 <details>，零 JS；預設收起來，不擋開頭
function Toc({ headings }: { headings: { text: string; id: string }[] }) {
  return (
    <details className="border-l-2 border-(--border) pl-4 group">
      <summary className="cursor-pointer text-xs text-(--muted) font-mono tracking-wide hover:text-(--accent) transition-colors list-none">
        <span className="group-open:hidden">▸</span>
        <span className="hidden group-open:inline">▾</span> 目錄 · Contents（{headings.length}）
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
