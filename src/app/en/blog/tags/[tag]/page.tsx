import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { withShare } from "@/shared/site/share-meta";
import { readingMinutes, tagSlug } from "@/features/blog/lib/blog";
import { getAllPostsEn } from "@/features/blog/lib/blog-en";
import { BLOG_TOPICS } from "@/features/blog/lib/blog-topics";
import PageShell from "@/shared/layout/PageShell";
import { BlogLayout, PostArchive, groupByYearMonth } from "@/features/blog/components/BlogIndex";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版依主題列文章 /en/blog/tags/<slug>（2026-12-02）：跟中文 /blog/tags/<slug> 一樣是 /en/blog 的「篩選結果」，
// 只列有英文版的文章（content/blog-en），只列至少有一篇英文稿的主題。網址片段用中文那邊同一個 tagSlug()（隱私 → privacy）。
// noindex（跟中文 tag 頁一樣：內容是 /en/blog 的子集），所以不進 sitemap、也沒有 hreflang（hreflang 只給會被索引的頁面）。
type TagPageProps = { params: Promise<{ tag: string }> };

// 整頁一定要是靜態（Next 16.4，TODO C13）：清單外的網址會等整頁產生完才回應，notFound() 才會是真的 404
export const ensureStatic = "navigation";

const topicName = (t: string) => (t === "隱私" ? "Privacy" : t);

/** 有英文稿的主題（BLOG_TOPICS 的順序，篇數多的在前） */
function englishTopics() {
  const posts = getAllPostsEn();
  const counts = new Map<string, number>();
  for (const t of posts.flatMap((p) => p.tags)) counts.set(t, (counts.get(t) ?? 0) + 1);
  return BLOG_TOPICS.filter((t) => counts.has(t))
    .map((t, i) => ({ tag: t, slug: tagSlug(t), n: counts.get(t)!, i }))
    .toSorted((a, b) => b.n - a.n || a.i - b.i);
}

export function generateStaticParams() {
  return englishTopics().map((t) => ({ tag: t.slug }));
}

export async function generateMetadata({ params }: TagPageProps): Promise<Metadata> {
  const { tag } = await params;
  const found = englishTopics().find((t) => t.slug === tag);
  if (!found) return {};
  return withShare({
    title: `${topicName(found.tag)} · Notes — ${OWNER_NAME}`,
    description: `${found.n} ${found.n === 1 ? "post" : "posts"} tagged "${topicName(found.tag)}": pitfalls and how they were fixed.`,
    alternates: { canonical: `/en/blog/tags/${tag}` },
    robots: { index: false, follow: true },
  });
}

export default async function EnglishTagPage({ params }: TagPageProps) {
  const { tag } = await params;
  const topics = englishTopics();
  const found = topics.find((t) => t.slug === tag);
  if (!found) notFound();

  const all = getAllPostsEn();
  const posts = all.filter((p) => p.tags.includes(found.tag));
  const groups = groupByYearMonth(
    posts.map((p) => ({ slug: p.slug, href: `/en/blog/${p.slug}` as Route, title: p.title, date: p.date, description: p.description, minutes: readingMinutes(p.content), topics: p.tags })),
  );
  const chip = "group inline-flex items-baseline gap-1.5 py-1 text-[13px] font-mono transition-colors";

  return (
    <PageShell locale="en" backHref="/en/blog" backLabel="Back to the blog" eyebrow="Blog · Topic" title={topicName(found.tag)} intro={`${posts.length} ${posts.length === 1 ? "post" : "posts"}`}>
      <BlogLayout
        aside={
          <nav aria-labelledby="blog-topics">
            <h2 id="blog-topics" className="text-xs font-mono tracking-[0.2em] uppercase text-(--muted) max-lg:sr-only lg:mb-3">
              Topics
            </h2>
            <ul className="blog-topics flex gap-x-3.5 lg:flex-col lg:gap-x-0">
              <li className="shrink-0">
                <Link href="/en/blog" className={`${chip} text-(--muted) hover:text-(--accent)`}>
                  All
                  <span className="text-[11px]">{all.length}</span>
                </Link>
              </li>
              {topics.map((it) => {
                const on = it.slug === tag;
                return (
                  <li key={it.slug} className="shrink-0">
                    <Link
                      href={`/en/blog/tags/${it.slug}` as Route}
                      aria-current={on ? "page" : undefined}
                      className={`${chip} ${on ? "text-(--accent) underline decoration-1 underline-offset-[6px]" : "text-(--muted) hover:text-(--accent)"}`}
                    >
                      {topicName(it.tag)}
                      <span className="text-[11px]">{it.n}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        }
      >
        <PostArchive groups={groups} locale="en" yearLevel={2} jump />
      </BlogLayout>
    </PageShell>
  );
}
