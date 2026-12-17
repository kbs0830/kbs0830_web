import { expect, test, type Page } from "@playwright/test";
import { gotoReady } from "./helpers";

// 雙語版（2026-12-01，待辦 A4）：中文 / 預設、英文 /en。這支擋住：
//   - <html lang> 由伺服器輸出（看原始 HTML，不是 JS 改過的）
//   - hreflang 一定要兩邊互指（只有一邊寫 Google 會整組忽略）、canonical 指自己、x-default 指英文
//   - 只有中文的頁面不能有 hreflang
//   - 語言切換在選單跟頁尾（使用者：「只放在選單和頁尾」），頁首不放
//   - 英文頁看得到的地方不能漏中文介面字（日文點綴要標 lang="ja"、「中文」連結標 lang="zh-Hant"）
// 小工具 A 組（工具頁英文版，2026-12-02）。election-map 不在這裡：還沒翻
const TOOLS_TRA = ["tra"]; // 台鐵三合一（2026-12-02）
const TOOLS_A = ["ai-crawlers", "air-travel-stats", "airport-distance", "area", "csp", "flight-poster", "timestamp", "vram"];
const PAIRS: [zh: string, en: string][] = [["/", "/en"], ["/resume", "/en/resume"], ["/projects/kbs0830-web", "/en/projects/kbs0830-web"], ["/projects/school", "/en/projects/school"], ["/blog", "/en/blog"], ["/blog/tailwind-v4-bracket-var", "/en/blog/tailwind-v4-bracket-var"], ["/blog/chinese-tag-404", "/en/blog/chinese-tag-404"],
  // 第三階段（2026-12-01）
  ["/now", "/en/now"], ["/uses", "/en/uses"], ["/developers", "/en/developers"], ["/colophon", "/en/colophon"],
  // 其他公開頁（2026-12-02）
  ["/2026", "/en/2026"], ["/privacy", "/en/privacy"], ["/cookies", "/en/cookies"], ["/terms", "/en/terms"], ["/accessibility", "/en/accessibility"], ["/license", "/en/license"], ["/ai", "/en/ai"], ["/security", "/en/security"],
  ["/ask", "/en/ask"], ["/changelog", "/en/changelog"], ["/flights", "/en/flights"], ["/hotels", "/en/hotels"], ["/travel", "/en/travel"],
  ["/airports", "/en/airports"], ["/airports/khh", "/en/airports/khh"], ["/radar", "/en/radar"], ["/radar/zukan", "/en/radar/zukan"], ["/stats", "/en/stats"], ["/status", "/en/status"],
  // 小工具 A 組（2026-12-02）
  ...TOOLS_A.map((t): [string, string] => [`/tools/${t}`, `/en/tools/${t}`]),
  ...TOOLS_TRA.map((t): [string, string] => [`/tools/${t}`, `/en/tools/${t}`]),
  ["/tools/leave-planner", "/en/tools/leave-planner"], ["/tools/taiwan-customs", "/en/tools/taiwan-customs"], ["/tools/airport-distance/tpe-fuk", "/en/tools/airport-distance/tpe-fuk"], ["/tools/airport-distance/nrt-khh", "/en/tools/airport-distance/nrt-khh"],
  // 日本幾月去（2026-12-09）
  ["/tools/japan-month", "/en/tools/japan-month"], ["/tools/japan-month/6", "/en/tools/japan-month/6"],
  // 班號查詢（2026-12-10）
  ["/tools/flight-number", "/en/tools/flight-number"],
  // 春節／228 日本城市比較器（2026-12-15，中英日三向）
  ["/tools/japan-compare", "/en/tools/japan-compare"]];
// 部落格列表有英文版了（待辦 A5）；沒翻的文章還是只有中文
// 文章的英文版全翻完了（2026-12-02），只有中文的頁面改用小工具（未翻的）、站長圖卡、私有問答當例子
// 2026-12-02 日文版加入後 /tools 有日文版（hreflang 中・日），改用沒翻的選舉地圖當例子
const ZH_ONLY = ["/tools/election-map", "/radar/cards", "/ask/private"];

const head = async (page: Page, path: string) => {
  const res = await page.request.get(path);
  expect(res.status(), path).toBe(200);
  return res.text();
};
// E2E_I18N_SMOKE=1（2026-12-13，test-server.js e2e --changed 只因「固定 smoke」帶進來時設，見 scripts/lib/e2e-map.json 的 smokeEnv）：
// 三個逐頁迴圈各只留幾頁（首頁、文章、工具），其餘留給總機 --merge 的整套；被規則挑到（改到 i18n、英文頁…）時照完整跑
const SMOKE = !!process.env.E2E_I18N_SMOKE;
const SMOKE_PATHS = new Set(["/", "/en", "/blog/tailwind-v4-bracket-var", "/en/blog/tailwind-v4-bracket-var", "/tools/airport-distance", "/en/tools/airport-distance", "/en/resume", "/tools/election-map"]);
const sample = <T,>(list: T[], key: (x: T) => string) => (SMOKE ? list.filter((x) => SMOKE_PATHS.has(key(x))) : list);
const attr = (html: string, re: RegExp) => html.match(re)?.[1];
const hreflang = (html: string, lang: string) => attr(html, new RegExp(`<link rel="alternate" hrefLang="${lang}" href="([^"]+)"`, "i"));

for (const [zh, en] of sample(PAIRS, ([zh]) => zh)) {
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

for (const path of sample(ZH_ONLY, (p) => p)) {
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

test("語言切換在頁尾跟選單、桌機頁首沒有（手機頂端列有精簡版，見 navbar.spec）；點了切到另一種語言", async ({ page }) => {
  await gotoReady(page, "/");
  const footerLink = page.locator("footer").getByRole("link", { name: "English", exact: true });
  await expect(footerLink).toHaveAttribute("href", "/en");
  await expect(footerLink).toHaveAttribute("hreflang", "en");
  // 桌機頁首看不到：頁首裡的語言連結只能在收起的選單面板裡（Collapse 收起時是 inert＋透明；Playwright 的可見判斷不看 overflow 裁切）。
  // 2026-12-07 C5：手機頂端列多了精簡版（sm:hidden），DOM 裡有但桌機 display:none，所以多算「真的看得到」這個條件
  const exposed = await page.locator("header a[hreflang]").evaluateAll((els) => els.filter((e) => !e.closest("[inert]") && e.checkVisibility()).length);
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
  await page.goto("/tools/election-map");
  const link = page.locator("footer").getByRole("link", { name: "English", exact: true });
  await expect(link).toHaveAttribute("href", "/en");
  await expect(link).toHaveAttribute("title", /only in Chinese/);
});

for (const path of sample(["/en", "/en/resume", "/en/projects/fr24-receiver", "/en/projects/yen-rate-analyzer", "/en/projects/school", "/en/blog", "/en/blog/tailwind-v4-bracket-var", "/en/blog/tunnel-down-four-days", "/en/blog/typescript-7-alongside-typescript-eslint", "/en/now", "/en/uses", "/en/developers", "/en/colophon",
  // 其他公開頁（2026-12-02）。/en/changelog 的項目內容是 git 訊息（標 lang="zh-Hant"），框架文字照樣不能有漢字
  "/en/2026", "/en/privacy", "/en/cookies", "/en/terms", "/en/accessibility", "/en/license", "/en/ai", "/en/security", "/en/ask", "/en/changelog", "/en/flights", "/en/hotels", "/en/travel",
  "/en/airports", "/en/airports/khh", "/en/radar", "/en/radar/zukan", "/en/stats", "/en/status", "/en/blog/tags/privacy",
  ...TOOLS_A.map((t) => `/en/tools/${t}`), ...TOOLS_TRA.map((t) => `/en/tools/${t}`), "/en/tools/airport-distance/tpe-fuk", "/en/tools/airport-distance/nrt-khh", "/en/tools/japan-compare", "/en/tools/japan-month", "/en/tools/japan-month/1", "/en/tools/japan-month/5", "/en/tools/japan-month/12", "/en/tools/leave-planner"], (p) => p)) test(`${path}：看得到的文字沒有漏翻的中文（日文點綴標了 lang=ja 的不算）`, async ({ page }) => {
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

// 程式碼區塊的「複製」按鈕一開始是 hidden（hydration 後才出現）、桌機上 hover 才看得到，上面的掃描抓不到它（2026-12-01 英文文章頁漏翻）。
// 不用 gotoReady：它等的 data-hydrated 是首頁加的，文章頁沒有；下面的 not.toHaveAttribute("hidden") 本身就會等到 hydration 完
test("文章程式碼區塊的複製按鈕：英文頁是英文、中文頁是中文（含 aria-label）", async ({ page }) => {
  for (const [path, label, text] of [["/en/blog/tailwind-v4-bracket-var", "Copy code", "Copy"], ["/blog/tailwind-v4-bracket-var", "複製程式碼", "複製"]]) {
    await page.goto(path);
    const btn = page.locator("main pre").first().locator("xpath=..").getByRole("button", { name: label, exact: true });
    await expect(btn).toBeAttached();
    await expect(btn).not.toHaveAttribute("hidden");
    await expect(btn).toHaveText(text);
  }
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
});

test("/llms.txt 有英文摘要跟英文首頁連結", async ({ request }) => {
  const text = await (await request.get("/llms.txt")).text();
  expect(text).toContain("## English");
  expect(text).toContain("https://kbs0830.com/en");
});

test("英文頁的 Markdown 版：.md 網址跟 Accept: text/markdown 都拿得到、canonical 指英文頁", async ({ request }) => {
  for (const [url, title] of [["/en/index.md", "# PINGWEI LI"], ["/en/resume.md", "Résumé"], ["/en/projects/kbs0830-web.md", "## Key decisions"], ["/en/blog.md", "# Notes"], ["/en/blog/tailwind-v4-bracket-var.md", "## What I learned"],
    ["/en/now.md", "# Now"], ["/en/uses.md", "## Hardware"], ["/en/developers.md", "## MCP server"]] as const) {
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

// ── 第三階段（2026-12-01）：英文首頁的最新文章、Ctrl+K 的英文文章、/en/now／uses／developers／colophon ──────────
test("英文首頁：最新文章列的是英文文章，連到 /en/blog", async ({ page }) => {
  await gotoReady(page, "/en");
  const section = page.locator("section[aria-labelledby='latest-posts']");
  await expect(section.getByRole("heading", { level: 2 })).toHaveText("Latest notes");
  // 寬螢幕（≥1920）多一排 6 篇，這裡是預設的 1280 寬：看得到的是 3 篇
  const cards = section.locator("a[href^='/en/blog/']:visible");
  await expect(cards).toHaveCount(3);
  await expect(section.getByRole("link", { name: /All \d+ in English/ })).toHaveAttribute("href", "/en/blog");
});

test("/now 與 /en/now：最近更新的工具（自動取自更新紀錄）連到對應工具頁，英文版沒有漢字", async ({ page }) => {
  for (const [path, prefix] of [["/now", "/tools/"], ["/en/now", "/en/tools/"]] as const) {
    await page.goto(path); // 靜態頁沒有 data-hydrated
    const links = page.locator("section[aria-labelledby='now-tools']").first().locator(`a[href^='${prefix}']`);
    expect(await links.count()).toBeGreaterThan(0);
    expect(await links.count()).toBeLessThanOrEqual(5);
    if (path.startsWith("/en")) await expect(links.first()).not.toHaveText(/\p{Script=Han}/u);
  }
});

test("英文頁的 Ctrl+K：搜得到英文文章跟英文名的作品，都連英文頁；中文文章另外一組", async ({ page }) => {
  await gotoReady(page, "/en");
  await page.keyboard.press("Control+k");
  const dialog = page.locator("dialog.quick-jump");
  const input = page.getByRole("textbox", { name: "Search pages, projects and posts" });
  await expect(input).toBeFocused();

  await input.fill("tailwind");
  const post = dialog.getByRole("region", { name: "Posts", exact: true }).getByRole("link");
  await expect(post.first()).toHaveAttribute("href", "/en/blog/tailwind-v4-bracket-var");
  // 同一篇的中文版在「Posts (in Chinese)」那組
  // 2026-12-10：文章改伺服器端 bm25 排序，中文組不保證那一篇排第一，只要在裡面
  await expect(dialog.getByRole("region", { name: "Posts (in Chinese)" }).locator("a[href='/blog/tailwind-v4-bracket-var']")).toHaveCount(1);

  await input.fill("receiver"); // 「Home ADS-B Receiver」
  const work = dialog.getByRole("region", { name: "Work" }).getByRole("link").first();
  await expect(work).toHaveAttribute("href", "/en/projects/fr24-receiver");
  await expect(work).not.toHaveText(/\p{Script=Han}/u);
  // 中文名也還搜得到（放在比對用的 keywords 裡，不顯示）
  await input.fill("雷達站");
  await expect(work).toHaveAttribute("href", "/en/projects/fr24-receiver");

  // 新的英文頁在「Pages」裡連英文版
  await input.fill("colophon");
  await expect(dialog.getByRole("region", { name: "Pages" }).getByRole("link").first()).toHaveAttribute("href", "/en/colophon");
});

test("/en/colophon：即時數字是英文、說明卡連到英文文章；/en/developers 列出全部端點跟工具", async ({ page }) => {
  await page.goto("/en/colophon");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How this site runs");
  await expect(page.locator("#server")).toContainText(/Up for (\d+ (day|hour|minute)s?|under a minute)/);
  await expect(page.locator("#tunnel").getByRole("link", { name: /4-day outage/ })).toHaveAttribute("href", "/en/blog/tunnel-down-four-days");
  // 圖上的方塊點了跳到說明卡（CSS :target）
  await page.getByRole("link", { name: /^watchdog:/ }).click();
  await expect(page).toHaveURL(/\/en\/colophon#watchdog$/);

  await page.goto("/en/developers");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("API & MCP");
  await expect(page.getByText("get_flight_stats")).toBeVisible();
  await expect(page.getByText("OpenAPI 3.1 specification")).toBeVisible();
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
