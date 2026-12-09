import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
// 工具頁沒有 data-hydrated（只有首頁有），不能用 gotoReady：用 page.goto，互動用 toPass 等 hydration（照 power-bank.spec 的寫法）

// 櫻花・紅葉時間表（2026-12-09）：/tools/japan-sakura-koyo。
// 資料與判斷邏輯在 lib/japan-sakura-koyo/data.test.ts 驗；這裡看畫面：第一屏有圖、選日期結論即時變、網址可分享、手機不溢出、axe。

const result = (page: Page) => page.getByTestId("sk-result");
const headline = (page: Page) => page.getByTestId("sk-headline");

/** 點到 hydration 完成為止：點一次看畫面有沒有變 */
async function clickUntil(page: Page, name: string | RegExp, expectText: string | RegExp) {
  await expect(async () => {
    await page.getByRole("button", { name, exact: typeof name === "string" }).first().click();
    await expect(headline(page)).toContainText(expectText, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

test("第一屏：預設東京，還沒選日期也有春秋兩張時間軸與氣象廳平年日", async ({ page }) => {
  await page.goto("/tools/japan-sakura-koyo");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("櫻花・紅葉時間表");
  await expect(page.getByText("不是今年的預測").first()).toBeAttached();
  const tl = page.getByTestId("sk-timeline");
  await expect(tl.locator("[data-strip=spring] [data-kind=sakura]")).toContainText("開花 3/24 → 滿開 3/31");
  await expect(tl.locator("[data-strip=autumn] [data-kind=ichou]")).toContainText("黃葉 11/23 → 落葉 12/3");
  await expect(tl.locator("[data-strip=autumn] [data-kind=kaede]")).toContainText("紅葉 11/28 → 落葉 12/13");
  await expect(page.getByTestId("sk-popular").getByRole("button", { name: "東京", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("sk-dateline")).toHaveCount(0);
});

test("選日期：東京 4/2 ＝ 滿開後 2 天；4/20 花期已過；11/28 楓葉剛好；網址帶著城市與日期", async ({ page }) => {
  await page.goto("/tools/japan-sakura-koyo?d=04-02");
  await expect(headline(page)).toHaveText("你去的時候：東京的櫻花，滿開後 2 天，還在最好看的時候");
  await expect(page.getByTestId("sk-dateline")).toHaveCount(1);
  await expect(page.getByTestId("sk-items")).toHaveCount(0);

  // 用快速按鈕改日期：11 月下旬（11/25）東京：銀杏黃葉後 2 天、楓葉還差 3 天
  await clickUntil(page, "11 月下旬", "你去的時候");
  await expect(page).toHaveURL(/d=11-25/);
  await expect(result(page)).toContainText("你選的日期：11/25");
  await expect(result(page)).toContainText("銀杏");
  await expect(result(page)).toContainText("楓葉");
  await expect(page.getByTestId("sk-items")).toBeVisible();

  // 分享出去的網址打開，結果一樣
  await page.reload();
  await expect(result(page)).toContainText("你選的日期：11/25");
});

test("換城市：札幌的春天晚 5 週；選單可選冷門站（稚內有櫻花沒有楓葉、註明品種）", async ({ page }) => {
  await page.goto("/tools/japan-sakura-koyo?c=sapporo&d=04-02");
  await expect(headline(page)).toContainText("你去的時候：札幌的櫻花，還沒開花，離平年開花日還有 29 天");
  await expect(page.getByTestId("sk-timeline").locator("[data-strip=autumn] [data-kind=kaede]")).toContainText("やまもみじ");
  await expect(page.getByText("改觀測「やまもみじ」")).toBeAttached();

  await expect(async () => {
    await page.getByTestId("sk-select").selectOption("wakkanai");
    await expect(page.getByRole("heading", { name: "稚內的櫻花、紅葉平年日" })).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(page).toHaveURL(/c=wakkanai/);
  await expect(page.getByTestId("sk-timeline").locator("[data-strip=autumn] [data-kind=kaede]")).toContainText("氣象廳沒有這個地點的資料");
  await expect(page.getByText("蝦夷山櫻").first()).toBeAttached();
});

test("夏天：不在櫻花、紅葉季，告訴你下一個是什麼；『這天哪些城市剛好』在 4/5 有 34 站、先列 8 站", async ({ page }) => {
  await page.goto("/tools/japan-sakura-koyo?d=07-20");
  await expect(headline(page)).toContainText("不在東京的櫻花、紅葉季");
  await expect(page.getByTestId("sk-here")).toHaveCount(0);

  await page.goto("/tools/japan-sakura-koyo?d=04-05");
  const here = page.getByTestId("sk-here");
  await expect(here).toContainText("4/5，這些地方剛好在最好看的時候");
  // 最多先列 8 站，其餘收在「還有 N 站」裡；札幌平年 5/6 滿開，4/5 不在名單任何地方
  // 收合的 <details> 裡的按鈕 role 查不到，用 locator 數 DOM
  await expect(here.locator("ul button")).toHaveCount(34);
  await expect(here.locator("summary")).toContainText("還有 26 站");
  await expect(here.locator("ul").first().getByRole("button")).toHaveCount(8);
  await expect(here.getByRole("button", { name: "看札幌" })).toHaveCount(0);
  await expect(async () => {
    await here.locator("ul").first().getByRole("button").first().click();
    await expect(page).toHaveURL(/c=/, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
});

test("出處與預測連結：氣象廳 6 個官方頁、tenki.jp／Weathernews；FAQ、canonical", async ({ page }) => {
  await page.goto("/tools/japan-sakura-koyo");
  for (const f of ["sakura_kaika.html", "sakura_mankai.html", "phn_012.html", "phn_013.html", "phn_014.html", "phn_015.html", "shishin.pdf"]) {
    await expect(page.locator(`a[href$="${f}"]`).first(), f).toBeAttached();
  }
  for (const host of ["tenki.jp/sakura", "weathernews.jp/sakura", "tenki.jp/kouyou", "weathernews.jp/koyo"]) {
    await expect(page.locator(`a[href*="${host}"]`).first(), host).toBeVisible();
  }
  expect(await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.some((e) => (e.textContent ?? "").includes('"FAQPage"')))).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/japan-sakura-koyo$/);
  await expect(page.getByText("官方頁面查證日：2026-12-09")).toBeVisible();
});

test("手機 390：不溢出、按鈕夠大、axe 沒有違規（沒日期、春、秋、夏、北海道）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/tools/japan-sakura-koyo", "/tools/japan-sakura-koyo?d=04-02", "/tools/japan-sakura-koyo?c=kyoto&d=11-25", "/tools/japan-sakura-koyo?d=07-20", "/tools/japan-sakura-koyo?c=kushiro&d=10-20"]) {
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
  for (const path of ["/tools/japan-sakura-koyo?d=04-02", "/tools/japan-sakura-koyo?c=kyoto&d=11-25"]) {
    await page.goto(path);
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), path).toEqual([]);
  }
});
