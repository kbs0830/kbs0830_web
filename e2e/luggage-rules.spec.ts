import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { gotoIsland } from "./helpers";
// 工具頁沒有 data-hydrated（gotoReady 只給首頁）：用 gotoIsland 等物品按鈕被 React 接管再點

// 台日行李規定速查（2026-12-09）：/tools/luggage-rules。
// 規定內容在 features/luggage-rules/lib/rules.test.ts 驗；這裡看畫面：點物品出結論＋三關、切方向結論跟著變、搜尋、網址可分享、
// 全部一覽在 HTML 裡、手機 390 不溢出、按鈕 ≥44px、axe（淺色、深色）。

const card = (page: Page) => page.getByTestId("luggage-card");
const verdictText = (page: Page) => page.getByTestId("luggage-verdict");
const ITEM = 'button[data-item="scissors"]';

test("點剪刀：去日本只能託運（台灣要託運），切回台灣變成有條件手提；網址帶著結果", async ({ page }) => {
  await gotoIsland(page, "/tools/luggage-rules", ITEM);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("台日行李規定速查");
  await expect(page.getByText(/每件東西要過三關：手提、託運、入境/).first()).toBeInViewport();

  await page.locator(ITEM).click();
  await expect(verdictText(page)).toContainText("只能放託運");
  await expect(card(page)).toContainText("塑膠安全（圓頭）剪刀");
  await expect(card(page).locator("ol > li")).toHaveCount(3);
  await expect(card(page).locator('a[href*="caa.gov.tw"]').first()).toBeAttached();
  await expect(page).toHaveURL(/\?i=scissors$/);

  await page.getByRole("group", { name: "方向" }).getByRole("button", { name: /^回台灣/ }).click();
  await expect(verdictText(page)).toContainText("手提有限制");
  await expect(card(page)).toContainText("6 cm");
  await expect(card(page).locator('a[href*="mlit.go.jp"]').first()).toBeAttached();
  await expect(page).toHaveURL(/i=scissors&d=back/);

  // 分享出去的網址打開，結果一樣
  await page.reload();
  await expect(verdictText(page)).toContainText("手提有限制");
});

test("搜尋：芒果直接出答案（不能帶進日本），鳳梨要申報，找不到給提示；分類切換", async ({ page }) => {
  await gotoIsland(page, "/tools/luggage-rules", ITEM);
  const box = page.getByRole("searchbox", { name: "搜尋物品" });
  await box.fill("芒果");
  await expect(verdictText(page)).toContainText("不能帶");
  await expect(card(page)).toContainText("入境日本");
  await expect(card(page)).toContainText("300 萬日圓");

  await page.goto("/tools/luggage-rules?i=pineapple");
  await expect(verdictText(page)).toContainText("要申報檢疫");
  await expect(card(page)).toContainText("植物檢查證明書");

  await gotoIsland(page, "/tools/luggage-rules", ITEM);
  await page.getByRole("searchbox", { name: "搜尋物品" }).fill("潛水艇");
  await expect(page.getByTestId("luggage-empty")).toContainText("找不到「潛水艇」");

  await page.getByRole("searchbox", { name: "搜尋物品" }).fill("");
  await page.getByRole("group", { name: "分類" }).getByRole("button", { name: "打火機・電池・電子菸" }).click();
  await expect(page.getByRole("list", { name: "物品" }).getByRole("listitem")).toHaveCount(5);
  await page.locator('button[data-item="lighter"]').click();
  await expect(verdictText(page)).toContainText("只能手提（隨身）");
});

test("電子菸回台灣不能帶、肉乾兩邊都不行；全部一覽、航空公司連結、FAQ 都在 HTML 裡", async ({ page }) => {
  await page.goto("/tools/luggage-rules?i=ecig&d=back");
  await expect(verdictText(page)).toContainText("不能帶");
  await expect(card(page)).toContainText("菸害防制法");

  await page.goto("/tools/luggage-rules?i=meat");
  await expect(verdictText(page)).toContainText("不能帶");
  await expect(card(page)).toContainText("300 萬日圓");
  await page.goto("/tools/luggage-rules?i=meat&d=back");
  await expect(verdictText(page)).toContainText("不能帶");
  await expect(card(page)).toContainText("1 萬到 100 萬");

  await expect(page.locator("details", { hasText: /全部 \d+ 項一覽/ })).toBeAttached();
  await expect(page.locator("#all-fruit")).toContainText("芒果");
  await expect(page.locator("#all-lighter")).toContainText("只能手提（隨身）");
  for (const host of ["china-airlines.com", "evaair.com", "starlux-airlines.com", "tigerairtw.com", "flypeach.com", "jal.co.jp", "ana.co.jp", "maff.go.jp", "aphia.gov.tw"]) {
    await expect(page.locator(`a[href*="${host}"]`).first(), host).toBeAttached();
  }
  expect(await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.some((e) => (e.textContent ?? "").includes('"FAQPage"')))).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/luggage-rules$/);
});

test("手機 390：不溢出、按鈕 ≥44px、axe 沒有違規（沒選、選了、回程）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/tools/luggage-rules", "/tools/luggage-rules?i=scissors", "/tools/luggage-rules?i=pineapple&d=back"]) {
    await gotoIsland(page, path, ITEM);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
    for (const sel of [ITEM, 'button[aria-pressed][class*="min-h-14"]']) {
      const b = await page.locator(sel).first().boundingBox();
      expect(b?.height ?? 0, `${path} ${sel}`).toBeGreaterThanOrEqual(44);
    }
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), path).toEqual([]);
  }
});

test("深色模式：axe 沒有違規（選中的方向按鈕、結論顏色）", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  for (const path of ["/tools/luggage-rules?i=meat", "/tools/luggage-rules?i=scissors&d=back"]) {
    await gotoIsland(page, path, ITEM);
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), path).toEqual([]);
  }
});
