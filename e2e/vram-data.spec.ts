import { test, expect } from "@playwright/test";

// 2026-12-13 麻糬審查 C-15：顯存估算的模型清單更新、第一屏標資料查證日、顯存多 4／32 GB、每個模型有出處。
// 子頁面沒有 data-hydrated，用 toPass 等 hydration。

test("顯存：第一屏有資料查證日、模型卡連結、32 GB 按鈕，選 32 GB 後結論換成更大的模型", async ({ page }) => {
  await page.goto("/tools/vram");
  const checked = page.getByTestId("vram-checked").first();
  await expect(checked).toContainText("資料查證日 2026-12-13");
  const box = await checked.boundingBox();
  expect(box!.y, "查證日在第一屏（390×844 以內）").toBeLessThan(844);
  const calc = page.getByRole("tabpanel").first();
  for (const gb of [4, 6, 8, 12, 16, 24, 32]) await expect(calc.getByRole("button", { name: `${gb} GB`, exact: true })).toBeVisible();
  const rows = calc.locator("tbody tr");
  await expect(rows).toHaveCount(9);
  for (const a of await rows.locator("td:first-child a").all()) await expect(a).toHaveAttribute("href", /^https:\/\/huggingface\.co\/[\w.-]+\/[\w.-]+$/);
  await expect(calc.getByText("Qwen2.5")).toHaveCount(0);
  const headline = calc.locator("p[aria-live=polite]");
  await expect(async () => {
    await calc.getByRole("button", { name: "32 GB", exact: true }).click();
    await expect(headline).toContainText("32 GB 顯存");
    await expect(page.getByTestId("vram-cards").first()).toContainText("RTX 5090");
  }).toPass();
});

test("顯存（英文）：有 Data checked 日期，整頁沒有漢字", async ({ page }) => {
  await page.goto("/en/tools/vram");
  await expect(page.getByTestId("vram-checked").first()).toContainText("Data checked 2026-12-13");
  await page.getByText("Sources & notes", { exact: true }).first().click();
  await expect(page.getByRole("link", { name: "config.json" }).first()).toBeVisible();
  const text = await page.getByRole("main").innerText();
  expect(text.match(/\p{Script=Han}/u), "英文頁不能有漢字").toBeNull();
});
