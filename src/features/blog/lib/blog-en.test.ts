import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getAllPosts } from "./blog";
import { getAdjacentPostsEn, getAllPostsEn, getPostEnBySlug, topicLabelEn } from "./blog-en";
import { BLOG_TOPICS } from "./blog-topics";
import { EN_POSTS, englishPath, hasEnglish } from "@/shared/i18n/config";
import { languageAlternates } from "@/shared/i18n/seo";
import { markdownPaths, renderMarkdown } from "@/features/seo/lib/markdown";

// 英文版文章（2026-12-01，待辦 A5）：content/blog-en/<slug>.mdx 跟 shared/i18n/config.ts 的 EN_POSTS 要一致——
// 清單漏了：頁面在、但中文那篇沒有 hreflang 指過來（Google 整組忽略）；清單多了：hreflang、sitemap 指到 404。
const posts = getAllPostsEn();
const zh = new Map(getAllPosts().map((p) => [p.slug, p]));

describe("content/blog-en ⇄ EN_POSTS", () => {
  it("資料夾裡的檔案跟清單一模一樣（清單照字母排，方便看 diff）", () => {
    expect(posts.map((p) => p.slug).toSorted()).toEqual([...EN_POSTS]);
    expect([...EN_POSTS]).toEqual(EN_POSTS.toSorted());
  });

  it("每篇都有同名的中文原文，日期、主題跟原文一樣", () => {
    for (const p of posts) {
      const original = zh.get(p.slug);
      expect(original, `${p.slug} 沒有中文原文`).toBeDefined();
      expect(p.date, p.slug).toBe(original!.date);
      expect(p.tags, p.slug).toEqual(original!.tags);
      for (const t of p.tags) expect(BLOG_TOPICS as readonly string[], `${p.slug} 的 tag ${t}`).toContain(t);
    }
  });

  it("標題、描述、內文沒有漢字（英文頁看得到的地方不能有，e2e/i18n.spec.ts 也會擋）；frontmatter 欄位齊全", () => {
    for (const p of posts) {
      expect(p.title.length, p.slug).toBeGreaterThan(10);
      expect(p.description.length, p.slug).toBeGreaterThan(50);
      // 真的需要寫中文字時包 <span lang="zh-Hant">…</span>（那種不算）
      const visible = p.content.replace(/<span lang="zh-Hant">[\s\S]*?<\/span>/g, "");
      const han = /\p{Script=Han}[^\n]{0,20}/u.exec(`${p.title}\n${p.description}\n${visible}`)?.[0];
      expect(han, `${p.slug} 有漢字`).toBeUndefined();
    }
  });

  it("站內連結：連到有英文版的文章要用 /en/blog/…，不要把讀者丟回中文頁", () => {
    for (const p of posts) {
      for (const [, slug] of p.content.matchAll(/\]\(\/blog\/([a-z0-9-]+)\)/g)) {
        expect(EN_POSTS, `${p.slug} 連到 /blog/${slug}，那篇有英文版`).not.toContain(slug);
      }
      for (const [, slug] of p.content.matchAll(/\]\(\/en\/blog\/([a-z0-9-]+)\)/g)) {
        expect(EN_POSTS, `${p.slug} 連到 /en/blog/${slug}，那篇沒有英文版`).toContain(slug);
      }
    }
  });

  it("新的在前；上一篇／下一篇只在英文文章之間", () => {
    const dates = posts.map((p) => p.date);
    expect(dates).toEqual(dates.toSorted().reverse());
    const first = posts[0];
    expect(getAdjacentPostsEn(first.slug).newer).toBeUndefined();
    expect(getAdjacentPostsEn(first.slug).older?.slug).toBe(posts[1]?.slug);
    expect(getAdjacentPostsEn("no-such-post")).toEqual({});
    expect(getPostEnBySlug("no-such-post")).toBeUndefined();
  });
});

describe("網址、hreflang、Markdown 版", () => {
  it("有英文版的文章兩邊互指；沒翻的文章沒有 hreflang；列表頁有英文版", () => {
    const slug = EN_POSTS[0];
    const expected = { "zh-Hant": `/blog/${slug}`, en: `/en/blog/${slug}`, "x-default": `/en/blog/${slug}` };
    expect(languageAlternates(`/blog/${slug}`)).toEqual(expected);
    expect(languageAlternates(`/en/blog/${slug}`)).toEqual(expected);
    expect(englishPath("/blog")).toBe("/en/blog");

    const untranslated = [...zh.keys()].find((s) => !EN_POSTS.includes(s))!;
    expect(hasEnglish(`/blog/${untranslated}`)).toBe(false);
    expect(languageAlternates(`/blog/${untranslated}`)).toBeUndefined();
    // 主題頁、搜尋索引不是文章
    expect(hasEnglish("/blog/tags/css")).toBe(false);
  });

  it("Markdown 版：/en/blog、每篇英文文章都有，內容是英文、附中文原文網址", () => {
    const paths = markdownPaths();
    expect(paths).toContain("en/blog");
    for (const p of posts) {
      expect(paths).toContain(`en/blog/${p.slug}`);
      const md = renderMarkdown(`en/blog/${p.slug}`)!;
      expect(md.startsWith(`# ${p.title}`)).toBe(true);
      expect(md).toContain(`Chinese original: https://kbs0830.com/blog/${p.slug}`);
      expect(md).toContain(`Original page: https://kbs0830.com/en/blog/${p.slug}`);
    }
    expect(renderMarkdown("en/blog")).toContain(`(https://kbs0830.com/en/blog/${posts[0].slug}.md)`);
    expect(renderMarkdown("en/blog/no-such-post")).toBeNull();
  });

  it("主題的英文顯示名：只有「隱私」要換", () => {
    expect(topicLabelEn("隱私")).toBe("Privacy");
    expect(topicLabelEn("Next.js")).toBe("Next.js");
  });

  it("content/blog-en 只放 .mdx（草稿在 content/drafts，不進這裡）", () => {
    const dir = path.join(process.cwd(), "content", "blog-en");
    expect(fs.readdirSync(dir).filter((f) => !f.endsWith(".mdx"))).toEqual([]);
  });
});
