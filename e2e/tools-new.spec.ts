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
  await expect(page.getByRole("main").getByRole("link", { name: /日本換算：坪畳・元號/ })).toBeVisible();
  await box.fill("zzzz不存在");
  await expect(page.getByRole("status")).toContainText("沒有符合");
  await box.fill("");
  // 清掉後「常用」也回來了，同一個工具會出現兩次（常用＋分組）
  await expect(page.getByRole("main").getByRole("link", { name: /日幣換匯比價/ }).first()).toBeVisible();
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
  await page.goto("/tools/area?sys=reiwa&n=8#era");
  await expect(page.getByText("2026 年", { exact: true })).toBeVisible();
  await expect(page.getByText("民國 115 年")).toBeVisible();
  await expect(page.getByText("丙午年・馬")).toBeVisible();
});

test("坪畳換算：6 畳（廣告標準）= 9.72㎡", async ({ page }) => {
  await page.goto("/tools/area?v=6&u=tatami&t=ad");
  await expect(page.getByText("9.72 ㎡")).toBeVisible();
});

// 2026-11-30 航班時差併進機場距離頁的 #arrival：開舊網址，順便驗證 app/tools/flight-time/route.ts 把參數改成 t* 帶過去
test("航班時差：台北 10:00 起飛、飛 2 小時 50 分 → 日本 13:50", async ({ page }) => {
  await page.goto("/tools/flight-time?dep=2026-12-01T10:00&h=2&m=50");
  await expect(page).toHaveURL(/\/tools\/airport-distance\?.*tdep=2026-12-01T10%3A00.*#arrival$/);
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

test("/tools 搜尋：Enter 直接開第一個結果", async ({ page }) => {
  await page.goto("/tools");
  const box = page.getByRole("searchbox");
  await expect(async () => {
    await box.fill("畳");
    await box.press("Enter");
    await expect(page).toHaveURL(/\/tools\/area/, { timeout: 1500 });
  }).toPass();
});

test("坪畳換算：常用大小按鈕會帶入數字跟單位", async ({ page }) => {
  await page.goto("/tools/area");
  await expect(async () => {
    await page.getByRole("button", { name: "20坪" }).click();
    await expect(page.getByText("66.12 ㎡")).toBeVisible({ timeout: 1000 });
  }).toPass();
});

test("元號換算：近年對照點一格就帶入", async ({ page }) => {
  await page.goto("/tools/area#era");
  await expect(async () => {
    await page.getByRole("button", { name: /^2019/ }).click();
    await expect(page.getByText("令和元年 ／ 平成31年")).toBeVisible({ timeout: 1000 });
  }).toPass();
});

test("航班時差：日本 13:50 起飛飛 3 小時 → 台灣 15:50；對調成台灣起飛 → 日本 17:50", async ({ page }) => {
  await page.goto("/tools/flight-time?dep=2026-12-01T13:50&h=3&m=0&from=Asia/Tokyo&to=Asia/Taipei");
  // 時區參數變成 tfrom／tto，機場距離的 from／to 不受影響（預設 KHH → FUK）
  await expect(page.getByText(/KHH/).first()).toBeVisible();
  await expect(page.getByText("2026-12-01 15:50")).toBeVisible();
  await expect(async () => {
    await page.getByRole("button", { name: "對調起飛地跟降落地" }).click();
    await expect(page.getByText("2026-12-01 17:50")).toBeVisible({ timeout: 1000 });
  }).toPass();
});

// 2026-12-07：「同類小工具」那串卡片已拿掉（頁首「返回小工具」跟選單就能找別的工具）
test("工具頁尾沒有同類小工具卡片", async ({ page }) => {
  await page.goto("/tools/power-cost");
  await expect(page.getByRole("complementary", { name: "其他小工具" })).toHaveCount(0);
});
