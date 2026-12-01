import { getAllPostsEn, getPostEnBySlug, topicLabelEn } from "@/lib/content/blog-en";
import { ogCardImage } from "@/lib/site/og-card";
import { OWNER_NAME } from "@/lib/site/site";

// 英文文章的分享圖（2026-12-01，待辦 A5）：版面跟中文文章一樣（lib/site/og-card.tsx 的 post 版），字全部英文
export const alt = "PINGWEI LI · Notes"; // metadata 檔的 alt 要寫死的字串（Next 靜態分析）
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return getAllPostsEn().map((p) => ({ slug: p.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const post = getPostEnBySlug((await params).slug);
  return ogCardImage({
    variant: "post",
    eyebrow: "Notes",
    eyebrowEn: "Notes",
    meta: post?.date,
    title: post?.title ?? "Notes",
    titleEn: `${OWNER_NAME} · Blog`,
    tags: (post?.tags ?? []).slice(0, 3).map(topicLabelEn),
  });
}
