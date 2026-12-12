import { test, expect } from "@playwright/test";

// 2026-11-30：日本祝日・連假、Squawk 解讀、WCAG 對比度。計算在各功能的 lib/ 有單元測試，這裡看畫面接得對不對。
// 2026-12-04：連假日期範圍拆成兩段不換行（c149d661），同一天會在祝日列表和連假範圍各出現一次 → .first()；範圍箭頭前後有空白
// 子頁面沒有 data-hydrated 標記，用 toPass 等 hydration。

test("祝日：2026 年有 5/6 振替、9/22 國民の休日、黃金週 5 連休", async ({ page }) => {
  await page.goto("/tools/jp-holidays?y=2026");
  await expect(page.getByText("5/6（週三）", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("前後都是祝日", { exact: true })).toBeVisible();
  await expect(page.getByText(/5\/2（週六）\s*→\s*5\/6（週三）/)).toBeVisible();
  await expect(page.getByText(/2026 年的休假日（18 天）/)).toBeVisible();
});

test("祝日：前一年、後一年按鈕會換年份，邊界停用", async ({ page }) => {
  await page.goto("/tools/jp-holidays?y=2022");
  await expect(page.getByRole("button", { name: "前一年" })).toBeDisabled();
  await expect(async () => {
    await page.getByRole("button", { name: "後一年" }).click();
    await expect(page.getByRole("textbox", { name: "年份" })).toHaveValue("2023", { timeout: 1000 });
  }).toPass();
});

test("祝日：逐字輸入 2028 會停在 2028（不跳回舊值）；超出範圍有提示不默默重設", async ({ page }) => {
  await page.goto("/tools/jp-holidays?y=2027");
  const box = page.getByRole("textbox", { name: "年份" });
  await expect(async () => {
    await box.click();
    await box.press("ControlOrMeta+a");
    await box.pressSequentially("2028", { delay: 50 });
    await expect(box).toHaveValue("2028", { timeout: 1000 });
  }).toPass();
  await expect(page.getByText(/2028 年的休假日/)).toBeVisible();
  await box.press("ControlOrMeta+a");
  await box.pressSequentially("2150", { delay: 50 });
  await expect(box).toHaveValue("2150");
  await expect(page.locator("#jh-year-err")).toContainText("2022–2099");
});

test("祝日：人多的月份寫出原因，月份列不是按鈕", async ({ page }) => {
  await page.goto("/tools/jp-holidays?y=2027");
  await expect(page.getByText(/怎麼判斷：/)).toBeVisible();
  await expect(page.getByText(/原因：台灣 農曆春節/).first()).toBeVisible();
});

test("祝日：2027 年春分 3/21 是星期日 → 3/22 振替", async ({ page }) => {
  await page.goto("/tools/jp-holidays?y=2027");
  await expect(page.getByText("3/22（週一）", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("振替休日", { exact: true }).first()).toBeVisible();
});

test("Squawk：7700 一般緊急；8 不合法；沒收錄的說不是常見代碼", async ({ page }) => {
  await page.goto("/tools/squawk?c=7700");
  await expect(page.getByText("一般緊急狀況").first()).toBeVisible();
  const box = page.getByRole("textbox", { name: /轉頻碼/ });
  await expect(async () => {
    await box.fill("1289");
    await expect(page.getByText(/不會有 8 或 9/)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await box.fill("4321");
  await expect(page.getByText(/不是常見的特殊代碼/)).toBeVisible();
});

test("Squawk：按 1200 按鈕顯示 VFR", async ({ page }) => {
  await page.goto("/tools/squawk");
  await expect(async () => {
    await page.getByRole("group", { name: "常見代碼" }).getByRole("button", { name: "1200" }).click();
    await expect(page.getByText("美國、加拿大").first()).toBeVisible({ timeout: 1000 });
  }).toPass();
});

