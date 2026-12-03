import { test, expect } from "@playwright/test";

// 2026-11-30：高雄交通事故地圖（/tools/kaohsiung-accidents）。資料整理與篩選函式在 lib/accidents/model.test.ts，這裡看頁面接得對不對。
// 子頁面沒有 data-hydrated（只有首頁的 KeyboardShortcuts 會加），所以用 page.goto、不用 gotoReady。

test.describe("高雄交通事故地圖", () => {
  const errors: string[] = [];
  test.beforeEach(async ({ page }) => {
    errors.length = 0;
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("/tools/kaohsiung-accidents", { waitUntil: "networkidle" });
    await expect(page.locator("figure svg").first()).toBeVisible();
  });

  test("有標題、地圖、熱點排行、說明與顯名聲明，沒有 console 錯誤", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toContainText("高雄交通事故地圖");
    await expect(page.getByRole("img", { name: /熱點地圖/ })).toBeVisible();
    await expect(page.locator("ol li button")).toHaveCount(15);
    await expect(page.getByText("件數多≠危險")).toBeVisible();
    await expect(page.getByText(/政府資料開放授權條款/).first()).toBeVisible();
    await expect(page.getByText("座標不是每筆都能用")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("篩選：選年份、只看死亡事故，排行與數字會跟著變", async ({ page }) => {
    const first = () => page.locator("ol li button").first();
    const all = await first().innerText();
    await page.getByRole("group", { name: "年份" }).getByRole("button", { name: "2025", exact: true }).click();
    await expect(page.getByText(/排行 · 2025/)).toBeVisible();
    await page.getByRole("group", { name: "嚴重度" }).getByRole("button", { name: /只看死亡事故/ }).click();
    await expect(page.getByText(/排行 · 2025 · 死亡事故/)).toBeVisible();
    expect(await first().innerText()).not.toBe(all);
    // 死亡事故地圖用警示色的點
    await expect(page.locator("figure svg circle").first()).toBeVisible();
  });

  test("點排行的一列：地圖上標出那個位置、再點取消", async ({ page }) => {
    const row = page.locator("ol li button").first();
    await row.click();
    await expect(row).toHaveAttribute("aria-pressed", "true");
    await row.click();
    await expect(row).toHaveAttribute("aria-pressed", "false");
  });

  test("市區／全市切換不會讓地圖消失", async ({ page }) => {
    await page.getByRole("group", { name: "地圖範圍" }).getByRole("button", { name: /全市/ }).click();
    await expect(page.locator("figure svg path").first()).toBeVisible();
    await page.getByRole("group", { name: "地圖範圍" }).getByRole("button", { name: "市區" }).click();
    await expect(page.locator("figure svg circle").first()).toBeVisible();
  });

  test("手機寬度（390px）不會橫向捲動", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tools/kaohsiung-accidents", { waitUntil: "networkidle" });
    await expect(page.locator("figure svg").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test("事故資料檔只在這一頁載入（首頁、小工具清單都不抓）", async ({ page }) => {
  const loaded: string[] = [];
  page.on("response", (r) => loaded.push(r.url()));
  await page.goto("/tools", { waitUntil: "networkidle" });
  expect(loaded.some((u) => u.includes("/accidents/kaohsiung.json"))).toBe(false);
  await page.goto("/tools/open-data", { waitUntil: "networkidle" }); // 2026-12-03 起事故地圖收在「台灣開放資料」總覽裡
  expect(loaded.some((u) => u.includes("/accidents/kaohsiung.json"))).toBe(false);
  // 在 main 的分組清單裡找，理由見 air-travel-stats.spec.ts 同一條
  await expect(page.getByRole("main").locator('a[href="/tools/kaohsiung-accidents"]')).toBeVisible();
});
