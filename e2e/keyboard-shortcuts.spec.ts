import { test, expect, type Page } from "@playwright/test";
import { gotoReady } from "./helpers";

test("按 ? 呼出快捷鍵提示浮窗，再按一次或按 Escape 關閉", async ({ page }) => {
  await gotoReady(page, "/");

  await page.keyboard.press("?");
  await expect(page.getByText("Keyboard Shortcuts")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByText("Keyboard Shortcuts")).not.toBeVisible();
});

// 2026-12-08 首頁大改版第二輪：1 作品／2 自介／3 工具／4 記事／5 聯絡，跟區塊標題的編號 01～05 一樣（日文首頁沒有記事，聯絡是 4）
// 2026-12-14：桌機（lg 以上）多一個 02 Live，後面各加 1（1～6）；手機 #live 不顯示、不算號，照舊 1～5
const shownNumbers = (page: Page, ids: string[]) =>
  page.evaluate((ids) => ids.map((id) => [...document.querySelectorAll<HTMLElement>(`${id} p.font-mono`)].map((p) => p.innerText.match(/^(\d{2}) — /)?.[1]).find(Boolean) ?? ""), ids);

test("桌機：按 1～6 會捲動到對應 section（編號跟區塊標題一致，2 是 Live）", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoReady(page, "/");

  const order = ["#portfolio", "#live", "#about", "#tools", "#blog", "#contact"];
  await page.locator("#live p.font-mono").first().waitFor();
  expect(await shownNumbers(page, order)).toEqual(["01", "02", "03", "04", "05", "06"]);
  await page.keyboard.press("6");
  await expect(page.locator("#contact")).toBeInViewport();

  await page.keyboard.press("2");
  await expect(page.locator("#live")).toBeInViewport();

  await page.keyboard.press("3");
  await expect(page.locator("#about")).toBeInViewport();

  await page.keyboard.press("1");
  await expect(page.locator("#portfolio")).toBeInViewport();
});

test("手機：按 1～5（沒有 Live）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoReady(page, "/");

  const order = ["#portfolio", "#about", "#tools", "#blog", "#contact"];
  expect(await shownNumbers(page, order)).toEqual(["01", "02", "03", "04", "05"]);
  await page.keyboard.press("5");
  await expect(page.locator("#contact")).toBeInViewport();

  await page.keyboard.press("2");
  await expect(page.locator("#about")).toBeInViewport();

  await page.keyboard.press("1");
  await expect(page.locator("#portfolio")).toBeInViewport();
});

test("日文首頁：4 是連絡先（沒有記事）", async ({ page }) => {
  await gotoReady(page, "/ja");
  await page.keyboard.press("4");
  await expect(page.locator("#contact")).toBeInViewport();
});

test("首頁區塊順序：Hero → 作品 → 自介 → 工具 → 記事 → 聯絡（中英日，2026-12-08 第二輪）", async ({ page }) => {
  for (const [path, ids] of [
    ["/", ["top", "portfolio", "about", "tools", "blog", "contact"]],
    ["/en", ["top", "portfolio", "about", "tools", "blog", "contact"]],
    ["/ja", ["top", "portfolio", "about", "tools", "contact"]],
  ] as const) {
    await page.goto(path);
    const got = await page.locator("main > section").evaluateAll((els) => els.map((e) => e.id));
    expect(got, path).toEqual([...ids]);
  }
});

test("在輸入框內按 ? 不會觸發快捷鍵（isTyping 防呆）", async ({ page }) => {
  await gotoReady(page, "/");

  // 開啟終端機後輸入框會自動 focus，這時候按 ? 應該被 isTyping() 擋下，
  // 只會打進終端機輸入框，不會同時彈出 KeyboardShortcuts 的提示浮窗。
  await page.keyboard.press("`");
  await expect(page.locator('input[aria-label="終端機指令輸入"]')).toBeFocused();

  await page.keyboard.press("?");

  await expect(page.locator('input[aria-label="終端機指令輸入"]')).toHaveValue("?");
  await expect(page.getByText("Keyboard Shortcuts")).not.toBeVisible();
});
