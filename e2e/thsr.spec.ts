import { test, expect, type Page } from "@playwright/test";

// 2026-12-02：高鐵待避（/tools/thsr-overtaking）與高鐵車次編號（/tools/thsr-train-numbers），中英。
// 演算法與規律在 lib/thsr/*.test.ts 驗證，這裡看頁面接得對：選車次出結果、點超車班次跳過去、輸入車次出解讀、手機不橫向捲動。
// 子頁面沒有 data-hydrated，用 networkidle 等 hydration。

const tools = (page: Page, goto: string) => page.goto(goto, { waitUntil: "networkidle" });

test.describe("高鐵待避", () => {
  test("中文：標題、預設車次有待避站、切換方向、資料日期與出處、FAQ", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await tools(page, "/tools/thsr-overtaking");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("高鐵待避");
    await expect(page.getByText(/共被超過 \d+ 次/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "最常待避的站" })).toBeVisible();
    await page.getByRole("button", { name: /北上/ }).click();
    await expect(page.locator("#ot-train")).toHaveValue(/^\d*[02468]$/);
    await expect(page.getByText(/起適用/).first()).toBeVisible();
    await expect(page.locator("#tool-faq-title")).toBeVisible();
    expect((await page.content()).match(/"@type":"FAQPage"/g)).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test("點「被這幾班超過」的車次會跳到那一班", async ({ page }) => {
    await tools(page, "/tools/thsr-overtaking");
    const before = await page.locator("#ot-train").inputValue();
    await page.getByText("被這幾班超過：").first().locator("xpath=following-sibling::div[1]//button").first().click();
    await expect(page.locator("#ot-train")).not.toHaveValue(before);
  });

  test("英文頁：沒有漢字、有英文標題", async ({ page }) => {
    await tools(page, "/en/tools/thsr-overtaking");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("THSR");
    const main = await page.locator("main").innerText();
    expect(main).not.toMatch(/[㐀-鿿]/);
    await expect(page.getByRole("heading", { name: "Stations where trains wait most often" })).toBeVisible();
  });

  test("手機 390px 不橫向捲動，車次選單在第一屏", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await tools(page, "/tools/thsr-overtaking");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const box = await page.locator("#ot-train").boundingBox();
    expect(box!.y + box!.height).toBeLessThan(844);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe("高鐵車次編號", () => {
  test("中文：輸入 803 看到南下、停 12 站；輸入 1202 看到限定星期；不存在的車次只判方向", async ({ page }) => {
    await tools(page, "/tools/thsr-train-numbers");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("高鐵車次編號的秘密");
    const out = page.locator("#tn-out");
    await expect(out).toContainText("南下");
    await expect(out).toContainText("停 12 站");
    await page.locator("#tn-in").fill("1202");
    await expect(out).toContainText("只在星期");
    await page.locator("#tn-in").fill("9998");
    await expect(out).toContainText("沒有這個車次");
    await expect(out).toContainText("雙數");
    await page.locator("#tn-in").fill("");
    await expect(out).toContainText("請輸入");
    await expect(page.locator("main b", { hasText: "單數南下、雙數北上。" })).toBeVisible();
    await expect(page.locator("#tool-faq-title")).toBeVisible();
  });

  test("英文頁：沒有漢字", async ({ page }) => {
    await tools(page, "/en/tools/thsr-train-numbers");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("THSR train number");
    expect(await page.locator("main").innerText()).not.toMatch(/[㐀-鿿]/);
    await expect(page.locator("#tn-out")).toContainText("Southbound");
  });

  test("手機 390px 不橫向捲動，輸入框在第一屏", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await tools(page, "/tools/thsr-train-numbers");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const box = await page.locator("#tn-in").boundingBox();
    expect(box!.y + box!.height).toBeLessThan(844);
  });
});

test("兩個高鐵工具列在小工具清單裡", async ({ page }) => {
  await page.goto("/tools");
  const list = page.locator("main [data-tools-list]");
  await expect(list.getByRole("link", { name: "高鐵待避", exact: true })).toBeVisible();
  await expect(list.getByRole("link", { name: "高鐵車次編號", exact: true })).toBeVisible();
});
