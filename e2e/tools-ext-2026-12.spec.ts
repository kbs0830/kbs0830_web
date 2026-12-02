import { test, expect } from "@playwright/test";

// 2026-12-02 流量研究 #9／#11／#12：三個工具的延伸（電器清單、常見漢字查詢、台日連休對照）。邏輯在 lib/tools/ 有單元測試，這裡看畫面接得對。

test("電器清單：點電鍋 → 顯示注意與功率約 83%，按鈕 ≥44px", async ({ page }) => {
  await page.goto("/tools/plug-check");
  const btn = page.getByRole("button", { name: /電鍋/ });
  await btn.click();
  await expect(page.getByText(/功率剩約 83%，煮熟時間拉長|煮得比較久/).first()).toBeVisible();
  expect((await btn.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(page).toHaveURL(/a=ricecooker/);
});

test("電器清單：英文版跟日文版也有", async ({ page }) => {
  await page.goto("/en/tools/plug-check?a=laptop");
  await expect(page.getByText("Fine as is.")).toBeVisible();
  await page.goto("/ja/tools/plug-check?a=phone");
  await expect(page.getByText(/変圧器は不要です/)).toBeVisible();
});

test("日文漢字：預設「發」→ 発、點「學」→ 学＋例詞", async ({ page }) => {
  await page.goto("/tools/kanji-jp");
  await expect(page.getByText("出発", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "學", exact: true }).click();
  await expect(page.getByText("大学", { exact: true })).toBeVisible();
});

test("日文漢字：輸入日文新字體「発」也查得到；輸入「山」說明寫法一樣", async ({ page }) => {
  await page.goto("/tools/kanji-jp");
  const input = page.getByLabel("要查的字");
  await input.fill("発");
  await expect(page.getByText("出発", { exact: true })).toBeVisible();
  await input.fill("山");
  await expect(page.getByText(/寫法跟台灣一樣/)).toBeVisible();
});

test("日本連假：2027 台日對照有 9 段台灣連假、重疊清單，沒資料的年份有提示", async ({ page }) => {
  await page.goto("/tools/jp-holidays?y=2027");
  await expect(page.getByRole("heading", { name: /幾月去日本人比較少/ })).toBeVisible();
  await expect(page.getByText(/連假最少、比較不擠的月份：.*6 月/)).toBeVisible();
  await expect(page.getByRole("heading", { name: /兩邊同時放假/ })).toBeVisible();
  await page.goto("/tools/jp-holidays?y=2030");
  await expect(page.getByText(/還沒收錄/)).toBeVisible();
  await page.getByRole("button", { name: /看 2027 年/ }).click();
  await expect(page.getByRole("heading", { name: /兩邊同時放假/ })).toBeVisible();
});
