import { expect, test } from "@playwright/test";

// 這些工具子頁沒有 data-hydrated 標記（見 sakura.spec），用 networkidle 當水合完成的近似；點擊相關的斷言再用 toPass 重試一次保險
const gotoReady = async (page: import("@playwright/test").Page, path: string) => {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
};

// 排序切換（2026-12-02，使用者：「你的小工具要是有排名你就要給他可以選由高到低之類的」）。
// 共用元件 SortControl／SortableList／SortableTable／useSortState：預設順序、按方向鈕反向、換欄位、網址帶排序可分享、手機 ≥44px。
const group = (page: import("@playwright/test").Page) => page.getByRole("group", { name: "排序" }).first();

test("櫻花：預設開花早→晚，按方向鈕變晚→早，網址帶 sort，重新載入維持", async ({ page }) => {
  await gotoReady(page, "/tools/sakura");
  const cities = page.locator("main section[aria-label] > ul > li h3");
  await expect(cities.first()).toHaveText("那霸（寒緋櫻）");
  await expect(async () => {
    await group(page).getByRole("button").click();
    await expect(cities.first()).toHaveText("札幌", { timeout: 1000 });
  }).toPass();
  await expect(page).toHaveURL(/sort=bloom\.desc/);
  await page.reload();
  await expect(cities.first()).toHaveText("札幌");
});

test("櫻花：用網址直接指定 ?sort=window.asc 就是那個排序", async ({ page }) => {
  await gotoReady(page, "/tools/sakura?sort=window.asc");
  await expect(group(page).getByRole("combobox")).toHaveValue("window");
  await expect(group(page).getByRole("button")).toContainText("短 → 長");
});

test("網址的排序參數亂填會忽略（用預設）", async ({ page }) => {
  await gotoReady(page, "/tools/sakura?sort=hack.up");
  await expect(group(page).getByRole("combobox")).toHaveValue("bloom");
  await expect(page.locator("main section[aria-label] > ul > li h3").first()).toHaveText("那霸（寒緋櫻）");
});

test("直飛日本：距離近→遠，反向後最遠的在前", async ({ page }) => {
  await gotoReady(page, "/tools/direct-flights-japan/khh");
  const first = page.locator("main section").first().locator("ul > li a").first();
  const before = await first.innerText();
  await expect(async () => {
    await group(page).getByRole("button").click();
    await expect(first).not.toHaveText(before, { timeout: 1000 });
  }).toPass();
});

test("機場到市區：總覽可依最快時間排序、換方向", async ({ page }) => {
  await gotoReady(page, "/tools/airport-to-city");
  const first = page.locator("main ul li a[href*='/tools/airport-to-city/']").first();
  const before = await first.innerText();
  await expect(async () => {
    await group(page).getByRole("button").click();
    await expect(first).not.toHaveText(before, { timeout: 1000 });
  }).toPass();
});

test("手機 390px：排序列的下拉跟按鈕都 ≥44px、不溢出", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoReady(page, "/tools/sakura"); // 滑雪頁在測試站不連 Open-Meteo（沒資料就沒排序列），改用靜態資料的櫻花頁
  const g = group(page);
  await expect(g).toBeVisible();
  for (const el of [g.getByRole("combobox"), g.getByRole("button")]) {
    const box = await el.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("英文頁：排序列用英文", async ({ page }) => {
  await gotoReady(page, "/en/tools/sakura");
  await expect(page.getByRole("group", { name: "Sort" }).first()).toBeVisible();
});
