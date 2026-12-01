import { expect, test } from "@playwright/test";

// 文章頁閱讀體驗改版（2026-12-01）：目錄（桌機側欄＋目前段落、手機收合）、閱讀進度量內文、有序清單編號、複製按鈕、作者區。
// 不用 gotoReady：它等的 data-hydrated 是首頁加的，文章頁沒有；要等 hydration 的地方各自等按鈕出現
const LONG = "/blog/turbopack-cache-poisoned-deploy"; // 9 個 h2、表格、程式碼、有序清單
const SHORT = "/blog/ai-alt-text-hallucination"; // 只有 2 個 h2

test.describe("桌機 1280", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("長文：右邊有目錄側欄，點小標後那一項變成「目前這段」", async ({ page }) => {
    await page.goto(LONG);
    const side = page.locator("aside nav[aria-label='目錄 · Contents']");
    await expect(side).toBeVisible();
    // 手機那一行在桌機不顯示
    await expect(page.getByRole("button", { name: /目錄 · Contents/ })).toBeHidden();
    const links = side.locator("a[href^='#']");
    expect(await links.count()).toBe(9);
    const third = links.nth(2);
    await third.click();
    // Chrome 由 CSS :target-current 標；不支援的瀏覽器由 TocSpy 加 data-current，兩種都算
    await expect.poll(() => third.evaluate((a) => a.matches(":target-current") || a.hasAttribute("data-current"))).toBe(true);
    await expect.poll(() => links.nth(0).evaluate((a) => a.matches(":target-current") || a.hasAttribute("data-current"))).toBe(false);
    // 側欄跟內文不重疊：側欄左緣在內文右緣右邊
    const art = await page.locator("article.blog-article").boundingBox();
    const box = await side.boundingBox();
    expect(box!.x).toBeGreaterThan(art!.x + art!.width);
  });

  test("短文（少於 3 個小標）沒有目錄", async ({ page }) => {
    await page.goto(SHORT);
    await expect(page.locator("article.blog-article")).toBeVisible();
    await expect(page.locator("nav[aria-label='目錄 · Contents']")).toHaveCount(0);
  });

  test("閱讀進度量的是內文（view-timeline），不是整頁", async ({ page }) => {
    await page.goto(LONG);
    const timeline = await page.locator(".scroll-progress").evaluate((el) => getComputedStyle(el).animationTimeline);
    expect(timeline).toBe("--article");
  });

  // 第一版用 contain 範圍：短文（內文比畫面矮）讀完時線是 0。長短文都要在最後一行出現時滿格
  for (const path of [LONG, SHORT]) {
    test(`內文最後一行出現時，進度條是滿的：${path}`, async ({ page }) => {
      await page.goto(path);
      await page.evaluate(() => {
        const a = document.querySelector(".blog-article")!.getBoundingClientRect();
        scrollTo(0, Math.max(0, a.bottom + scrollY - innerHeight));
      });
      await expect
        .poll(() => page.locator(".scroll-progress").evaluate((el) => Number(getComputedStyle(el).scale.split(" ")[0])))
        .toBeGreaterThan(0.98);
    });
  }
});

test.describe("手機 390", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("目錄收在標題下方，按了展開、看得到連結", async ({ page }) => {
    await page.goto(LONG);
    const toggle = page.getByRole("button", { name: /目錄 · Contents（9）/ });
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    const first = page.locator("nav[aria-label='目錄 · Contents']").first().locator("a[href^='#']").first();
    // <Collapse> 收起來是 0fr＋透明＋inert（不是 display:none，Playwright 會當成 visible）：看 inert 跟高度
    const inert = () => first.evaluate((a) => a.closest("[inert]") !== null);
    expect(await inert()).toBe(true);
    // hydration 前按不會有反應：按到 aria-expanded 變了為止
    await expect(async () => {
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true", { timeout: 1000 });
    }).toPass();
    expect(await inert()).toBe(false);
    await expect.poll(() => first.evaluate((a) => a.getBoundingClientRect().height)).toBeGreaterThan(10);
  });

  test("有序清單有編號（不是 ▸），表格跟程式碼沒有把整頁撐寬", async ({ page }) => {
    await page.goto(LONG);
    const li = page.locator("article.blog-article ol > li").first();
    expect(await li.evaluate((el) => getComputedStyle(el, "::before").content)).toMatch(/counter/);
    await expect(li.locator("> span[aria-hidden]")).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
});

test("程式碼「複製」真的複製到那一段程式碼（2026-11-25～12-01 按了沒反應）", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/blog/task-scheduler-72-hours");
  const block = page.locator("article pre").first().locator("xpath=..");
  const btn = block.getByRole("button", { name: "複製程式碼" });
  await expect(btn).not.toHaveAttribute("hidden");
  await btn.click({ force: true }); // 桌機 hover 才顯示，透明時一樣點得到
  await expect(btn).toHaveText("已複製");
  // 跟按鈕同一種取法（<pre> 的 innerText、去掉最後的換行）
  const code = await page.locator("article pre").first().evaluate((pre) => (pre as HTMLElement).innerText.replace(/\n$/, ""));
  expect(code.length).toBeGreaterThan(20);
  // Windows 的剪貼簿會把 \n 存成 \r\n，讀回來統一換行再比
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n")).toBe(code);
});

test("文末有作者區，只寫 PINGWEI LI；英文頁也有", async ({ page }) => {
  await page.goto(LONG);
  const author = page.getByRole("region", { name: "作者 · Author" });
  await expect(author).toContainText("PINGWEI LI");
  await page.goto("/en/blog/tailwind-v4-bracket-var");
  await expect(page.getByRole("region", { name: "Author" })).toContainText("PINGWEI LI");
});
