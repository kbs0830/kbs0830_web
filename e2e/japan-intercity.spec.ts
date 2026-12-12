import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
// 工具頁沒有 data-hydrated（只有首頁有），不能用 gotoReady：用 page.goto，互動用 toPass 等 hydration（照 taiwan-customs.spec 的寫法）

// 日本城市間交通時間（2026-12-08）：/tools/japan-intercity。資料規則在 features/japan-intercity/lib/japan-intercity.test.ts 驗；
// 這裡看畫面：第一屏有答案、22 張卡每張都有官方出處連結與查證日、地區切換與排序、FAQPage、手機不溢出、axe。

const ROUTE_COUNT = 22;
const routes = (page: import("@playwright/test").Page) => page.getByTestId("intercity-route");

test("第一屏有答案，每張卡都有官方出處與查證日", async ({ page }) => {
  await page.goto("/tools/japan-intercity");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("日本城市間交通時間");
  await expect(page.getByText(/東京到大阪坐新幹線約 2 小時 30 分/).first()).toBeInViewport();
  await expect(routes(page)).toHaveCount(ROUTE_COUNT);
  // 查證日在清單上方、第一屏看得到（2026-12-12：不用捲完整頁）
  await expect(page.getByTestId("intercity-checked")).toContainText(/查證日 \d{4}-\d{2}-\d{2}/);
  await expect(page.getByTestId("intercity-checked")).toBeInViewport();
  // 每張卡：出處至少一個外部 https 連結、有查證日
  const srcs = page.getByTestId("intercity-src");
  await expect(srcs).toHaveCount(ROUTE_COUNT);
  for (let i = 0; i < ROUTE_COUNT; i++) {
    const s = srcs.nth(i);
    await expect(s).toContainText(/查證 \d{4}-\d{2}-\d{2}/);
    expect(await s.locator('a[href^="https://"][target="_blank"]').count()).toBeGreaterThan(0);
  }
  // 票價只寫查得到的：東京→新大阪有官方數字
  await expect(page.locator("#tokyo-shin-osaka")).toContainText("14,720 日圓");
  await expect(page.locator("#tokyo-shin-osaka summary")).toContainText("約 2 小時 27～30 分");
  // 收起來只看到一列；點開才看到白話說明與出處
  const src = page.locator("#tokyo-shin-osaka").getByTestId("intercity-src");
  await expect(src).toBeHidden();
  await page.locator("#tokyo-shin-osaka summary").click(); // 原生 <details>，不用等 hydration
  await expect(src).toBeVisible();
  await expect(page.locator("#tokyo-shin-osaka")).toContainText("新大阪到大阪再坐 JR 約 4 分鐘");
  expect(await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.some((e) => (e.textContent ?? "").includes('"FAQPage"')))).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/japan-intercity$/);
});

test("地區切換、依時間排序（網址帶排序）", async ({ page }) => {
  await page.goto("/tools/japan-intercity");
  await expect(async () => {
    await page.getByRole("button", { name: /^北海道/ }).click();
    await expect(routes(page)).toHaveCount(3, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: /^北海道/ })).toHaveAttribute("aria-pressed", "true");
  await expect(routes(page).first()).toContainText("小樽");

  await page.getByRole("button", { name: /^全部/ }).click();
  await expect(routes(page)).toHaveCount(ROUTE_COUNT);
  await expect(page.getByRole("button", { name: /切換排序方向：東京 → 北海道/ })).toBeVisible();
  await page.getByRole("combobox", { name: "排序" }).selectOption("time");
  // 最快的是大阪→神戶（約 21 分），最慢的是札幌→函館
  await expect(routes(page).first()).toContainText("神戶");
  await expect(routes(page).last()).toContainText("函館");
  await expect(page).toHaveURL(/sort=time\.asc/);
});

test("手機 390：不溢出、地區按鈕夠大、axe 沒有違規", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/japan-intercity");
  await expect(routes(page)).toHaveCount(ROUTE_COUNT);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await page.getByRole("button", { name: /^關西/ }).boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});
