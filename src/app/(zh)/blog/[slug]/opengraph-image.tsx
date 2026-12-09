import { getAllPosts, getPostBySlug } from "@/features/blog/lib/blog";
import { ogCardImage } from "@/shared/site/og-card";
import { OWNER_NAME } from "@/shared/site/site";

// 每篇文章自己的分享圖（TODO「每篇文章專屬 OG 分享圖」，2026-11-09）。之前文章分享出去都是首頁那張
// 「PINGWEI LI — Portfolio」，看不出是哪篇。build 時每篇產生一張（generateStaticParams）。版面在 shared/site/og-card.tsx
export const alt = "PINGWEI LI · 技術部落格"; // metadata 檔的 alt 要寫死的字串（Next 靜態分析）
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const post = getPostBySlug((await params).slug);
  return ogCardImage({
    variant: "post",
    eyebrow: "記事 · Notes",
    eyebrowEn: "Blog",
    meta: post?.date,
    title: post?.title ?? "記事",
    titleEn: post?.titleEn ?? `${OWNER_NAME} · Blog`,
    tags: (post?.tags ?? []).slice(0, 3),
  });
}
