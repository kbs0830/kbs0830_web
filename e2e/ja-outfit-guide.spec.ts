import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ZH_ONLY_CHARS } from "../src/shared/i18n/zh-only-chars";
// 日本語版の天気ページに足した「気温別の服装」「衣替え」（2026-12-12）。工具頁は data-hydrated がないので page.goto。

const JA_PAGES = ["/ja/tools/tokyo-weather", "/ja/tools/okinawa-weather", "/ja/tools/nagoya-weather/12"];

for (const p of JA_PAGES) {
  test(`${p}：気温別の服装・衣替えがある（7 区間・12 か月・FAQ は閉じている）`, async ({ page }) => {
    await page.goto(p);
    const sec = page.locator("#ja-outfit-guide").locator("xpath=..");
    await expect(sec.getByRole("heading", { name: /気温別の服装/ })).toBeVisible();
    await expect(sec.getByRole("heading", { name: /衣替えはいつ/ })).toBeVisible();
    await expect(sec.locator("ol").first().locator("li")).toHaveCount(7);
    await expect(sec.locator("ol").nth(1).locator("li")).toHaveCount(12);
    // 強調された区間がひとつある（今日の最高気温／月の平均最高気温）
    await expect(sec.locator("ol").first().locator("li[aria-current]")).toHaveCount(1);
    for (const d of await sec.locator("details").all()) await expect(d).not.toHaveAttribute("open", "");
    expect(await sec.innerText()).not.toMatch(ZH_ONLY_CHARS);
  });

  test(`${p}：390px で横スクロールなし`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(p);
    await expect(page.locator("#ja-outfit-guide")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("中文・英語の城市頁に日本語専用の見出しは出ない", async ({ page }) => {
  for (const p of ["/tools/tokyo-weather", "/en/tools/tokyo-weather"]) {
    await page.goto(p);
    await expect(page.locator("#ja-outfit-guide")).toHaveCount(0);
  }
});

test("/ja/tools/tokyo-weather：axe（淺色）", async ({ page }) => {
  await page.goto("/ja/tools/tokyo-weather");
  const r = await new AxeBuilder({ page }).include("#ja-outfit-guide").analyze();
  expect(r.violations).toEqual([]);
});
