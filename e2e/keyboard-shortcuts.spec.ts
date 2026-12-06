import { test, expect } from "@playwright/test";
import { gotoReady } from "./helpers";

test("按 ? 呼出快捷鍵提示浮窗，再按一次或按 Escape 關閉", async ({ page }) => {
  await gotoReady(page, "/");

  await page.keyboard.press("?");
  await expect(page.getByText("Keyboard Shortcuts")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByText("Keyboard Shortcuts")).not.toBeVisible();
});

// 2026-12-07 首頁區塊重排（第二批 #1，B1 時 1 是工具）：1 作品／2 工具／3 自介／4 記事／5 聯絡，跟區塊標題的編號 01～05 一樣（日文首頁沒有記事，聯絡是 4）
test("按 1～5 會捲動到對應 section（編號跟區塊標題一致）", async ({ page }) => {
  await gotoReady(page, "/");

  const order = ["#portfolio", "#tools", "#about", "#blog", "#contact"];
  for (const [i, id] of order.entries()) {
    await expect(page.locator(id).locator("p", { hasText: new RegExp(`^0${i + 1} — `) }).first()).toBeAttached();
  }
  await page.keyboard.press("5");
  await expect(page.locator("#contact")).toBeInViewport();

  await page.keyboard.press("3");
  await expect(page.locator("#about")).toBeInViewport();

  await page.keyboard.press("2");
  await expect(page.locator("#tools")).toBeInViewport();

  await page.keyboard.press("1");
  await expect(page.locator("#portfolio")).toBeInViewport();
});

test("日文首頁：4 是連絡先（沒有記事）", async ({ page }) => {
  await gotoReady(page, "/ja");
  await page.keyboard.press("4");
  await expect(page.locator("#contact")).toBeInViewport();
});

test("首頁區塊順序：Hero → 精選作品 → 工具 → 精簡自介 → 記事 → 聯絡（中英日）", async ({ page }) => {
  for (const [path, ids] of [
    ["/", ["top", "portfolio", "tools", "about", "blog", "contact"]],
    ["/en", ["top", "portfolio", "tools", "about", "blog", "contact"]],
    ["/ja", ["top", "portfolio", "tools", "about", "contact"]],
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
