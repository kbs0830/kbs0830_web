import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "drafts-"));
  process.env.BLOG_DRAFTS_DIR = dir;
  process.env.ADMIN_DB_FILE = ":memory:";
});
afterEach(() => {
  delete process.env.BLOG_DRAFTS_DIR;
  delete process.env.ADMIN_DB_FILE;
  fs.rmSync(dir, { recursive: true, force: true });
});

const write = (slug: string, title: string) => fs.writeFileSync(path.join(dir, `${slug}.mdx`), `---\ntitle: "${title}"\ntitleEn: "T"\ndescription: "d"\ntags: ["a", "b"]\n---\n\n內文\n`);

describe("部落格草稿審批", () => {
  it("列出草稿（預設待審）、去掉 frontmatter、略過非 mdx 與怪檔名", async () => {
    const { listDrafts } = await import("./blog-drafts");
    write("first-draft", "第一篇");
    fs.writeFileSync(path.join(dir, "notes.txt"), "x");
    fs.writeFileSync(path.join(dir, "Bad Name.mdx"), "x");
    const got = listDrafts();
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ slug: "first-draft", title: "第一篇", tags: ["a", "b"], body: "內文", status: "pending", note: "" });
  });

  it("核准／退回會存下來，之後可以改；不存在的草稿或亂 slug 不接受", async () => {
    const { listDrafts, reviewDraft } = await import("./blog-drafts");
    write("a-post", "A");
    expect(reviewDraft("a-post", "approved", "發布")).toMatchObject({ status: "approved" });
    expect(listDrafts()[0]).toMatchObject({ status: "approved", note: "發布" });
    reviewDraft("a-post", "rejected", "太長");
    expect(listDrafts()[0]).toMatchObject({ status: "rejected", note: "太長" });
    expect(reviewDraft("ghost", "approved", "")).toBeNull();
    expect(reviewDraft("../etc/passwd", "approved", "")).toBeNull();
  });

  it("已經發布、內容一樣（只差 date）的草稿不列；正式版內容不同（要改已發布的文章）的照列", async () => {
    const posts = fs.mkdtempSync(path.join(os.tmpdir(), "posts-"));
    process.env.BLOG_POSTS_DIR = posts;
    try {
      const { listDrafts } = await import("./blog-drafts");
      const draft = (date: string, body: string) => `---\ntitle: "T"\ndate: "${date}"\n---\n\n${body}\n`;
      fs.writeFileSync(path.join(dir, "published.mdx"), draft("2026-11-29", "內文"));
      fs.writeFileSync(path.join(posts, "published.mdx"), draft("2026-11-30", "內文").replace(/\n/g, "\r\n")); // 發布時改了日期、git 換成 CRLF
      fs.writeFileSync(path.join(dir, "updated.mdx"), draft("2026-11-30", "補了一段"));
      fs.writeFileSync(path.join(posts, "updated.mdx"), draft("2026-11-30", "原本的內文"));
      write("new-one", "還沒發布");
      expect(listDrafts().map((d) => d.slug).toSorted()).toEqual(["new-one", "updated"]);
    } finally {
      delete process.env.BLOG_POSTS_DIR;
      fs.rmSync(posts, { recursive: true, force: true });
    }
  });

  // 英文版草稿（2026-12-01，待辦 A5）：<中文 slug>-en.mdx，發布位置是 content/blog-en/<中文 slug>.mdx
  it("英文版草稿：中文原文已發布的 -en 草稿對到 blog-en；放進去之後就不再列，中文原文不存在的 -en 當一般草稿", async () => {
    const posts = fs.mkdtempSync(path.join(os.tmpdir(), "posts-"));
    const postsEn = fs.mkdtempSync(path.join(os.tmpdir(), "posts-en-"));
    process.env.BLOG_POSTS_DIR = posts;
    process.env.BLOG_POSTS_EN_DIR = postsEn;
    try {
      const { listDrafts, publishedPath } = await import("./blog-drafts");
      const text = `---\ntitle: "English title"\ndate: "2026-11-25"\n---\n\nBody\n`;
      fs.writeFileSync(path.join(posts, "some-post.mdx"), `---\ntitle: "中文"\ndate: "2026-11-25"\n---\n\n內文\n`);
      fs.writeFileSync(path.join(dir, "some-post-en.mdx"), text);
      fs.writeFileSync(path.join(dir, "garden-en.mdx"), text); // 沒有叫 garden 的中文文章：只是 slug 剛好 -en 結尾

      expect(publishedPath("some-post-en")).toBe(path.join(postsEn, "some-post.mdx"));
      expect(publishedPath("garden-en")).toBe(path.join(posts, "garden-en.mdx"));
      expect(listDrafts().map((d) => d.slug).toSorted()).toEqual(["garden-en", "some-post-en"]);
      expect(listDrafts().find((d) => d.slug === "some-post-en")?.title).toBe("English title");

      fs.writeFileSync(path.join(postsEn, "some-post.mdx"), text); // 核准後放進 blog-en
      expect(listDrafts().map((d) => d.slug)).toEqual(["garden-en"]);
    } finally {
      delete process.env.BLOG_POSTS_DIR;
      delete process.env.BLOG_POSTS_EN_DIR;
      fs.rmSync(posts, { recursive: true, force: true });
      fs.rmSync(postsEn, { recursive: true, force: true });
    }
  });

  it("沒有草稿資料夾回空陣列", async () => {
    const { listDrafts } = await import("./blog-drafts");
    fs.rmSync(dir, { recursive: true, force: true });
    expect(listDrafts()).toEqual([]);
  });
});
