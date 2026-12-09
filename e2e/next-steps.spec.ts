import { test, expect } from "@playwright/test";

// 2026-12-07：工具頁第一屏答案下面的「接著用」（shared/registry/next-steps.ts 的情境鏈）＋404 頁的常用工具。
// 卡片接在 ToolFaq 最前面，不是頁尾。

test("日幣頁：接著用在常見問答前面、有 1 個 chip、每張有 data-track", async ({ page }) => {
  await page.goto("/tools/jpy");
  const nav = page.getByRole("navigation", { name: "接著用" });
  await expect(nav.getByRole("link")).toHaveCount(1);
  for (const a of await nav.getByRole("link").all()) await expect(a).toHaveAttribute("data-track", /^ns:/);
  await expect(nav.getByRole("link", { name: /日本消費稅・退稅/ })).toHaveAttribute("href", "/tools/japan-tax");
  const y = async (loc: ReturnType<typeof page.locator>) => (await loc.first().boundingBox())!.y;
  expect(await y(nav)).toBeLessThan(await y(page.locator("#tool-faq-title")));
});

test("台鐵頁：連到高鐵，不連自己", async ({ page }) => {
  await page.goto("/tools/tra");
  const nav = page.getByRole("navigation", { name: "接著用" });
  await expect(nav.locator('a[href="/tools/thsr"]')).toBeVisible();
  await expect(nav.locator('a[href="/tools/tra"]')).toHaveCount(0);
});

test("英文日幣頁：卡片連到 /en、英文頁沒有漢字", async ({ page }) => {
  await page.goto("/en/tools/jpy");
  const nav = page.getByRole("navigation", { name: "Next up" });
  await expect(nav.getByRole("link").first()).toBeVisible();
  for (const a of await nav.getByRole("link").all()) {
    await expect(a).toHaveAttribute("href", /^\/en\/tools\//);
    expect(await a.innerText()).not.toMatch(/[㐀-鿿]/);
  }
});

test("日文日幣頁：卡片連到 /ja", async ({ page }) => {
  await page.goto("/ja/tools/jpy");
  const nav = page.getByRole("navigation", { name: "つぎに使う" });
  await expect(nav.getByRole("link").first()).toBeVisible();
  for (const a of await nav.getByRole("link").all()) await expect(a).toHaveAttribute("href", /^\/ja\/tools\//);
});

test("城市天氣頁沒有接著用（另有負責的人）", async ({ page }) => {
  await page.goto("/tools/fukuoka-weather");
  await expect(page.getByRole("navigation", { name: "接著用" })).toHaveCount(0);
});

test("404：4 個常用工具＋搜尋入口，手機不橫向溢出", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/no-such-page-xyz");
  const nav = page.getByRole("navigation", { name: "大家最常用的工具 · Popular tools" });
  await expect(nav.locator("a[data-track^='nf:']")).toHaveCount(5); // 4 個工具＋「全部小工具」
  await expect(nav.getByRole("button", { name: /搜尋/ })).toBeVisible();
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(0);
});

test("手機 390px：工具頁頁尾（接著用到出處）≤ 844px、連結 ≥ 44px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/tools/japan-entry", "/tools/jpy", "/tools/tra", "/tools/freeway"]) {
    await page.goto(path);
    // 串流頁（tra、freeway）load 時內容可能還沒串完、看得到的只有載入中外殼：等看得到的「接著用」出現再量
    await expect(page.locator("nav[aria-label='接著用'] a").filter({ visible: true }).first()).toBeVisible();
    const m = await page.evaluate(() => {
      const main = document.querySelector("main")!;
      const start = Math.min(...[...main.querySelectorAll("[data-tool-footer]")].map((e) => e.getBoundingClientRect().top + scrollY));
      return { footer: main.getBoundingClientRect().bottom + scrollY - start };
    });
    expect(m.footer, path).toBeLessThanOrEqual(844);
    // 串流頁（tra、freeway）載入中會同時有兩份外殼、其中一份 hidden：只量看得到的那份，而且一次在瀏覽器裡量完（不會量到一半被換掉）
    const heights = await page
      .locator("nav[aria-label='接著用'] a")
      .evaluateAll((as) => as.filter((a) => a.checkVisibility()).map((a) => a.getBoundingClientRect().height));
    expect(heights.length, path).toBeGreaterThan(0);
    for (const h of heights) expect(h, path).toBeGreaterThanOrEqual(44);
  }
});
