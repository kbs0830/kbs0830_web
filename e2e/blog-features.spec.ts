import { expect, test } from "@playwright/test";

// 部落格升級（TODO A6，2026-11-21）：全文搜尋、程式碼複製、對應 commit、RSS 全文
// 不用 gotoReady：它等的 data-hydrated 是首頁的 KeyboardShortcuts 加的，文章頁沒有。
// 搜尋框是掛上之後才拿掉 hidden，所以「看得到搜尋框」本身就代表 hydration 完成
// 2026-12-10：搜尋改成伺服器端 SQLite FTS5（/api/search/text），不再下載 /blog/search-index.json
test("全文搜尋：中文關鍵字找得到、有片段", async ({ page }) => {
  await page.goto("/blog");
  const box = page.getByRole("searchbox", { name: "搜尋文章" });
  await expect(box).toBeVisible();
  await box.fill("工作排程器");
  const results = page.locator("ul li a[href='/blog/task-scheduler-72-hours']").first();
  await expect(results).toBeVisible();
  await expect(results.locator("mark")).toHaveText("工作排程器");
});

test("全文搜尋：不再下載整份索引、2 字詞（航班）搜得到、標題命中排前面", async ({ page }) => {
  const requested: string[] = [];
  page.on("request", (r) => requested.push(new URL(r.url()).pathname));
  await page.goto("/blog");
  const box = page.getByRole("searchbox", { name: "搜尋文章" });
  await expect(box).toBeVisible();
  await box.focus();
  await box.fill("航班");
  await expect(page.locator("#blog-search ~ p")).toHaveText(/^\d+ 篇$/);
  await expect(page.locator("#blog-search ~ ul li a").first()).toBeVisible();
  await box.fill("工作排程器");
  await expect(page.locator("#blog-search ~ ul li a").first()).toHaveAttribute("href", "/blog/task-scheduler-72-hours");
  expect(requested).not.toContain("/blog/search-index.json");
  expect(requested).toContain("/api/search/text");
});

test("全文搜尋：伺服器跟標題清單都失敗時顯示錯誤訊息、不會卡在搜尋中", async ({ page }) => {
  await page.route("**/api/search/text**", (route) => route.fulfill({ status: 500, body: "x" }));
  await page.route("**/posts-lite.json", (route) => route.fulfill({ status: 500, body: "x" }));
  await page.goto("/blog");
  const box = page.getByRole("searchbox", { name: "搜尋文章" });
  await expect(box).toBeVisible();
  await box.fill("工作排程器");
  await expect(page.locator("#blog-search ~ p")).toHaveText("搜尋失敗，請稍後再試");
});

// 2026-12-10 提速：即時層（/posts-lite.json 的標題、標籤、摘要）打字當下就顯示，全文晚到只在後面補、已經顯示的列不換位置
test("全文搜尋：即時層先出結果，全文晚到也不會讓前面的列換位置、列高不變", async ({ page }) => {
  let release = () => {};
  const gate = new Promise<void>((r) => (release = r));
  await page.route("**/api/search/text**", async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/blog");
  const box = page.getByRole("searchbox", { name: "搜尋文章" });
  await expect(box).toBeVisible();
  await box.focus();
  await box.fill("排程");
  const links = page.locator("#blog-search ~ ul li a");
  await expect(links.first()).toBeVisible();
  await expect(page.locator("#blog-search ~ p")).toHaveText(/^\d+ 篇・搜尋內文中…$/);
  const before = await links.evaluateAll((as) => as.map((a) => ({ href: a.getAttribute("href"), h: a.getBoundingClientRect().height })));
  release();
  await expect(page.locator("#blog-search ~ p")).toHaveText(/^\d+ 篇$/);
  const after = await links.evaluateAll((as) => as.map((a) => ({ href: a.getAttribute("href"), h: a.getBoundingClientRect().height })));
  expect(after.slice(0, before.length)).toEqual(before);
});

test("全文搜尋：只有伺服器失敗時，即時層的結果照常顯示", async ({ page }) => {
  await page.route("**/api/search/text**", (route) => route.fulfill({ status: 500, body: "x" }));
  await page.goto("/blog");
  const box = page.getByRole("searchbox", { name: "搜尋文章" });
  await expect(box).toBeVisible();
  await box.fill("工作排程器");
  await expect(page.locator("#blog-search ~ ul li a").first()).toHaveAttribute("href", "/blog/task-scheduler-72-hours");
  await expect(page.locator("#blog-search ~ p")).toHaveText(/內文搜尋失敗/);
});

test("程式碼區塊有複製按鈕、文章最後有對應的 commit", async ({ page }) => {
  await page.goto("/blog/task-scheduler-72-hours");
  await expect(page.getByRole("button", { name: "複製程式碼" }).first()).toBeAttached();
  await expect(page.getByRole("link", { name: "8eb23d8" })).toHaveAttribute("href", /github\.com\/kbs0830\/kbs0830_web\/commit\/8eb23d8/);
});

test("RSS 有全文", async ({ request }) => {
  const xml = await (await request.get("/feed.xml")).text();
  expect(xml).toContain("<content:encoded><![CDATA[");
  expect(xml).toContain("<pre><code");
});

// 2026-12-10 結論先行包（P2-10）：系列書架以前桌機、手機各渲染一份 DOM（CSS 藏一份），文字版每個系列名、32 篇系列文的連結都出現兩次。現在只有一份
test("/blog 系列書架只有一份 DOM：標題一個、每篇系列文連結一個", async ({ page }) => {
  await page.goto("/blog");
  await expect(page.locator("#blog-series")).toHaveCount(1);
  const hrefs = await page.locator("details.blog-series a[href^='/blog/']").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
  expect(hrefs.length).toBeGreaterThan(10);
  expect(new Set(hrefs).size).toBe(hrefs.length);
  // 系列文不會在整頁別的地方（單篇列表）再出現一次
  const all = await page.locator("main a[href^='/blog/']").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
  for (const h of hrefs) expect(all.filter((x) => x === h), h!).toHaveLength(1);
});

test("/blog 系列書架：桌機永遠攤開、不能收合；手機預設收合、點標題才展開", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/blog");
  const shelf = page.locator("details.blog-series");
  const firstSeries = shelf.locator("> ul > li").first();
  await expect(firstSeries).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(firstSeries).toBeHidden();
  await shelf.locator("> summary").click();
  await expect(firstSeries).toBeVisible();
});

// 2026-12-13（麻糬 S-13／S-17）：全文搜尋的同義詞（指南＝懶人包＝攻略）、查無結果的下一步
test("全文搜尋：同義詞「日本指南」找得到文章；亂字有下一步（換說法、小工具總覽連結），不是死路", async ({ page }) => {
  await page.goto("/blog");
  const box = page.getByRole("searchbox", { name: "搜尋文章" });
  await expect(box).toBeVisible();
  await box.fill("日本指南");
  await expect(page.locator("#blog-search ~ p")).toHaveText(/^\d+ 篇$/);
  await expect(page.locator("#blog-search ~ ul li a").first()).toBeVisible();

  await box.fill("垃圾鱻鱻鱻");
  const empty = page.getByTestId("blog-search-empty");
  await expect(empty).toContainText("找不到「垃圾鱻鱻鱻」", { timeout: 15_000 });
  await expect(empty.getByRole("link", { name: "小工具總覽" })).toHaveAttribute("href", "/tools");
  await empty.getByRole("button").first().click();
  await expect(box).not.toHaveValue("垃圾鱻鱻鱻");
});
