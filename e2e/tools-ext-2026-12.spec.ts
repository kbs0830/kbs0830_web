import { test, expect } from "@playwright/test";

// 2026-12-02 流量研究 #9／#11／#12：三個工具的延伸（電器清單、常見漢字查詢、台日連休對照）。邏輯在各功能的 lib/ 有單元測試，這裡看畫面接得對。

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

test("日文漢字：輸入日文新字體「発」也查得到；輸入「山」標台日同形、「貓」給「猫」、非日文漢字標沒收錄", async ({ page }) => {
  await page.goto("/tools/kanji-jp");
  const input = page.getByLabel("要查的字");
  await input.fill("発");
  await expect(page.getByText("出発", { exact: true })).toBeVisible();
  await input.fill("山");
  await expect(page.getByText(/台日同形/)).toBeVisible();
  await expect(page.getByText("サン・セン　やま")).toBeVisible();
  await input.fill("貓");
  await expect(page.getByText("ビョウ　ねこ")).toBeVisible();
  await expect(page.locator('[aria-live="polite"] span[lang="ja"]').first()).toHaveText("猫");
  await input.fill("龙");
  await expect(page.getByText(/沒收錄/)).toBeVisible();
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

test.describe("電器清單：手機 390px 的回饋（結果捲回來、不連動說明、資料來源在第一屏）", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("點下方的醫療設備：結果被捲回畫面內、是 status 區", async ({ page }) => {
    await page.goto("/tools/plug-check");
    await page.getByRole("button", { name: /醫療/ }).scrollIntoViewIfNeeded();
    const result = page.getByRole("status", { name: "判斷結果" });
    await page.getByRole("button", { name: /醫療/ }).click();
    await expect(result).toContainText("醫療");
    await expect(async () => {
      const box = (await result.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(844);
    }).toPass();
    await expect(result).toHaveAttribute("aria-live", "polite");
  });

  test("下方說明這段可選國家、跟上面不連動；資料來源在電器清單開頭", async ({ page }) => {
    await page.goto("/tools/plug-check");
    await expect(page.getByText("跟上面不連動")).toBeVisible();
    const src = page.getByTestId("plug-sources");
    await expect(src).toContainText("資料來源");
    await expect(src.getByRole("link").first()).toHaveAttribute("href", /meti\.go\.jp/);
    const y = (await src.boundingBox())!.y;
    expect(y).toBeLessThan(844);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(w).toBeLessThanOrEqual(390);
  });

  test("320px 沒有橫向捲動", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/tools/plug-check");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});
