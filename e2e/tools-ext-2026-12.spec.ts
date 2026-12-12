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

  test("下方說明改欄位會換成這裡的結論；資料來源在電器清單開頭", async ({ page }) => {
    await page.goto("/tools/plug-check");
    await expect(page.getByText(/同一時間只有一個結論/)).toBeVisible();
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

// A-12：電器快速答案與自訂判斷同一時間只有一個結論；URL、按鈕選取狀態、結論三者一致
test.describe("電器相容：單一結論（A-12）", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("切換輸入時不會同時出現兩種結論，URL 與選取狀態跟著走，重新整理可還原", async ({ page }) => {
    await page.goto("/tools/plug-check");
    const quick = page.getByRole("status", { name: "判斷結果" });
    const custom = page.getByTestId("plug-custom-result");
    const medical = page.getByRole("button", { name: /醫療/ });
    // 預設：只有電器快速答案
    await expect(quick).toContainText("吹風機");
    await expect(custom.getByText(/三項都可以|能用，但有要注意|有一項不行/)).toHaveCount(0);
    // 點醫療設備：快速答案換成醫療、按鈕亮、網址 a=medical
    await medical.click();
    await expect(quick).toContainText("醫療");
    await expect(medical).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/a=medical/);
    // 改目的地：自訂結論出現，快速答案收起、按鈕不再亮、網址換成 to=kr 且沒有 a=
    await page.getByLabel("要去（插座在）").selectOption("kr");
    await expect(custom.getByText(/有一項不行/)).toBeVisible();
    await expect(page.getByTestId("plug-custom-note")).toContainText("韓國");
    await expect(quick).not.toContainText("醫療");
    await expect(medical).toHaveAttribute("aria-pressed", "false");
    await expect(page).toHaveURL(/to=kr/);
    expect(page.url()).not.toMatch(/[?&]a=/);
    // 任何時刻畫面上只有一個結論句
    await expect(page.getByText(/三項都可以|能用，但有要注意|有一項不行/)).toHaveCount(1);
    // 重新整理還原成自訂結論
    await page.reload();
    await expect(page.getByLabel("要去（插座在）")).toHaveValue("kr");
    await expect(custom.getByText(/有一項不行/)).toBeVisible();
    await expect(page.getByTestId("plug-custom-note")).toBeVisible();
    // 再點電器：回到快速答案，自訂結論收起
    await medical.click();
    await expect(quick).toContainText("醫療");
    await expect(custom.getByText(/有一項不行/)).toHaveCount(0);
    await expect(page).toHaveURL(/a=medical/);
    await page.reload();
    await expect(medical).toHaveAttribute("aria-pressed", "true");
  });
});
