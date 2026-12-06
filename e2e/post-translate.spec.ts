import { expect, test } from "@playwright/test";

// 文章的瀏覽器內建翻譯（Q15，2026-11-29）：真的 Translator 要瀏覽器下載模型、CI 沒有，所以用假的換掉，
// 只驗我們自己的邏輯：只翻文字節點、程式碼區塊不動、翻完可以還原、查詢不回應時不會永遠卡住。
const FAKE = `
  self.Translator = {
    availability: async () => "available",
    create: async ({ targetLanguage }) => ({ translate: async (t) => "[" + targetLanguage + "]" + t, destroy() {} }),
  };
`;
const POST = "/blog/task-scheduler-72-hours";

test("翻譯：文字加上假的前綴、程式碼不動、顯示原文可還原", async ({ page }) => {
  await page.addInitScript(FAKE);
  await page.goto(POST);
  const article = page.locator("article.blog-article");
  const firstP = article.locator("p").first();
  const original = (await firstP.textContent()) ?? "";
  const codeBefore = (await article.locator("pre").first().textContent()) ?? "";

  await page.getByRole("button", { name: "日本語" }).click();
  await expect(page.getByRole("button", { name: "顯示原文" })).toBeVisible();
  await expect(firstP).toContainText("[ja]");
  await expect(article).toHaveAttribute("lang", "ja");
  expect(await article.locator("pre").first().textContent()).toBe(codeBefore);

  await page.getByRole("button", { name: "顯示原文" }).click();
  await expect(firstP).toHaveText(original);
  await expect(article).not.toHaveAttribute("lang", /./);
});

test("翻譯：沒有 Translator 的瀏覽器不顯示按鈕", async ({ page }) => {
  await page.addInitScript("delete self.Translator;");
  await page.goto(POST);
  await expect(page.locator("article.blog-article")).toBeVisible();
  await expect(page.getByRole("button", { name: "日本語" })).toHaveCount(0);
});

test("翻譯：查詢一直不回應時 8 秒內顯示失敗，不會卡在準備中", async ({ page }) => {
  await page.addInitScript(`self.Translator = { availability: () => new Promise(() => {}), create: async () => { throw new Error("no"); } };`);
  await page.goto(POST);
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("status")).toContainText("沒翻成", { timeout: 12_000 });
  await expect(page.getByRole("button", { name: "English" })).toBeEnabled();
});

test("相關文章：語意最像的排前面（related.json）", async ({ page }) => {
  await page.goto("/blog/axe-opacity-contrast");
  const links = page.locator("section", { hasText: "相關文章" }).locator("a[href^='/blog/']");
  await expect(links.first()).toHaveAttribute("href", "/blog/lighthouse-wcag-contrast");
  await expect(links).toHaveCount(2); // 2026-12-07 使用者：推薦只留 1～2 個，文章末尾相關文章最多 2 篇
});
