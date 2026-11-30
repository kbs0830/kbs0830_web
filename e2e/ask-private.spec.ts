import { expect, test } from "@playwright/test";

// 私有文件問答示範（H8，2026-11-30）：真的模型不在 CI 跑，/api/chat/private 用假回應換掉，只驗頁面自己的邏輯：
// 範例文件、依據段落由瀏覽器用同一份切段標出、找不到時的說明、後端錯誤要顯示。後端的檢索與切段在單元測試。
const SAMPLE_BUTTON = "放入範例文件（虛構的咖啡豆店）";

async function fillSample(page: import("@playwright/test").Page) {
  const doc = page.getByLabel(/貼上一份文件/);
  // 按鈕在 hydration 之後才有反應：toPass 重試到文件真的被填進去
  await expect(async () => {
    await page.getByRole("button", { name: SAMPLE_BUTTON }).click();
    await expect(doc).toHaveValue(/星野咖啡豆店/, { timeout: 500 });
  }).toPass();
}

test("私有文件問答：範例文件、問答、依據段落是文件原文", async ({ page }) => {
  let body: { doc?: string; question?: string } = {};
  await page.route("**/api/chat/private", async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({ status: 200, headers: { "content-type": "text/plain; charset=utf-8", "x-passages": "[0]" }, body: "週日公休。" });
  });
  await page.goto("/ask/private");
  await expect(page.getByRole("button", { name: "問", exact: true })).toBeDisabled(); // 還沒貼文件、沒問題
  await fillSample(page);
  await page.getByRole("button", { name: "週日有營業嗎？" }).click();
  await expect(page.getByText("週日公休。")).toBeVisible();
  expect(body.question).toBe("週日有營業嗎？");
  expect(body.doc).toContain("星野咖啡豆店");
  // 依據段落是瀏覽器用同一份 chunkDocument 切出來的第 0 段，內容是文件原文
  await expect(page.getByText("依據的文件段落（1）")).toBeVisible();
  await expect(page.locator("ol li").first()).toContainText("星野咖啡豆店");
});

test("私有文件問答：一段都沒挑到時說明沒有呼叫模型；後端錯誤會顯示", async ({ page }) => {
  let mode: "none" | "error" = "none";
  await page.route("**/api/chat/private", async (route) => {
    if (mode === "error") return route.fulfill({ status: 429, json: { error: "問太多次了，休息一下再問" } });
    await route.fulfill({ status: 200, headers: { "content-type": "text/plain; charset=utf-8", "x-passages": "[]" }, body: "文件裡沒有找到跟這個問題有關的內容。" });
  });
  await page.goto("/ask/private");
  await fillSample(page);
  await page.getByRole("button", { name: "你們有賣咖啡機嗎？" }).click();
  await expect(page.getByText("文件裡沒有找到跟這個問題有關的內容。")).toBeVisible();
  await expect(page.getByText("沒有呼叫模型")).toBeVisible();
  await expect(page.getByText(/依據的文件段落/)).toHaveCount(0);

  mode = "error";
  await page.getByRole("button", { name: "週日有營業嗎？" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("問太多次了，休息一下再問");
});

test("私有文件問答：文件太長時不能送出、/ask 有連過來、進 sitemap", async ({ page, request }) => {
  await page.goto("/ask/private");
  const doc = page.getByLabel(/貼上一份文件/);
  await expect(async () => {
    await doc.fill("字".repeat(6001));
    await expect(page.getByText(/6,001/)).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.getByLabel(/問一個問題/).fill("隨便問");
  await expect(page.getByRole("button", { name: "問", exact: true })).toBeDisabled();

  await page.goto("/ask");
  await expect(page.getByRole("link", { name: "私有文件問答" })).toHaveAttribute("href", "/ask/private");
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/ask/private");
});
