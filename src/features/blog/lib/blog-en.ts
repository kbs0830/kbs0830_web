import "server-only";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

// 英文版文章（2026-12-01，待辦 A5）：content/blog-en/<slug>.mdx，檔名跟中文那篇一樣（hreflang 靠 slug 配對）。
// 只挑幾篇翻（使用者：「挑 5～10 篇出完整英文版」），不是全部；哪幾篇有英文版另外列在 shared/i18n/config.ts 的 EN_POSTS
// （那支 client 也會 import、不能讀檔，blog-en.test.ts 會擋兩邊不一致）。
// frontmatter 只有 title／seoTitle／date／description／tags／commits（seoTitle：只換 <title>，頁面標題照 title，跟中文文章一樣；2026-12-09 照 Search Console 字詞加）：date、tags 跟中文那篇一樣；系列不搬（同系列不一定每篇都翻）。
export interface EnglishPost {
  slug: string;
  title: string;
  /** 只用在 <title>（搜尋結果），頁面 h1、OG 照 title */
  seoTitle?: string;
  date: string;
  description: string;
  tags: string[];
  commits?: string[];
  content: string;
}

const blogEnDir = path.join(process.cwd(), "content", "blog-en");

export function getAllPostsEn(): EnglishPost[] {
  if (!fs.existsSync(blogEnDir)) return [];
  return fs
    .readdirSync(blogEnDir)
    .filter((f) => f.endsWith(".mdx"))
    .map((file) => {
      const { data, content } = matter(fs.readFileSync(path.join(blogEnDir, file), "utf8"));
      return {
        slug: file.replace(/\.mdx$/, ""),
        title: String(data.title),
        ...(data.seoTitle ? { seoTitle: String(data.seoTitle) } : {}),
        date: String(data.date),
        description: String(data.description),
        tags: Array.isArray(data.tags) ? (data.tags as unknown[]).map(String) : [],
        ...(Array.isArray(data.commits) ? { commits: (data.commits as unknown[]).map(String) } : {}),
        content,
      };
    })
    // 新的在前；同一天的照 slug 排，順序固定（上一篇／下一篇才不會每次 build 不一樣）
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

export function getPostEnBySlug(slug: string): EnglishPost | undefined {
  return getAllPostsEn().find((p) => p.slug === slug);
}

/** 上一篇（比較舊）／下一篇（比較新），只在英文文章之間 */
export function getAdjacentPostsEn(slug: string): { older?: EnglishPost; newer?: EnglishPost } {
  const posts = getAllPostsEn();
  const i = posts.findIndex((p) => p.slug === slug);
  if (i < 0) return {};
  return { newer: posts[i - 1], older: posts[i + 1] };
}

// 主題的英文顯示名（tag 本身是篩選 key，不改）：11 個主題只有「隱私」是中文
const TOPIC_EN: Record<string, string> = { 隱私: "Privacy" };
export const topicLabelEn = (tag: string) => TOPIC_EN[tag] ?? tag;
