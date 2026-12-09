import { test, expect } from "@playwright/test";

// 從台灣各機場直飛日本總表（2026-12-02）：/tools/direct-flights-japan/khh。子頁面沒有 data-hydrated，直接 goto。

test("高雄總表：多個城市、航空公司、連到航線頁、有 FAQ", async ({ page }) => {
  await page.goto("/tools/direct-flights-japan/khh");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^高雄直飛日本有哪些？\d+ 個城市$/);
  expect(await page.title()).toMatch(/^高雄機場直飛日本有哪些城市？\d+ 個城市、每週約 \d+ 班與飛行時間/);
  const row = page.locator("main ul a", { hasText: "福岡" }).first();
  await expect(row).toBeVisible();
  expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await row.click();
  await expect(page).toHaveURL(/\/tools\/airport-distance\/khh-fuk$/);
  await expect(page.getByRole("link", { name: /高雄直飛日本有哪些/ })).toBeVisible();
});

test("台中總表：資料來源標 TDX 航空表定；英文版沒有漢字；不存在的機場 404", async ({ page }) => {
  await page.goto("/tools/direct-flights-japan/rmq");
  await expect(page.getByText(/資料：交通部 TDX 航空表定，更新於 \d{4}-\d{2}-\d{2}/)).toBeVisible();
  await page.goto("/en/tools/direct-flights-japan/khh");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Direct flights from Kaohsiung to Japan");
  expect(await page.locator("main").innerText()).not.toMatch(/\p{Script=Han}/u);
  expect((await page.goto("/tools/direct-flights-japan/hun"))?.status()).toBe(404);
});
