import { test, expect } from "@playwright/test";

// 2026-11-30：Cron 解讀、Base64／URL／JWT、Tunnel 設定檢查。計算邏輯在 features/timestamp、features/csp 的 lib/ 有單元測試，這裡看畫面接得對不對。
// 子頁面沒有 data-hydrated 標記，用 toPass 等 hydration。

test("Cron：網址帶表達式 → 白話＋5 次執行時間", async ({ page }) => {
  await page.goto("/tools/cron?e=0+9+*+*+1-5&tz=Asia%2FTaipei");
  await expect(page.getByText("週一至五 09:00")).toBeVisible();
  await expect(page.getByRole("list").filter({ hasText: /09:00/ }).getByRole("listitem")).toHaveCount(5, { timeout: 10_000 });
});

test("Cron：壞的表達式有中文錯誤、範例按鈕可以點", async ({ page }) => {
  await page.goto("/tools/cron");
  const box = page.getByRole("textbox", { name: /Cron 表達式/ });
  await expect(async () => {
    await box.fill("60 * * * *");
    await expect(page.getByText(/超出範圍/)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.getByRole("button", { name: "每天凌晨 2:30" }).click();
  await expect(page.getByText("每天 02:30")).toBeVisible();
});

test("Base64：中文編碼 5L2g5aW9、解碼回來", async ({ page }) => {
  await page.goto("/tools/encode");
  const input = page.getByRole("textbox", { name: "要編碼的文字" });
  await expect(async () => {
    await input.fill("你好");
    await expect(page.getByText("5L2g5aW9")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.getByRole("button", { name: "解碼", exact: true }).click();
  await page.getByRole("textbox", { name: "要解碼的字串" }).fill("5L2g5aW9");
  await expect(page.locator("pre").filter({ hasText: "你好" })).toBeVisible();
});

test("JWT：範例 token 顯示已過期、payload、台北時間", async ({ page }) => {
  await page.goto("/tools/encode?tab=jwt");
  await expect(async () => {
    await page.getByRole("button", { name: "放範例" }).click();
    await expect(page.getByText("已過期")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(page.locator("pre").filter({ hasText: '"sub": "demo"' })).toBeVisible();
  await expect(page.getByText("2023-11-15 07:13:20（台北）")).toBeVisible();
  await expect(page.getByText(/沒有驗證簽章/)).toBeVisible();
});

test("Tunnel 設定檢查：範例有「萬用字元可能先接走」的提醒、沒有錯誤；拿掉 catch-all 變錯誤", async ({ page }) => {
  await page.goto("/tools/tunnel-config");
  await expect(page.getByText(/沒有錯誤，1 個提醒/)).toBeVisible();
  const box = page.getByRole("textbox", { name: /貼上 config.yml/ });
  await expect(async () => {
    await box.fill("ingress:\n  - hostname: a.example.com\n    service: http://localhost:3000\n");
    await expect(page.getByText(/不是 catch-all/)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(page.getByText(/1 個錯誤/)).toBeVisible();
});

test("Tunnel 設定檢查頁最下面連到相關文章", async ({ page }) => {
  await page.goto("/tools/tunnel-config");
  await expect(page.getByRole("link", { name: /網站斷了 4 天沒人發現/ }).first()).toBeVisible();
});
