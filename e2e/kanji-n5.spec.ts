import { expect, test } from "@playwright/test";

// N5 漢字卡片（TODO J8，2026-11-29）：今日の漢字、小測驗、標記「會了」存在 localStorage。
test("今日の漢字能翻、小測驗跑完 10 題、標記會了重新整理還在", async ({ page }) => {
  await page.goto("/tools/kanji-n5");

  // 今日の漢字：按字才看得到讀音
  const card = page.getByRole("button", { name: /按一下看讀音和意思/ });
  await expect(card).toBeVisible({ timeout: 15_000 });
  await card.click();
  await expect(page.getByText("音読み")).toBeVisible();

  // 小測驗：10 題，每題選一個、按下一題
  await page.getByRole("button", { name: /開始 10 題/ }).click();
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`第 ${i + 1} / 10 題`)).toBeVisible();
    await page.getByRole("listitem").filter({ has: page.locator("button:not([disabled])") }).first().getByRole("button").click();
    await page.getByRole("button", { name: i === 9 ? "看成績" : "下一題" }).click();
  }
  await expect(page.getByText(/\d+ \/ 10 題答對/)).toBeVisible();

  // 標記「會了」：重新整理還在
  const first = page.locator("section[aria-labelledby='n5-all'] button[aria-pressed]").first();
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.locator("section[aria-labelledby='n5-all'] button[aria-pressed='true']")).toHaveCount(1);
});
