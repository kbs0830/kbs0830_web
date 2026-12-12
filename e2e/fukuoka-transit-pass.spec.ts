import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { gotoIsland } from "./helpers";

// 福岡交通票券划算嗎（2026-12-12）：/tools/fukuoka-transit-pass。
// 金額怎麼算在 src/features/fukuoka-transit-pass/lib/compare.test.ts 驗；這裡看畫面：第一屏有白話結論、常見行程／+−／開關結果即時變、
// 排名可切換便宜→貴／貴→便宜、點開一條看含什麼與官方出處、手機 390 不溢出、axe（淺色、深色）。
const verdict = (page: Page) => page.getByTestId("ft-verdict");
const ready = (page: Page) => gotoIsland(page, "/tools/fukuoka-transit-pass", '[data-testid="ft-presets"] button');
const order = (page: Page) => page.getByTestId("ft-bars").locator("> li").evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));

test("預設行程（地下鐵 4 趟）：第一屏就是白話結論，觸碰封頂最便宜", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/fukuoka-transit-pass");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("福岡交通票券划算嗎");
  await expect(verdict(page)).toHaveText("用觸碰支付最划算：地下鐵車資在 640 日圓封頂，今天合計 640 日圓，比單買省 300 日圓，不用另外買一日券。");
  await expect(verdict(page)).toBeInViewport();
  await expect(page.getByTestId("ft-bar-touch")).toHaveAttribute("data-best", "true");
  await expect(page.getByTestId("ft-bar-single")).toContainText("940 日圓");
  await expect(page.getByTestId("ft-bar-ftcp")).toContainText("2,500 日圓");
  await expect(page.getByTestId("ft-cap-caption")).toContainText("超過 640 日圓封頂 300 日圓");
});

test("剛好打平：3 区＋4 区各 1 趟＝640，建議單買", async ({ page }) => {
  await ready(page);
  await page.getByRole("button", { name: /剛好 640/ }).click();
  await expect(verdict(page)).toHaveText("單買剛好跟「觸碰支付（每日封頂 640）」一樣是 640 日圓，不用特地買票，單買最簡單。");
  await expect(page.getByTestId("ft-bar-single")).toHaveAttribute("data-best", "true");
  await expect(page.getByTestId("ft-cap-caption")).toContainText("剛好 640 日圓");
});

test("預設清單就看得到「地下鐵 1 日乘車券」那一列（有觸碰支付時附說明）", async ({ page }) => {
  await ready(page);
  await expect(page.getByTestId("ft-bar-subway-day")).toBeVisible();
  await expect(page.getByTestId("ft-note-subway-day")).toContainText("不必買");
});

test("按 +／−、關觸碰支付、開太宰府：結果即時變", async ({ page }) => {
  await ready(page);
  await page.getByRole("button", { name: "全部清掉" }).click();
  await expect(verdict(page)).toContainText("先選");
  await page.getByRole("button", { name: "地下鐵 4 區 多一趟" }).click();
  await page.getByRole("button", { name: "地下鐵 3 區 多一趟" }).click();
  await page.getByRole("button", { name: "地下鐵 1 區 多一趟" }).click();
  // 340 + 300 + 210 = 850 → 觸碰封頂 640，省 210
  await expect(verdict(page)).toContainText("比單買省 210 日圓");
  await page.getByTestId("ft-touch").uncheck();
  await expect(verdict(page)).toContainText("「地下鐵 1 日乘車券」");
  await expect(page.getByTestId("ft-bar-subway-day")).toContainText("640 日圓");
  await page.getByTestId("ft-dazaifu").check();
  await expect(page.getByTestId("ft-bar-single")).toContainText("1,810 日圓"); // 850 + 480×2
  await expect(page.getByTestId("ft-bar-ftcp")).toContainText("含太宰府");
  await expect(page.getByTestId("ft-bar-ftcp")).toContainText("2,800 日圓");
});

test("巴士一日券：每趟 240 日圓，5 趟打平、6 趟划算", async ({ page }) => {
  await ready(page);
  await page.getByRole("button", { name: "全部清掉" }).click();
  await page.getByTestId("ft-bus-fare").fill("240");
  for (let i = 0; i < 5; i++) await page.getByRole("button", { name: "巴士 多一趟" }).click();
  await expect(verdict(page)).toContainText("剛好跟「西鐵市內巴士 1 日券」一樣是 1,200 日圓");
  await page.getByRole("button", { name: "巴士 多一趟" }).click();
  await expect(verdict(page)).toContainText("買「西鐵市內巴士 1 日券」最划算：1,200 日圓，比單買省 240 日圓");
});

test("排名可切換便宜→貴／貴→便宜；點一條看含什麼與官方出處", async ({ page }) => {
  await ready(page);
  expect(await order(page)).toEqual(["ft-bar-touch", "ft-bar-subway-day", "ft-bar-single", "ft-bar-ftcp"]);
  await page.getByRole("button", { name: /切換排序方向/ }).click();
  expect(await order(page)).toEqual(["ft-bar-ftcp", "ft-bar-single", "ft-bar-subway-day", "ft-bar-touch"]);
  await page.getByRole("button", { name: /切換排序方向/ }).click();
  expect(await order(page)).toEqual(["ft-bar-touch", "ft-bar-subway-day", "ft-bar-single", "ft-bar-ftcp"]);

  await page.getByTestId("ft-bar-ftcp").getByRole("button").click();
  const detail = page.getByTestId("ft-detail-ftcp");
  await expect(detail).toContainText("護照");
  await expect(detail.getByRole("link", { name: /FUKUOKA TOURIST CITY PASS/ }).first()).toHaveAttribute("href", "https://gofukuoka.jp/citypass.html");
  await page.getByTestId("ft-bar-touch").getByRole("button").click();
  await expect(page.getByTestId("ft-detail-touch").getByRole("link").first()).toHaveAttribute("href", /subway\.city\.fukuoka\.lg\.jp/);
  await expect(detail).toBeHidden();
});

test("頁尾：問答預設收合、接著用最多 2 個", async ({ page }) => {
  await page.goto("/tools/fukuoka-transit-pass");
  // 整區 FAQ（外層 details）預設收合；ToolNote 也是 details，兩個都不能是展開的
  await expect(page.locator("details.group\\/faq[open]")).toHaveCount(0);
  await expect(page.locator("details[data-tool-footer][open]")).toHaveCount(0);
});

test("手機 390：不溢出、按鈕夠大、axe 沒有違規（淺色、深色）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const dark of [false, true]) {
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
    await ready(page);
    if (dark) await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await page.getByTestId("ft-bar-ftcp").getByRole("button").click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    for (const b of await page.getByTestId("ft-zones").getByRole("button").all()) {
      const box = await b.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(43);
      expect(box!.height).toBeGreaterThanOrEqual(43);
    }
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), `dark=${dark}`).toEqual([]);
  }
});
