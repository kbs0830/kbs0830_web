import { expect, test } from "@playwright/test";

// 飛行紀錄海報產生器（TODO E8，2026-11-29）：貼航線 → 畫 SVG → 可下載。機場資料來自 /data/airports.json。
test("貼上航線會畫出海報、可下載 PNG／SVG，拼錯的代碼會提示", async ({ page }) => {
  await page.goto("/tools/flight-poster");
  const poster = page.getByRole("img", { name: /MY FLIGHTS/ });
  await expect(poster).toBeVisible({ timeout: 20_000 });
  await expect(poster).toHaveAttribute("aria-label", /6 個機場/);

  const [png] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "下載 PNG" }).click()]);
  expect(png.suggestedFilename()).toBe("flight-poster.png");
  const [svg] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "下載 SVG" }).click()]);
  expect(svg.suggestedFilename()).toBe("flight-poster.svg");

  await page.locator("#poster-routes").fill("TPE ZZZ\nTPE FUK");
  await expect(page.getByRole("status")).toContainText("ZZZ");
  await expect(page.getByRole("img", { name: /2 個機場/ })).toBeVisible();
});
