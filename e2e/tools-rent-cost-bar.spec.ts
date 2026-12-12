import { expect, test } from "@playwright/test";
import { gotoIsland } from "./helpers";

// 租屋初期費用：手機底部合計條（2026-12-12）。改月租不用捲就看得到合計；明細進到畫面就收起來。
test.use({ viewport: { width: 390, height: 844 } });

for (const path of ["/tools/rent-cost", "/en/tools/rent-cost", "/ja/tools/rent-cost"]) {
  test(`${path}：合計條跟著輸入變、明細在畫面內就收起來`, async ({ page }) => {
    await gotoIsland(page, path, "main input");
    const bar = page.locator(".rent-bar");
    const total = page.getByTestId("rent-bar-total");
    await expect(bar).toHaveAttribute("data-rent-bar", "show");
    const before = await total.textContent();
    const rent = page.locator("input").first();
    await rent.fill("90000");
    await expect(total).not.toHaveText(before ?? "");
    // 合計條在畫面底部、沒有被捲動
    expect(await page.evaluate(() => scrollY)).toBe(0);
    // 滑入動畫 300ms，等位置穩定再量
    await expect.poll(async () => { const b = await bar.boundingBox(); return b ? Math.round(b.y + b.height) : 9999; }).toBeLessThanOrEqual(844);
    const btn = await bar.getByRole("button").boundingBox();
    expect(btn!.height).toBeGreaterThanOrEqual(44);
    // 點按鈕捲到明細，條收起來
    await bar.getByRole("button").click();
    await expect(bar).toHaveAttribute("data-rent-bar", "hide");
    await expect(page.locator("#rent-detail")).toBeInViewport();
    // 320px 不橫向溢出
    await page.setViewportSize({ width: 320, height: 640 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("桌機不顯示合計條", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoIsland(page, "/tools/rent-cost", "main input");
  await expect(page.locator(".rent-bar")).toBeHidden();
});
