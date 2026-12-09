import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { withShare } from "@/shared/site/share-meta";
import { getAllPosts, getAllTags, getPostsByTagSlug } from "@/features/blog/lib/blog";
import PageShell from "@/shared/layout/PageShell";
import { ArchiveNav, BlogLayout, PostArchive, TopicNav, groupByYearMonth, toListPost } from "@/features/blog/components/BlogIndex";

// 依 tag 列文章（TODO「Tag 頁」，2026-11-09）。網址用 tagSlug()：`Next.js` → /blog/tags/next-js
type TagPageProps = { params: Promise<{ tag: string }> };


// 整頁一定要是靜態（Next 16.4，TODO C13）：清單外的網址會等整頁產生完才回應，notFound() 才會是真的 404（不加的話先串流外殼、狀態碼變 200）；
// 以後有人在這頁加了即時資料，build 會直接失敗
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return getAllTags().map((t) => ({ tag: t.slug }));
}

export async function generateMetadata({ params }: TagPageProps): Promise<Metadata> {
  const { tag } = await params;
  const found = getPostsByTagSlug(tag);
  if (!found) return {};
  return withShare({
    title: `${found.tag} · 記事 — PINGWEI LI`,
    description: `標記「${found.tag}」的 ${found.posts.length} 篇文章：踩過的坑跟解法。`,
    alternates: { canonical: `/blog/tags/${tag}`, types: { "text/markdown": `/blog/tags/${tag}.md` } },
    // 不建立索引、但連結照跟（2026-11-12 看 Search Console）：tag 頁只是文章清單的子集，內容跟 /blog 重複，
    // 「已檢索 - 尚未建立索引」27 頁裡有一大塊是這種。讓 Google 把力氣花在文章本身；sitemap 也不列
    robots: { index: false, follow: true },
  });
}

export default async function TagPage({ params }: TagPageProps) {
  const { tag } = await params;
  const found = getPostsByTagSlug(tag);
  if (!found) notFound();

  // 2026-12-01 改版：主題頁就是 /blog 的「篩選結果」，用同一套版面——左欄（手機在上面）同一排主題、目前這個標成選取，
  // 文章依年月分段、跟列表同樣的一列（含系列文，標出第幾篇）。以前是另一種大卡片（標題＋整段描述＋標籤），手機 17 篇要滑 6 個畫面
  const all = getAllPosts();
  const seriesTotal = new Map<string, number>();
  for (const p of all) if (p.series) seriesTotal.set(p.series, (seriesTotal.get(p.series) ?? 0) + 1);
  const groups = groupByYearMonth(found.posts.map((p) => toListPost(p, seriesTotal)));

  return (
    <PageShell backHref="/blog" backLabel="返回部落格" eyebrow="Blog · Topic" title={found.tag} intro={`${found.posts.length} 篇文章`}>
      <BlogLayout
        aside={
          <>
            <TopicNav posts={all} active={tag} />
            <div className="hidden lg:block">
              <ArchiveNav groups={groups} />
            </div>
          </>
        }
      >
        <PostArchive groups={groups} yearLevel={2} jump />
      </BlogLayout>
    </PageShell>
  );
}
