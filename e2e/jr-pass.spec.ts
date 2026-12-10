import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { gotoIsland } from "./helpers";

// JR Pass 划算計算機（2026-12-09）：/tools/jr-pass。
// 金額怎麼算在 src/features/jr-pass/lib/calc.test.ts 驗；這裡看畫面：預設行程第一屏就有結論、按常見行程／+−／天數／のぞみ 結果即時變、網址可分享、
// 規則說明收合、官方出處、手機 390 不溢出、axe（淺色、深色）。
// 工具頁沒有 data-hydrated（gotoReady 只等得到首頁），用 gotoIsland 等常見行程按鈕被 React 接管再點

const verdict = (page: Page) => page.getByTestId("jp-verdict");
const ready = (page: Page, path: string) => gotoIsland(page, path, '[data-testid="jp-presets"] button');

test("預設行程（福岡→廣島→大阪→京都→東京）：第一屏就是白話結論，單買最便宜", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/jr-pass");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("JR Pass 划算計算機");
  await expect(verdict(page)).toHaveText("你的行程單買便宜 14,670 日圓，不建議買全國 JR Pass。地區券也沒有比較省（山陽山陰券合計多 1,840 日圓）。");
  await expect(verdict(page)).toBeInViewport();
  await expect(page.getByTestId("jp-bar-single")).toHaveAttribute("data-best", "true");
  await expect(page.getByTestId("jp-bar-single")).toContainText("35,330 日圓");
  await expect(page.getByTestId("jp-bar-jrp")).toContainText("50,000 日圓");
  await expect(page.getByTestId("jp-bar-regional")).toContainText("山陽山陰券 7 日 23,000 日圓");
});

test("按常見行程、のぞみ、天數、+−：結果即時變，網址帶著選項", async ({ page }) => {
  await ready(page, "/tools/jr-pass");
  await page.getByRole("button", { name: /博多出發：長崎、熊本、由布院/ }).click();
  await expect(verdict(page)).toHaveText("買北九州券（5 日）最划算：比單買省 19,920 日圓，比全國 JR Pass 省 33,000 日圓。");
  await expect(page).toHaveURL(/s=hakata-nagasaki\.2,hakata-kumamoto\.2,hakata-yufuin\.2&d=5/);

  // のぞみ・みずほ：博多～熊本みずほ 2 張 × 2,890
  await page.getByRole("checkbox", { name: /也要坐のぞみ・みずほ/ }).check();
  await expect(page.getByTestId("jp-bar-jrp")).toContainText("のぞみ・みずほ利用券 2 張 5,780 日圓");
  await expect(page).toHaveURL(/nz=1/);

  // 天數 5 → 8：全國 JR Pass 變 14 日
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "天數 +1" }).click();
  await expect(page.getByTestId("jp-days")).toHaveText("8 天");
  await expect(page.getByTestId("jp-bar-jrp")).toContainText("全國 JR Pass 14 日");

  // 清空 → 加一段東京→博多 ×2
  await page.getByRole("button", { name: "全部清空" }).click();
  await expect(verdict(page)).toContainText("先選要搭的區段");
  await page.getByRole("button", { name: "東京到博多 多一次" }).click();
  await page.getByRole("button", { name: "東京到博多 多一次" }).click();
  await expect(page.locator('[data-seg="tokyo-hakata"]')).toContainText("2");
  await expect(page.getByTestId("jp-bar-regional")).toContainText("沒有涵蓋它們的地區周遊券");
  await expect(page).toHaveURL(/s=tokyo-hakata\.2/);
});

test("分享網址打開結果一樣；不認得的區段丟掉", async ({ page }) => {
  await page.goto("/tools/jr-pass?s=tokyo-hakata.2,nope&d=7");
  await expect(verdict(page)).toHaveText("你的行程單買便宜 2,380 日圓，不建議買全國 JR Pass。");
  await page.goto("/tools/jr-pass?s=tokyo-hakata.2,tokyo-kanazawa.2&d=7");
  await expect(verdict(page)).toHaveText("買全國 JR Pass（7 日）比單買省 26,820 日圓。");
  await expect(page.getByTestId("jp-bar-jrp")).toHaveAttribute("data-best", "true");
});

test("JR 東日本券：東京⇄輕井澤來回單買較省，來回 3 次以上才輪到東京廣域券", async ({ page }) => {
  await page.goto("/tools/jr-pass?s=tokyo-karuizawa.2&d=3");
  await expect(verdict(page)).toHaveText("你的行程單買便宜 37,740 日圓，不建議買全國 JR Pass。地區券也沒有比較省（東京廣域券合計多 3,740 日圓）。");
  await expect(page.getByTestId("jp-bar-regional")).toContainText("東京廣域券 3 日 16,000 日圓");
  await page.goto("/tools/jr-pass?s=tokyo-karuizawa.3&d=3");
  await expect(verdict(page)).toHaveText("買東京廣域券（3 日）最划算：比單買省 2,390 日圓，比全國 JR Pass 省 34,000 日圓。");
});

test("規則說明收合在 HTML 裡、官方出處、FAQPage、canonical", async ({ page }) => {
  await page.goto("/tools/jr-pass");
  const nozomi = page.locator("#nozomi");
  await expect(nozomi).not.toHaveAttribute("open", "");
  await nozomi.locator("summary").click();
  await expect(nozomi).toContainText("每坐一次買一張");
  await expect(nozomi).toContainText("4,960 日圓");
  await expect(page.locator("#jrp-price")).toContainText("29,650 日圓");
  await expect(page.locator("#regional li")).toHaveCount(10);
  for (const host of ["japanrailpass.net", "jr-central.co.jp", "jrkyushu.co.jp", "westjr.co.jp", "jrhokkaido.co.jp", "jr-odekake.net", "jreast.co.jp"]) {
    await expect(page.locator(`a[href*="${host}"]`).first(), host).toBeAttached();
  }
  expect(await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.some((e) => (e.textContent ?? "").includes('"FAQPage"')))).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/jr-pass$/);
});

test("手機 390：不溢出、按鈕夠大、axe 沒有違規（淺色、深色）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const dark of [false, true]) {
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
    for (const path of ["/tools/jr-pass", "/tools/jr-pass?s=hakata-kumamoto.2,hakata-nagasaki.2&d=5&nz=1"]) {
      await page.goto(path);
      if (dark) await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
      const box = await page.getByRole("button", { name: /多一次$/ }).first().boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), `${path} dark=${dark}`).toEqual([]);
    }
  }
});
