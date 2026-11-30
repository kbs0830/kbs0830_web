import { expect, test } from "@playwright/test";

// 家裡的維運看板（TODO T1，2026-11-30）：本機請求等於站長，打開要看到時鐘、數字格、告警區、全螢幕鈕；不進搜尋（noindex）。
test("/admin/wall 有時鐘、維運數字格、告警區、全螢幕鈕，而且 noindex", async ({ page }) => {
  // 看板 22:00～06:00（台灣）只留一個很暗的時鐘（防烙印），深夜跑測試會找不到數字格、axe 也會抓到那個刻意調暗的時鐘：時鐘固定在白天（2026-11-30）
  await page.clock.setFixedTime(new Date("2026-11-30T14:00:00+08:00"));
  await page.goto("/admin/wall");
  await expect(page.getByText(/^\d{2}:\d{2}$/).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("今天訪客")).toBeVisible();
  await expect(page.getByText("最近的告警 · ALERTS")).toBeVisible();
  await expect(page.getByRole("button", { name: "全螢幕" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});
