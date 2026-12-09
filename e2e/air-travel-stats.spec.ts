import { test, expect } from "@playwright/test";

// 2026-11-30：台日航空旅客統計（/tools/air-travel-stats）。子頁面沒有 data-hydrated（只有首頁的 KeyboardShortcuts 會加），所以用 page.goto、不用 gotoReady；
// 這頁是純靜態 SVG、沒有 client 互動，不需要等 hydration。資料整理跟計算在 features/air-travel-stats/lib/aviation-stats.test.ts，這裡看頁面接得對不對。

test("台日航空旅客統計：兩張圖、逐年表、各機場表、資料出處都在", async ({ page }) => {
  await page.goto("/tools/air-travel-stats");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("台日航空旅客統計");
  await expect(page.getByRole("img", { name: /每月訪日台灣旅客人數/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /2019 年為 100 的指數/ })).toBeVisible();
  // 逐年表 2016～2025 共 10 列、各機場表有桃園與高雄
  await expect(page.getByRole("row", { name: /^2019 / })).toBeVisible();
  await expect(page.getByRole("cell", { name: "高雄國際機場" })).toBeVisible();
  await page.locator("details[data-tool-footer] > summary").first().click(); // 出處在預設收合的 <ToolNote>（6d729186 起）：先展開
  // 出處（授權要求顯名）
  await expect(page.getByText(/出典：日本政府観光局/)).toBeVisible();
  await expect(page.getByText(/政府資料開放授權條款/).first()).toBeVisible();
});

test("台日航空旅客統計：手機寬度（390px）不會橫向捲動", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/air-travel-stats");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("台日航空旅客統計：列在小工具清單裡", async ({ page }) => {
  // 2026-12-03 包 B：總覽入口拆掉，直接列在 /tools 的「台灣資料地圖」組（主題頁 /tools/open-data 也照樣列）
  await page.goto("/tools/open-data");
  await expect(page.getByRole("main").locator('a[href="/tools/air-travel-stats"]')).toBeVisible();
  await page.goto("/tools");
  // 在 main 的分組清單裡找（2026-12-01 首頁樣式工人：exact 會對到收起的右上角選單；/tools 改版：「常用」會有同名連結，所以限定 [data-tools-list]）。
  // 改版後連結文字只有工具名（英文名、說明在連結外面），可以用 exact
  await expect(page.getByRole("main").locator('a[href="/tools/air-travel-stats"]')).toBeVisible();
});
