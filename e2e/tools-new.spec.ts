import { test, expect } from "@playwright/test";

// 2026-11-29：新增 4 個工具（元號、坪畳、航班時差、時間戳記）＋ /tools 總覽的搜尋、收藏、同類小工具。
// 子頁面沒有 data-hydrated 標記，用 toPass／自動重試等 hydration。

test("/tools 搜尋：打「畳」只剩坪畳換算；清掉又全部回來", async ({ page }) => {
  await page.goto("/tools");
  const box = page.getByRole("searchbox");
  await expect(async () => {
    await box.fill("畳");
    await expect(page.getByRole("main").getByRole("link", { name: /日幣換匯比價/ })).toHaveCount(0, { timeout: 1000 });
  }).toPass();
  await expect(page.getByRole("main").getByRole("link", { name: /坪・畳・㎡ 換算/ })).toBeVisible();
  await box.fill("zzzz不存在");
  await expect(page.getByRole("status")).toContainText("沒有符合");
  await box.fill("");
  await expect(page.getByRole("main").getByRole("link", { name: /日幣換匯比價/ })).toBeVisible();
});

test("/tools 收藏：按星號後出現在「我的收藏」，重新整理還在", async ({ page }) => {
  await page.goto("/tools");
  await expect(async () => {
    await page.getByRole("button", { name: "收藏日本消費稅" }).click();
    await expect(page.getByRole("heading", { name: /我的收藏/ })).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.reload();
  await expect(page.getByRole("heading", { name: /我的收藏/ })).toBeVisible();
  await page.getByRole("button", { name: "取消收藏日本消費稅" }).first().click();
  await expect(page.getByRole("heading", { name: /我的收藏/ })).toHaveCount(0);
});

test("元號換算：令和 8 年 = 西元 2026、民國 115", async ({ page }) => {
  await page.goto("/tools/era?sys=reiwa&n=8");
  await expect(page.getByText("2026 年", { exact: true })).toBeVisible();
  await expect(page.getByText("民國 115 年")).toBeVisible();
  await expect(page.getByText("丙午年・馬")).toBeVisible();
});

test("坪畳換算：6 畳（廣告標準）= 9.72㎡", async ({ page }) => {
  await page.goto("/tools/area?v=6&u=tatami&t=ad");
  await expect(page.getByText("9.72 ㎡")).toBeVisible();
});

test("航班時差：台北 10:00 起飛、飛 2 小時 50 分 → 日本 13:50", async ({ page }) => {
  await page.goto("/tools/flight-time?dep=2026-12-01T10:00&h=2&m=50");
  await expect(page.getByText("2026-12-01 13:50")).toBeVisible();
});

test("時間戳記：1700000000 = 台北 2023-11-15 06:13:20", async ({ page }) => {
  await page.goto("/tools/timestamp");
  const box = page.getByRole("textbox", { name: /貼上時間戳記/ });
  await expect(async () => {
    await box.fill("1700000000");
    await expect(page.getByText("2023-11-15 06:13:20")).toBeVisible({ timeout: 1000 });
  }).toPass();
});

test("工具頁最下面有「同類小工具」", async ({ page }) => {
  await page.goto("/tools/power-cost");
  await expect(page.getByRole("complementary", { name: "其他小工具" })).toBeVisible();
});
