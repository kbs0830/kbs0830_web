import { getAllPosts } from "@/features/blog/lib/blog";
import { getAllPostsEn, topicLabelEn } from "@/features/blog/lib/blog-en";
import { POSTS_LITE_SUMMARY, type PostLite, type PostsLite } from "@/shared/site/posts-lite";

// 文章搜尋的即時層（2026-12-10 搜尋提速）：每篇的標題、標籤、摘要前 80 字，build 時產生（靜態，沒有讀請求）。
// /blog 搜尋框第一次 focus、Ctrl+K 第一次打開才下載（shared/client/use-posts-lite.ts），打字當下就在瀏覽器先比對；
// 全文還是問 /api/search/text。為什麼不放回 /jump-index.json：/blog 搜尋框只要文章，不該連作品、英文工具清單一起下載。
// 大小（br）：中文 115 篇＋英文 68 篇約 22 KB；以前的全文索引 277 KB。

const cut = (s: string | undefined) => Array.from(s ?? "").slice(0, POSTS_LITE_SUMMARY).join("");

export function GET() {
  const body: PostsLite = {
    zh: getAllPosts().map(
      (p): PostLite => ({ h: `/blog/${p.slug}`, t: p.title, d: p.date.slice(0, 10), k: [p.tags.join(" "), p.series ?? "", cut(p.description)].join(" ").trim() }),
    ),
    en: getAllPostsEn().map(
      (p): PostLite => ({ h: `/en/blog/${p.slug}`, t: p.title, d: p.date.slice(0, 10), k: [p.tags.map(topicLabelEn).join(" "), cut(p.description)].join(" ").trim() }),
    ),
  };
  return Response.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}
