import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
// 工具頁沒有 data-hydrated（只有首頁有），不能用 gotoReady：用 page.goto，互動用 toPass 等 hydration（照 power-bank.spec 的寫法）

// 日本紅葉・楓葉時間表（2026-12-09）：/tools/koyo。櫻花部分在 /tools/sakura（e2e/sakura.spec.ts 的日期檢查）。
// 資料與判斷邏輯在 features/koyo/lib/data.test.ts 驗；這裡看畫面：第一屏有圖、選日期結論即時變、網址可分享、手機不溢出、axe。

const result = (page: Page) => page.getByTestId("sk-result");
const headline = (page: Page) => page.getByTestId("sk-headline");

/** 點到 hydration 完成為止：點一次看畫面有沒有變 */
async function clickUntil(page: Page, name: string, expectText: string | RegExp) {
  await expect(async () => {
    await page.getByRole("button", { name, exact: true }).first().click();
    await expect(headline(page)).toContainText(expectText, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

test("第一屏：預設東京，還沒選日期也有秋天時間軸與氣象廳平年日（沒有櫻花）", async ({ page }) => {
  await page.goto("/tools/koyo");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("日本紅葉・楓葉時間表");
  await expect(page.getByText("不是今年的預測").first()).toBeAttached();
  const tl = page.getByTestId("sk-timeline");
  await expect(tl.locator("[data-strip=autumn] [data-kind=ichou]")).toContainText("黃葉 11/23 → 落葉 12/3");
  await expect(tl.locator("[data-strip=autumn] [data-kind=kaede]")).toContainText("紅葉 11/28 → 落葉 12/13");
  await expect(tl.locator("[data-strip=spring]")).toHaveCount(0);
  await expect(page.getByTestId("sk-popular").getByRole("button", { name: "東京", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("sk-dateline")).toHaveCount(0);
});

test("選日期：東京 11/25 銀杏剛好、楓葉還差 3 天；12/20 都掉光；網址帶著日期，重新整理一樣", async ({ page }) => {
  await page.goto("/tools/koyo?d=11-25");
  await expect(headline(page)).toContainText("你去的時候：東京的");
  await expect(result(page)).toContainText("你選的日期：11/25");
  await expect(result(page)).toContainText("銀杏");
  await expect(result(page)).toContainText("楓葉");
  await expect(page.getByTestId("sk-dateline")).toHaveCount(1);

  await clickUntil(page, "12 月中旬", "你去的時候");
  await expect(page).toHaveURL(/d=12-15/);
  await expect(result(page)).toContainText("你選的日期：12/15");
  await expect(result(page)).toContainText("落葉日");

  await page.reload();
  await expect(result(page)).toContainText("你選的日期：12/15");
});

test("換城市：京都楓葉 12/5；札幌註明代替品種；選單只有有紅葉觀測的站（沒有稚內）", async ({ page }) => {
  await page.goto("/tools/koyo?c=kyoto&d=11-25");
  await expect(page.getByTestId("sk-timeline").locator("[data-kind=kaede]")).toContainText("紅葉 12/5 → 落葉 12/18");
  await expect(result(page)).toContainText("離平年的紅葉日還有 10 天");

  await page.goto("/tools/koyo?c=sapporo&d=10-25");
  await expect(page.getByTestId("sk-timeline").locator("[data-kind=kaede]")).toContainText("やまもみじ");
  await expect(page.getByText("改觀測「やまもみじ」")).toBeAttached();
  await expect(page.getByTestId("sk-select").locator("option[value=wakkanai]")).toHaveCount(0);
  await expect(page.getByTestId("sk-select").locator("option[value=obihiro]")).toHaveCount(1);

  await expect(async () => {
    await page.getByTestId("sk-select").selectOption("hakodate");
    await expect(page.getByRole("heading", { name: "函館的楓葉、銀杏平年日" })).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(page).toHaveURL(/c=hakodate/);
});

test("春天：不在紅葉季，告訴你下一個是什麼；『這天哪些城市剛好』在 11/25 先列 8 站、其餘收合", async ({ page }) => {
  await page.goto("/tools/koyo?d=04-05");
  await expect(headline(page)).toContainText("不在東京的紅葉季");
  await expect(page.getByTestId("sk-here")).toHaveCount(0);

  await page.goto("/tools/koyo?d=11-25");
  const here = page.getByTestId("sk-here");
  await expect(here).toContainText("11/25，這些地方剛好在最好看的時候");
  await expect(here.locator("ul").first().getByRole("button")).toHaveCount(8);
  // 展開「還有 N 站」，按京都 → 切到京都（預設城市是東京，按東京不會改網址）
  await here.locator("summary").first().click();
  await expect(here.getByRole("button", { name: "看京都" }).first()).toBeVisible();
  await expect(async () => {
    await here.getByRole("button", { name: "看京都" }).first().click();
    await expect(page.getByRole("heading", { name: "京都的楓葉、銀杏平年日" })).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(page).toHaveURL(/c=kyoto/);
});

test("出處與預測連結：氣象廳紅葉黃葉頁、tenki.jp／Weathernews 紅葉；FAQ、canonical", async ({ page }) => {
  await page.goto("/tools/koyo");
  for (const f of ["phn_012.html", "phn_013.html", "phn_014.html", "phn_015.html", "shishin.pdf"]) {
    await expect(page.locator(`a[href$="${f}"]`).first(), f).toBeAttached();
  }
  for (const host of ["tenki.jp/kouyou", "weathernews.jp/koyo"]) {
    await expect(page.locator(`a[href*="${host}"]`).first(), host).toBeVisible();
  }
  await expect(page.locator('a[href="/tools/sakura"]').first()).toBeAttached();
  expect(await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.some((e) => (e.textContent ?? "").includes('"FAQPage"')))).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/koyo$/);
  await expect(page.getByText("官方頁面查證日：2026-12-09")).toBeVisible();
});

test("手機 390：不溢出、按鈕夠大、axe 沒有違規（沒日期、東京、京都、春天、北海道）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/tools/koyo", "/tools/koyo?d=11-25", "/tools/koyo?c=kyoto&d=11-25", "/tools/koyo?d=04-05", "/tools/koyo?c=kushiro&d=10-20"]) {
    await page.goto(path);
    await expect(page.getByTestId("sk-timeline")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
    const box = await page.getByTestId("sk-popular").getByRole("button").first().boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), path).toEqual([]);
  }
});

test("深色模式：axe 沒有違規（時間軸色塊、結論卡）", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  for (const path of ["/tools/koyo?d=11-25", "/tools/koyo?c=kyoto&d=12-10"]) {
    await page.goto(path);
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), path).toEqual([]);
  }
});

// 2026-12-10 結論先行包：第一屏先說「今天這個城市的楓葉、銀杏」，跟著選的城市換。時間用 page.clock 定住
test("第一屏：今天東京的銀杏、楓葉一句話（11/25、12/10、4/5）；換城市跟著換；手機在 844px 以內", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2026-11-25T12:00:00+08:00"));
  await page.goto("/tools/koyo");
  const today = page.getByTestId("koyo-today");
  await expect(today).toContainText("今天（11/25）東京的");
  await expect(today).toContainText("不是今年的預測");
  const box = await today.boundingBox();
  expect(box!.y + box!.height).toBeLessThan(844);
  // 離「1. 你要去哪個城市」的標題比較上面
  expect(box!.y).toBeLessThan((await page.locator("#sk-city-h").boundingBox())!.y);
  await expect(async () => {
    await page.getByTestId("sk-select").selectOption("sapporo");
    await expect(today).toContainText("今天（11/25）札幌的", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });

  await page.clock.setFixedTime(new Date("2027-04-05T12:00:00+08:00"));
  await page.goto("/tools/koyo");
  await expect(page.getByTestId("koyo-today")).toContainText("今天（4/5）不是東京的紅葉季");
});

// 2026-12-10（Meta AI 第二版實測）：還沒選日期時判定區不能空白；點快速日期後判定要捲進視野，不然訪客以為沒反應
test("390 寬：還沒操作時就看得到平年判定；點快速日期後判定捲進視窗內", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tools/koyo");
  const normal = page.getByTestId("sk-normal");
  await expect(normal).toBeVisible();
  await expect(normal).toContainText("平年 11/23 變黃、12/3 落葉");
  await expect(normal).toContainText("平年 11/28 變紅、12/13 落葉");
  await expect(headline(page)).toContainText("還沒選日期，先看東京的平年日");
  // 預設結論（今天那句）在第一屏
  const today = (await page.getByTestId("koyo-today").boundingBox())!;
  expect(today.y + today.height).toBeLessThan(844);

  await expect(async () => {
    await page.getByRole("button", { name: "11 月中旬", exact: true }).click();
    await expect(headline(page)).toContainText("你去的時候", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(async () => {
    const box = (await result(page).boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
  }).toPass({ timeout: 5000 });
});
