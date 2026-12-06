import { test, expect } from "@playwright/test";

// 日本 X 月去哪裡（2026-12-07）：/tools/japan-month、/tools/japan-month/<1～12>。Server Component、沒有 hydration 要等。
test("索引：12 張月份卡，連到每月頁", async ({ page }) => {
  await page.goto("/tools/japan-month");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("日本幾月去最好");
  const cards = page.locator('main a[href^="/tools/japan-month/"]');
  await expect(cards).toHaveCount(12);
  await cards.nth(0).click();
  await expect(page).toHaveURL(/\/tools\/japan-month\/1$/);
});

test("1 月：第一屏結論、9 城溫度、連到城市月頁、直飛、前後月、FAQ", async ({ page }) => {
  await page.goto("/tools/japan-month/1");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("1 月去日本");
  await expect(page.getByText(/^1 月去日本：.*札幌.*雪祭 2\/4 起.*1\/1～1\/3 很多店休/).first()).toBeVisible();
  await expect(page.locator('a[data-track^="japan-month-city-"]')).toHaveCount(9);
  await expect(page.locator('a[href="/tools/sapporo-weather/1"]')).toBeVisible();
  await expect(page.locator('a[href="/tools/okinawa-weather/1"]')).toBeVisible();
  await expect(page.getByRole("heading", { name: /從台灣飛過去多久/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "← 12 月" })).toHaveAttribute("href", "/tools/japan-month/12");
  await expect(page.getByRole("link", { name: "2 月 →" })).toHaveAttribute("href", "/tools/japan-month/2");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/japan-month\/1$/);
  await expect(page.locator('section[aria-labelledby="tool-faq-title"] details')).toHaveCount(2);
});

test("月份不合法回 404", async ({ request }) => {
  for (const m of ["0", "13", "01", "abc"]) expect((await request.get(`/tools/japan-month/${m}`)).status(), m).toBe(404);
});

for (const [m, w] of [[1, 390], [1, 320], [4, 390], [4, 1440]] as const) {
  test(`${m} 月在 ${w}px 不橫向溢出`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(`/tools/japan-month/${m}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(0);
  });
}
