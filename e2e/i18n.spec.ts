import { expect, test, type Page } from "@playwright/test";
import { gotoReady } from "./helpers";

// 雙語版（2026-12-01，待辦 A4）：中文 / 預設、英文 /en。這支擋住：
//   - <html lang> 由伺服器輸出（看原始 HTML，不是 JS 改過的）
//   - hreflang 一定要兩邊互指（只有一邊寫 Google 會整組忽略）、canonical 指自己、x-default 指英文
//   - 只有中文的頁面不能有 hreflang
//   - 語言切換在選單跟頁尾（使用者：「只放在選單和頁尾」），頁首不放
//   - 英文頁看得到的地方不能漏中文介面字（日文點綴要標 lang="ja"、「中文」連結標 lang="zh-Hant"）
const PAIRS: [zh: string, en: string][] = [["/", "/en"], ["/resume", "/en/resume"], ["/projects/kbs0830-web", "/en/projects/kbs0830-web"], ["/projects/school", "/en/projects/school"], ["/blog", "/en/blog"], ["/blog/tailwind-v4-bracket-var", "/en/blog/tailwind-v4-bracket-var"]];
// 部落格列表有英文版了（待辦 A5）；沒翻的文章還是只有中文
const ZH_ONLY = ["/blog/chinese-tag-404", "/tools", "/radar"];

const head = async (page: Page, path: string) => {
  const res = await page.request.get(path);
  expect(res.status(), path).toBe(200);
  return res.text();
};
const attr = (html: string, re: RegExp) => html.match(re)?.[1];
const hreflang = (html: string, lang: string) => attr(html, new RegExp(`<link rel="alternate" hrefLang="${lang}" href="([^"]+)"`, "i"));

for (const [zh, en] of PAIRS) {
  test(`${zh} ⇄ ${en}：html lang、canonical、hreflang 兩邊互指、og:locale`, async ({ page }) => {
    const zhHtml = await head(page, zh);
    const enHtml = await head(page, en);
    expect(attr(zhHtml, /<html[^>]*\blang="([^"]+)"/)).toBe("zh-Hant");
    expect(attr(enHtml, /<html[^>]*\blang="([^"]+)"/)).toBe("en");

    // 首頁的 canonical 是 https://kbs0830.com（Next 不帶結尾斜線）
    const abs = (p: string) => `https://kbs0830.com${p === "/" ? "" : p}`;
    expect(attr(zhHtml, /<link rel="canonical" href="([^"]+)"/)).toBe(abs(zh));
    expect(attr(enHtml, /<link rel="canonical" href="([^"]+)"/)).toBe(abs(en));
    for (const html of [zhHtml, enHtml]) {
      expect(hreflang(html, "zh-Hant")).toBe(abs(zh));
      expect(hreflang(html, "en")).toBe(abs(en));
      expect(hreflang(html, "x-default")).toBe(abs(en));
    }
    expect(attr(zhHtml, /<meta property="og:locale" content="([^"]+)"/)).toBe("zh_TW");
    expect(attr(enHtml, /<meta property="og:locale" content="([^"]+)"/)).toBe("en_US");
    expect(attr(zhHtml, /<meta property="og:locale:alternate" content="([^"]+)"/)).toBe("en_US");
    expect(attr(enHtml, /<meta property="og:locale:alternate" content="([^"]+)"/)).toBe("zh_TW");
  });
}

for (const path of ZH_ONLY) {
  test(`${path}：只有中文，不能有 hreflang`, async ({ page }) => {
    const html = await head(page, path);
    // 頁尾、選單的語言切換連結（<a hreflang>）不算，看的是 <link rel="alternate" hreflang>
    expect(html).not.toMatch(/<link rel="alternate" hrefLang=/i);
    expect(attr(html, /<html[^>]*\blang="([^"]+)"/)).toBe("zh-Hant");
  });
}

test("英文首頁：JSON-LD 是英文、同一個 Person @id，本名只在 alternateName", async ({ page }) => {
  const html = await head(page, "/en");
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const graph = blocks.flatMap((b) => b["@graph"] ?? [b]);
  const person = graph.find((n) => n["@type"] === "Person");
  expect(person["@id"]).toBe("https://kbs0830.com/#person");
  expect(person.description).toMatch(/^Student developer/);
  expect(person.alternateName).toContain("李秉威");
  expect(graph.find((n) => n["@type"] === "ProfilePage")?.url).toBe("https://kbs0830.com/en");
});

test("語言切換在頁尾跟選單、頁首沒有；點了切到另一種語言", async ({ page }) => {
  await gotoReady(page, "/");
  const footerLink = page.locator("footer").getByRole("link", { name: "English", exact: true });
  await expect(footerLink).toHaveAttribute("href", "/en");
  await expect(footerLink).toHaveAttribute("hreflang", "en");
  // 頁首看不到：頁首裡的語言連結只能在收起的選單面板裡（Collapse 收起時是 inert＋透明；Playwright 的可見判斷不看 overflow 裁切）
  const exposed = await page.locator("header a[hreflang]").evaluateAll((els) => els.filter((e) => !e.closest("[inert]")).length);
  expect(exposed).toBe(0);

  // 桌機右上角選單
  await page.getByRole("button", { name: "選單" }).first().click();
  await expect(page.getByRole("link", { name: "English", exact: true }).first()).toBeVisible();

  await footerLink.click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const back = page.locator("footer").getByRole("link", { name: "中文", exact: true });
  await expect(back).toHaveAttribute("href", "/");
  await expect(back).toHaveAttribute("lang", "zh-Hant");
});

test("只有中文的頁面：頁尾的 English 連到英文首頁", async ({ page }) => {
  await page.goto("/tools");
  const link = page.locator("footer").getByRole("link", { name: "English", exact: true });
  await expect(link).toHaveAttribute("href", "/en");
  await expect(link).toHaveAttribute("title", /only in Chinese/);
});

for (const path of ["/en", "/en/resume", "/en/projects/fr24-receiver", "/en/projects/yen-rate-analyzer", "/en/projects/school", "/en/blog", "/en/blog/tailwind-v4-bracket-var", "/en/blog/tunnel-down-four-days", "/en/blog/typescript-7-alongside-typescript-eslint"]) test(`${path}：看得到的文字沒有漏翻的中文（日文點綴標了 lang=ja 的不算）`, async ({ page }) => {
  if (path === "/en") await gotoReady(page, path);
  else await page.goto(path);
  const leftovers = await page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest("script, style, [lang='ja'], [lang='zh-Hant'], [hidden], dialog:not([open])")) continue;
      // 看不見的（display:none 的手機／桌機版本、收起的選單）不算；sr-only 的要算（螢幕閱讀器會念）
      if (!el.checkVisibility() && !el.closest(".sr-only")) continue;
      if (/\p{Script=Han}/u.test(n.nodeValue ?? "")) out.push((n.nodeValue ?? "").trim().slice(0, 40));
    }
    return out;
  });
  expect(leftovers).toEqual([]);
});

test("sitemap 有英文首頁、履歷、作品頁，都帶 hreflang", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).toContain("<loc>https://kbs0830.com/en</loc>");
  expect(xml).toContain("<loc>https://kbs0830.com/en/resume</loc>");
  expect(xml).toContain("<loc>https://kbs0830.com/en/projects/kbs0830-web</loc>");
  expect(xml).toMatch(/hreflang="en"\s+href="https:\/\/kbs0830.com\/en"/);
  expect(xml).toMatch(/hreflang="x-default"\s+href="https:\/\/kbs0830.com\/en"/);
  // 英文文章（待辦 A5）：列表頁跟有翻的文章才有
  expect(xml).toContain("<loc>https://kbs0830.com/en/blog</loc>");
  expect(xml).toContain("<loc>https://kbs0830.com/en/blog/tailwind-v4-bracket-var</loc>");
  expect(xml).not.toContain("<loc>https://kbs0830.com/en/blog/chinese-tag-404</loc>");
});

test("/llms.txt 有英文摘要跟英文首頁連結", async ({ request }) => {
  const text = await (await request.get("/llms.txt")).text();
  expect(text).toContain("## English");
  expect(text).toContain("https://kbs0830.com/en");
});

test("英文頁的 Markdown 版：.md 網址跟 Accept: text/markdown 都拿得到、canonical 指英文頁", async ({ request }) => {
  for (const [url, title] of [["/en/index.md", "# PINGWEI LI"], ["/en/resume.md", "Résumé"], ["/en/projects/kbs0830-web.md", "## Key decisions"], ["/en/blog.md", "# Notes"], ["/en/blog/tailwind-v4-bracket-var.md", "## What I learned"]] as const) {
    const res = await request.get(url);
    expect(res.status(), url).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/markdown");
    const body = await res.text();
    expect(body).toContain(title);
    expect(body, `${url} 不能漏中文內文`).not.toMatch(/## (背景與問題|關鍵決定|教育)/);
  }
  const res = await request.get("/en/projects/school", { headers: { accept: "text/markdown" } });
  expect(res.headers()["content-type"]).toContain("text/markdown");
  expect(res.headers().link).toContain("https://kbs0830.com/en/projects/school");
});

// ── 英文文章（2026-12-01，待辦 A5）────────────────────────────────────────────
test("英文文章：沒翻的文章 /en/blog/<slug> 是真的 404；有翻的連回中文原文", async ({ page }) => {
  expect((await page.request.get("/en/blog/chinese-tag-404")).status()).toBe(404);
  expect((await page.request.get("/en/blog/no-such-post")).status()).toBe(404);

  await page.goto("/en/blog/tailwind-v4-bracket-var");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Tailwind v4/);
  const original = page.getByRole("link", { name: "read it in Chinese" });
  await expect(original).toHaveAttribute("href", "/blog/tailwind-v4-bracket-var");
  await expect(original).toHaveAttribute("hreflang", "zh-Hant");
  // 頁尾的語言切換連到同一篇的中文版，不是首頁
  await expect(page.locator("footer").getByRole("link", { name: "中文", exact: true })).toHaveAttribute("href", "/blog/tailwind-v4-bracket-var");
});

test("英文文章列表：列出英文文章、連到完整的中文列表、點得進文章", async ({ page }) => {
  await page.goto("/en/blog");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Notes");
  const posts = page.locator("main ul a[href^='/en/blog/']");
  expect(await posts.count()).toBeGreaterThanOrEqual(5);
  await expect(page.getByRole("link", { name: "all posts" })).toHaveAttribute("href", "/blog");
  await posts.first().click();
  await expect(page).toHaveURL(/\/en\/blog\/[a-z0-9-]+$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("/en/feed.xml：英文 RSS，文章連結都是 /en/blog/…、沒有漢字", async ({ request }) => {
  const res = await request.get("/en/feed.xml");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/rss+xml");
  const xml = await res.text();
  expect(xml).toContain("<language>en</language>");
  const links = [...xml.matchAll(/<link>([^<]+)<\/link>/g)].map((m) => m[1]);
  expect(links.length).toBeGreaterThanOrEqual(6);
  for (const l of links) expect(l).toMatch(/^https:\/\/kbs0830\.com\/en\/blog/);
  expect(xml).not.toMatch(/\p{Script=Han}/u);
});
