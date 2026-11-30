import { test, expect } from "@playwright/test";

// 2026-11-30：日本祝日・連假、Squawk 解讀、WCAG 對比度。計算在 lib/tools/ 有單元測試，這裡看畫面接得對不對。
// 子頁面沒有 data-hydrated 標記，用 toPass 等 hydration。

test("祝日：2026 年有 5/6 振替、9/22 國民の休日、黃金週 5 連休", async ({ page }) => {
  await page.goto("/tools/jp-holidays?y=2026");
  await expect(page.getByText("5/6（週三）", { exact: true })).toBeVisible();
  await expect(page.getByText("前後都是祝日", { exact: true })).toBeVisible();
  await expect(page.getByText("5/2（週六）→ 5/6（週三）")).toBeVisible();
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

test("祝日：2027 年春分 3/21 是星期日 → 3/22 振替", async ({ page }) => {
  await page.goto("/tools/jp-holidays?y=2027");
  await expect(page.getByText("3/22（週一）", { exact: true })).toBeVisible();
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

test("對比度：黑白 21.00、#777 白底不過 AA 且建議色按了會套用", async ({ page }) => {
  await page.goto("/tools/contrast?fg=000000&bg=ffffff");
  await expect(page.getByText("21.00 :")).toBeVisible();
  await page.goto("/tools/contrast?fg=777777&bg=ffffff");
  await expect(page.getByText("4.47 :")).toBeVisible();
  // #777 白底 4.478：一般文字 AA、AAA 跟大字 AAA 三項不過（大字 AA 3、介面元件 3 過）
  await expect(page.getByText("✕ 不過")).toHaveCount(3);
  await expect(async () => {
    await page.getByRole("button", { name: /到 AA 4\.5/ }).click();
    await expect(page.getByText("✕ 不過")).toHaveCount(1, { timeout: 1000 }); // 套用建議色後只剩一般文字 AAA（需要 7）不過
  }).toPass();
});

test("對比度：壞顏色有提示、對調鈕會換位置", async ({ page }) => {
  await page.goto("/tools/contrast?fg=2d5a8e&bg=fafaf8");
  const fg = page.getByRole("textbox", { name: "文字（前景）色", exact: true });
  await expect(async () => {
    await fg.fill("不是顏色");
    await expect(page.getByText(/看不懂這個顏色/)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await fg.fill("#112233");
  await page.getByRole("button", { name: "對調前景跟背景" }).click();
  await expect(page.getByRole("textbox", { name: "背景色", exact: true })).toHaveValue("#112233");
});
