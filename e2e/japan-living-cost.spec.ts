import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { gotoIsland } from "./helpers";

// 日本留學・打工度假每月預算（2026-12-12）：/tools/japan-living-cost（只有中文版）。
// 金額怎麼算在 src/features/japan-living-cost/lib/calc.test.ts 驗；這裡看畫面：第一屏有結論、三張制度卡、改身分／城市／時期即時變且寫進網址、
// 留學生超過 28 小時會警告、出處與查證日、手機不溢出、axe（淺色、深色）。
const PATH = "/tools/japan-living-cost";
async function open(page: Page, path = PATH) {
  await gotoIsland(page, path, '[data-testid="lc-reset"]');
}

test("預設（留學生、福岡市、第 1 年）：結論、堆疊長條、三張制度卡", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("日本留學・打工度假每月預算");
  await expect(page.getByTestId("lc-headline")).toContainText("每個月要準備約 ¥123,000");
  await expect(page.getByTestId("lc-bar")).toBeVisible();
  await expect(page.getByTestId("lc-nhi")).toContainText("約 ¥1,500／月");
  await expect(page.getByTestId("lc-pension")).toContainText("¥0（特例）");
  await expect(page.getByTestId("lc-tax")).toContainText("¥0");
});

test("改成打工度假＋東京＋第 2 年起：年金要繳、住民稅出現，網址帶著選擇", async ({ page }) => {
  await open(page);
  await page.getByText("打工度假", { exact: true }).click();
  await page.getByText("東京 23 區", { exact: true }).first().click();
  await page.getByText("第 2 年起", { exact: true }).click();
  await expect(page.getByTestId("lc-pension")).toContainText("¥17,920／月");
  await expect(page.getByTestId("lc-tax")).toContainText("／月");
  await expect(page).toHaveURL(/s=wh/);
  await expect(page).toHaveURL(/c=tokyo/);
  await expect(page).toHaveURL(/g=later/);
  await page.reload();
  await expect(page.getByTestId("lc-pension")).toContainText("¥17,920／月");
});

test("留學生每週超過 28 小時：警告出現；打工度假不警告", async ({ page }) => {
  await open(page);
  await page.getByLabel("每週工作時數").fill("30");
  await expect(page.getByTestId("lc-hours-note")).toContainText("超過會影響在留資格");
  await page.getByText("打工度假", { exact: true }).click();
  await expect(page.getByTestId("lc-hours-note")).not.toContainText("超過會影響在留資格");
});

test("出處與查證日、FAQ 收合、手機不橫向溢出", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(page.getByTestId("lc-disclaimer")).toBeVisible();
  await expect(page.locator("details[data-tool-footer]")).toContainText("查證日 2026-12-12");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

for (const scheme of ["light", "dark"] as const) {
  test(`axe（${scheme}）`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page);
    if (scheme === "dark") await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await page.locator("details[data-tool-footer]").evaluate((d) => ((d as HTMLDetailsElement).open = true));
    const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(res.violations.map((v) => v.id)).toEqual([]);
  });
}

test("第一屏有查證日與來源（390 寬）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/japan-living-cost");
  const el = page.getByText("查證日：2026-12-12").first();
  await expect(el).toBeVisible();
  expect(await el.evaluate((n) => n.getBoundingClientRect().bottom)).toBeLessThanOrEqual(844);
});
