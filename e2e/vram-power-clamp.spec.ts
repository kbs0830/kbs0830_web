import { test, expect } from "@playwright/test";

// 2026-12-13 麻糬稽核 A-10：電費輸入超出範圍要就地提示，結果不能出現負數、NaN、Infinity。
// 子頁面沒有 data-hydrated，用 toPass 等 hydration。

test("顯存／電費：每天 30 小時就地提示以 24 計算，結果不出現 NaN／Infinity", async ({ page }) => {
  await page.goto("/tools/vram");
  await page.getByRole("tab", { name: /電費/ }).click();
  const hours = page.getByLabel(/每天開幾小時/);
  await expect(async () => {
    await hours.fill("30");
    await expect(page.getByText("上限是 24，目前以 24 計算。")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.getByLabel(/平均耗電/).fill("99999999");
  const main = page.getByRole("main");
  await expect(main).not.toContainText(/NaN|Infinity|(?<!\d)-\d/);
  await hours.fill("");
  await expect(main).not.toContainText(/NaN|Infinity/);
});
