import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
// 工具頁沒有 data-hydrated（只有首頁有），不能用 gotoReady：用 page.goto，互動用 toPass 等 hydration（照 japan-weather.spec 的寫法）

// 回台灣入境免稅額檢查（2026-12-08）：/tools/taiwan-customs、/ja/tools/taiwan-customs、/en/tools/taiwan-customs。
// 規則數字在 features/taiwan-customs/lib/rules.test.ts 驗；這裡看畫面：第一屏有答案、加東西結果即時變、網址可分享、日文版、手機不溢出、axe。

const result = (page: Page) => page.getByTestId("customs-result");

/** 按到 hydration 完成為止：按一下看結果有沒有變 */
async function addUntil(page: Page, button: string, expectText: string | RegExp) {
  await expect(async () => {
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(result(page)).toContainText(expectText, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

test("中文：第一屏有免稅額答案，加三瓶四合瓶變紅線，網址帶著結果", async ({ page }) => {
  await page.goto("/tools/taiwan-customs");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("回台灣入境免稅額檢查");
  // 答案句在第一屏（搜尋意圖：酒幾公升、菸幾條、幾萬元）
  const intro = page.getByText(/酒 1\.5 公升（18 歲以上）、捲菸 200 支＝1 條/).first();
  await expect(intro).toBeInViewport();
  await expect(result(page)).toContainText("還沒填任何東西");

  await addUntil(page, "清酒四合瓶 720ml +1", "免稅 1.5 公升內");
  await page.getByRole("button", { name: "清酒四合瓶 720ml +1", exact: true }).click();
  await page.getByRole("button", { name: "清酒四合瓶 720ml +1", exact: true }).click();
  await expect(result(page)).toContainText("要走紅線");
  await expect(result(page)).toContainText("酒共 2.16 公升，超過免稅 1.5 公升 0.66 公升");
  await expect(page).toHaveURL(/yongo=3/);

  // 分享出去的網址打開，結果一樣
  await page.reload();
  await expect(result(page)).toContainText("酒共 2.16 公升");
});

test("中文：電子煙不能帶、未滿 20 歲不能帶菸、其他東西用台幣算 3.5 萬", async ({ page }) => {
  await page.goto("/tools/taiwan-customs?cur=twd&goods=40000");
  await expect(result(page)).toContainText("其他東西合計約 40,000 元，超過免稅 35,000 元");
  await expect(result(page)).toContainText("要走紅線");

  await page.goto("/tools/taiwan-customs?cig=1&age=u20");
  await expect(result(page)).toContainText("菸品限年滿 20 歲");
  await expect(result(page)).toContainText("有不能帶的東西");

  await page.goto("/tools/taiwan-customs");
  await expect(async () => {
    await page.getByRole("checkbox", { name: "有電子煙" }).check();
    await expect(result(page)).toContainText("電子煙", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(result(page)).toContainText("有不能帶的東西");
  await page.getByRole("button", { name: "全部清空" }).click();
  await expect(result(page)).toContainText("還沒填任何東西");
  await expect(page).toHaveURL(/\/tools\/taiwan-customs$/);
});

test("中文：常見伴手禮一行一個答案、FAQPage JSON-LD、官方出處", async ({ page }) => {
  await page.goto("/tools/taiwan-customs");
  const quick = page.locator("#customs-quick + ul > li");
  await expect(quick).toHaveCount(14);
  await expect(page.locator("#q-meat")).toContainText("不能帶");
  await expect(page.locator("#q-sake")).toContainText("1.5 公升");
  expect(await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.some((e) => (e.textContent ?? "").includes('"FAQPage"')))).toBe(true);
  await expect(page.locator('a[href^="https://web.customs.gov.tw/"]').first()).toBeAttached();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/taiwan-customs$/);
});

test("日文：lang=ja、一升瓶で赤の検査台", async ({ page }) => {
  await page.goto("/ja/tools/taiwan-customs");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("台湾入国 免税範囲チェック");
  await addUntil(page, "一升瓶 1.8L +1", "赤の検査台");
  await expect(result(page)).toContainText("0.3 リットル超えています");
  await expect(page.locator("#q-ecig")).toContainText("持込不可");
});

test("English: lang=en, answer in the first screen, red channel, banned items, no Han characters", async ({ page }) => {
  await page.goto("/en/tools/taiwan-customs");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Taiwan Customs Duty-Free Allowance Checker");
  await expect(page.getByText(/1\.5 liters of alcohol \(aged 18 or over\)/).first()).toBeInViewport();
  await expect(result(page)).toContainText("Nothing entered yet");
  await addUntil(page, "Large sake bottle, 1.8 L +1", "Use the red channel");
  await expect(result(page)).toContainText("Alcohol totals 1.8 L, which is 0.3 L over the 1.5 L duty-free allowance");
  await expect(page.locator("#q-ecig")).toContainText("Banned");
  await expect(page.locator("#q-meat")).toContainText("NT$10,000 to NT$1,000,000");
  await expect(page.locator("#customs-quick + ul > li")).toHaveCount(14);
  // 官方有英文頁的連英文頁：關務署台北關稅局、全國法規資料庫英文版
  await expect(page.locator('#q-sake a[href*="web.customs.gov.tw/etaipei/"]')).toBeAttached();
  await expect(page.locator('#q-meat a[href*="web.customs.gov.tw/etaipei/"]')).toBeAttached();
  await expect(page.locator('#q-cash a')).toContainText("Source (Chinese)");
  // 預設用新臺幣，網址帶 cur=jpy 才用日圓
  await page.goto("/en/tools/taiwan-customs?goods=40000");
  await expect(result(page)).toContainText("about NT$40,000, over the NT$35,000 duty-free allowance");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/tools\/taiwan-customs$/);
  // 沒有漢字（i18n-tools-b.spec 也掃整頁；這裡再確認 FAQ 展開後的文字）
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/[぀-ヿ㐀-鿿]/);
});

test("English: FAQPage JSON-LD is in English", async ({ page }) => {
  await page.goto("/en/tools/taiwan-customs");
  const ld = await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.map((e) => e.textContent ?? ""));
  const faq = ld.find((t) => t.includes('"FAQPage"')) ?? "";
  expect(faq).toContain("How much alcohol can I bring into Taiwan duty-free?");
  expect(faq).not.toMatch(/[㐀-鿿]/);
});

test("手機 390：不溢出、按鈕夠大、axe 沒有違規", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/tools/taiwan-customs?yongo=3&ecig=1", "/ja/tools/taiwan-customs?issho=1", "/en/tools/taiwan-customs?yongo=3&ecig=1&cig=2&goods=40000"]) {
    await page.goto(path);
    await expect(result(page)).not.toContainText(/還沒填任何東西|Nothing entered yet/);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
    const box = await page.getByRole("button", { name: /\+1$/ }).first().boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), path).toEqual([]);
  }
});
