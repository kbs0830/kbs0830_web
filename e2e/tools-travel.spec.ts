import { test, expect } from "@playwright/test";

// 2026-11-30：日本退稅試算、出國電器相容檢查、日圓速算卡。網址帶參數的算法都在 lib/tools/ 有單元測試，這裡看畫面接得對不對。

test("退稅試算：2026-11-01 買含稅 ¥11,000 → 達標、退 ¥1,000、期限 2027-01-30", async ({ page }) => {
  await page.goto("/tools/tax-free?yen=11000&mode=incl&rate=10&date=2026-11-01");
  await expect(page.getByText(/達到免稅門檻/)).toBeVisible();
  await expect(page.getByText("2027-01-30")).toBeVisible();
  await expect(page.getByText("¥1,000", { exact: true }).locator("visible=true").first()).toBeVisible();
});

test("退稅試算：含稅 ¥5,000（稅抜 4,546）還沒達到門檻", async ({ page }) => {
  await page.goto("/tools/tax-free?yen=5000&mode=incl&rate=10&date=2026-11-01");
  await expect(page.getByText(/還沒達到免稅門檻/)).toBeVisible();
});

test("退稅試算：多筆加總——兩筆含稅 ¥3,000 各自不夠、合計達標，可加減列", async ({ page }) => {
  await page.goto("/tools/tax-free?yen=3000&mode=incl&date=2026-11-01");
  await expect(page.getByText(/還沒達到免稅門檻/)).toBeVisible();
  await page.getByRole("button", { name: "＋ 加一筆" }).click();
  await page.getByRole("textbox", { name: "第 2 筆金額" }).fill("3000");
  await expect(page.getByText(/達到免稅門檻：預計可退 ¥544/)).toBeVisible();
  await page.getByRole("button", { name: "刪除第 2 筆" }).click();
  await expect(page.getByText(/還沒達到免稅門檻/)).toBeVisible();
});

test("退稅試算：舊制日期會提醒流程不適用", async ({ page }) => {
  await page.goto("/tools/tax-free?yen=11000&date=2026-10-31");
  // 只找結果那句：頁面下方的規則說明也有「舊制」兩字，用 /舊制/ 會找到兩個（strict mode 失敗，2026-11-30）
  await expect(page.getByText(/購買日早於 2026-11-01/)).toBeVisible();
});

test("電器相容：110V 電器到西日本 → 注意、功率約 83%", async ({ page }) => {
  await page.goto("/tools/plug-check?to=jp-west&v=110&hz=both&plug=A");
  // 只找結果那句：下方說明也寫了「約 83%」，/約 83%/ 會找到兩個（時好時壞，2026-11-30）
  await expect(page.getByText(/功率會變成約 83%/)).toBeVisible();
  await expect(page.getByText(/能用，但有要注意/)).toBeVisible();
});

test("電器相容：110V 電器到韓國 → 不行", async ({ page }) => {
  await page.goto("/tools/plug-check?to=kr&v=110&hz=both&plug=A");
  await expect(page.getByText(/有一項不行/)).toBeVisible();
});

test("電器相容：切換選項會即時重算", async ({ page }) => {
  await page.goto("/tools/plug-check?to=jp-west&v=wide&hz=both&plug=A");
  await expect(page.getByText(/三項都可以/)).toBeVisible();
  await expect(async () => {
    await page.getByLabel("要去（插座在）").selectOption("uk");
    await expect(page.getByText(/有一項不行/)).toBeVisible({ timeout: 1000 });
  }).toPass();
});

test("日圓速算卡：有圖卡跟下載鈕（或讀不到牌價時的提示）", async ({ page }) => {
  await page.goto("/tools/yen-card");
  await expect(page.getByRole("img", { name: /日圓速算卡/ }).or(page.getByText(/目前讀不到銀行牌價/))).toBeVisible({ timeout: 20_000 });
});
