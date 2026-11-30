import { expect, test } from "@playwright/test";

// 家裡的維運看板（TODO T1，2026-11-30）：本機請求等於站長，打開要看到時鐘、數字格、告警區、全螢幕鈕；不進搜尋（noindex）。
test("/admin/wall 有時鐘、維運數字格、告警區、全螢幕鈕，而且 noindex", async ({ page }) => {
  await page.goto("/admin/wall");
  await expect(page.getByText(/^\d{2}:\d{2}$/).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("今天訪客")).toBeVisible();
  await expect(page.getByText("最近的告警 · Alerts")).toBeVisible();
  await expect(page.getByRole("button", { name: "全螢幕" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});
