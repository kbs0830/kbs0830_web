import { describe, expect, it } from "vitest";
import { getAllPosts } from "@/features/blog/lib/blog";
import { BLOG_TOPICS } from "@/features/blog/lib/blog-topics";
import { groupByYearMonth, toListPost, topicItems, type ListPost } from "./BlogIndex";

const row = (slug: string, date: string): ListPost => ({ slug, href: `/blog/${slug}` as ListPost["href"], title: slug, date, description: "", minutes: 1, topics: [] });

describe("記事列表（2026-12-01 改版）", () => {
  it("依年 → 月分組，保留新的在前的順序", () => {
    const groups = groupByYearMonth([row("d", "2027-01-03"), row("c", "2026-12-01"), row("b", "2026-12-01"), row("a", "2026-07-15")]);
    expect(groups.map((y) => [y.year, y.count])).toEqual([["2027", 1], ["2026", 3]]);
    expect(groups[1].months.map((m) => [m.key, m.month, m.posts.map((p) => p.slug)])).toEqual([
      ["2026-12", 12, ["c", "b"]],
      ["2026-07", 7, ["a"]],
    ]);
  });

  it("主題篩選只列 blog-topics.ts 的主題、篇數多的在前、第一個是「全部」", () => {
    const items = topicItems([{ tags: ["CSS", "AI"] }, { tags: ["AI"] }, { tags: ["隱私"] }]);
    expect(items.map((i) => [i.name, i.n, i.href])).toEqual([
      ["全部", 3, "/blog"],
      ["AI", 2, "/blog/tags/ai"],
      ["CSS", 1, "/blog/tags/css"], // 一樣多照 BLOG_TOPICS 的順序（CSS 在隱私前面）
      ["隱私", 1, "/blog/tags/privacy"],
    ]);
    // 真的文章：每個連結都是 11 個主題之一
    for (const it of topicItems(getAllPosts()).slice(1)) expect(BLOG_TOPICS).toContain(it.name);
  });

  it("系列文標出第幾篇／共幾篇，閱讀時間至少 1 分鐘", () => {
    const posts = getAllPosts();
    const totals = new Map<string, number>();
    for (const p of posts) if (p.series) totals.set(p.series, (totals.get(p.series) ?? 0) + 1);
    const s = posts.find((p) => p.series)!;
    const lp = toListPost(s, totals);
    expect(lp.series).toEqual({ name: s.series, order: s.seriesOrder, total: totals.get(s.series!) });
    expect(lp.minutes).toBeGreaterThanOrEqual(1);
    expect(toListPost(s).series).toBeUndefined(); // /blog 的單篇不帶系列
  });
});
