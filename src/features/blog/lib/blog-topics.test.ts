import { describe, expect, it } from "vitest";
import { getAllPosts, tagSlug } from "@/features/blog/lib/blog";
import { BLOG_TOPICS, LEGACY_TAG_REDIRECTS } from "@/features/blog/lib/blog-topics";

describe("部落格主題", () => {
  it("每篇文章的 tags 都在 BLOG_TOPICS 裡、1～3 個（新文章亂加 tag 會在這裡失敗）", () => {
    const allowed = new Set<string>(BLOG_TOPICS);
    for (const p of getAllPosts()) {
      const bad = p.tags.filter((t) => !allowed.has(t));
      expect(bad, `${p.slug} 用了不在 features/blog/lib/blog-topics.ts 的 tag：${bad.join("、")}`).toEqual([]);
      expect(p.tags.length, `${p.slug} 的 tags 數`).toBeGreaterThanOrEqual(1);
      expect(p.tags.length, `${p.slug} 的 tags 數`).toBeLessThanOrEqual(3);
    }
  });

  it("主題數維持在 8～12 個", () => {
    expect(BLOG_TOPICS.length).toBeGreaterThanOrEqual(8);
    expect(BLOG_TOPICS.length).toBeLessThanOrEqual(12);
  });

  it("舊 tag 的轉址都指到現有主題，而且不會蓋掉現有主題的網址", () => {
    const topicSlugs = new Set(BLOG_TOPICS.map(tagSlug));
    for (const [from, to] of Object.entries(LEGACY_TAG_REDIRECTS)) {
      expect(topicSlugs.has(to), `${from} → ${to}`).toBe(true);
      expect(topicSlugs.has(from), `${from} 本身就是主題，不能轉走`).toBe(false);
    }
  });
});
