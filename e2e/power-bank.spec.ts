import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
// 工具頁沒有 data-hydrated（只有首頁有），不能用 gotoReady：用 page.goto，互動用 toPass 等 hydration（照 taiwan-customs.spec 的寫法）

// 行動電源帶上飛機檢查（2026-12-08）：/tools/power-bank、/ja/tools/power-bank。
// 規則數字在 features/power-bank/lib/rules.test.ts 驗；這裡看畫面：第一屏有答案、輸入後結果即時變、網址可分享、日文版沒有中文專用字、手機不溢出、axe。

const result = (page: Page) => page.getByTestId("pb-result");

/** 填到 hydration 完成為止：填一次看結果有沒有變 */
async function fillUntil(page: Page, label: string | RegExp, value: string, expectText: string | RegExp) {
  await expect(async () => {
    await page.getByRole("spinbutton", { name: label }).fill(value);
    await expect(result(page)).toContainText(expectText, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

test("中文：第一屏有答案（20000mAh＝74Wh 可以帶），改 mAh 結果即時變，網址帶著結果", async ({ page }) => {
  await page.goto("/tools/power-bank");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("行動電源帶上飛機檢查");
  await expect(page.getByText(/100 Wh 以下可以隨身帶，100～160 Wh 要先問航空公司/).first()).toBeInViewport();
  await expect(page.getByTestId("pb-wh")).toHaveText(/74\s*Wh/);
  await expect(result(page)).toContainText("可以帶：100 Wh 以下，隨身帶上飛機，不用事先申請；不能託運");

  // 27000mAh＝99.9Wh（日本國交省範例）仍在 100 以下；30000mAh＝111Wh 要先問航空公司，華航、星宇不行
  await fillUntil(page, /容量/, "27000", /99\.9\s*Wh/);
  await expect(result(page)).toContainText("可以帶");
  await page.getByRole("spinbutton", { name: /容量/ }).fill("30000");
  await expect(page.getByTestId("pb-wh")).toHaveText(/111\s*Wh/);
  await expect(result(page)).toContainText("先問航空公司再帶");
  await expect(page.getByTestId("pb-airlines").locator("li", { hasText: "中華航空" })).toContainText("不行");
  await expect(page.getByTestId("pb-airlines").locator("li", { hasText: "星宇航空" })).toContainText("不行");
  await expect(page.getByTestId("pb-airlines").locator("li", { hasText: "JAL" })).toContainText("可以");
  await expect(page.getByTestId("pb-airlines").locator("li", { hasText: "長榮航空" })).toContainText("官網沒寫");
  await expect(page).toHaveURL(/mah=30000/);

  // 分享出去的網址打開，結果一樣
  await page.reload();
  await expect(page.getByTestId("pb-wh")).toHaveText(/111\s*Wh/);
});

test("中文：電壓可改、直接輸入 Wh、超過 160 不能帶、帶 3 顆超過 2 顆", async ({ page }) => {
  await page.goto("/tools/power-bank?mah=10000&v=3.85");
  await expect(page.getByTestId("pb-wh")).toHaveText(/38\.5\s*Wh/);

  await page.goto("/tools/power-bank?wh=200");
  await expect(result(page)).toContainText("不能帶。");
  await expect(result(page)).toContainText("超過 160 Wh");

  await page.goto("/tools/power-bank?wh=60&n=3");
  await expect(result(page)).toContainText("數量超過：每人最多 2 顆");
  await expect(result(page)).toContainText("要少帶 1 顆");

  await page.goto("/tools/power-bank");
  await expect(async () => {
    await page.getByRole("button", { name: "顆數 +1" }).click();
    await page.getByRole("button", { name: "顆數 +1" }).click();
    await expect(result(page)).toContainText("每人最多 2 顆", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(page).toHaveURL(/n=3/);
});

test("中文：Wh 刻度條、官方規定、七家航空公司、速查都在 HTML 裡，附官方出處", async ({ page }) => {
  await page.goto("/tools/power-bank");
  await expect(page.getByTestId("wh-scale")).toHaveAttribute("aria-label", /100 Wh 以下可以帶/);
  await expect(page.locator('section[aria-labelledby="pb-gov"]')).toContainText("2026-04-08 起");
  await expect(page.locator('section[aria-labelledby="pb-gov"]')).toContainText("2026-04-24 起");
  await expect(page.locator("#pb-airlines + p + ul > li")).toHaveCount(7);
  await expect(page.locator("#al-cal")).toContainText("101～160 Wh");
  await expect(page.locator("#al-tigerair")).toContainText("請看航空公司官網");
  await expect(page.locator("#pb-quick + ul > li")).toHaveCount(10);
  await expect(page.locator("#q-checked")).toContainText("不行");
  await expect(page.locator("#q-mah27000")).toContainText("99.9 Wh");
  for (const host of ["mlit.go.jp", "caa.gov.tw", "china-airlines.com", "evaair.com", "starlux-airlines.com", "tigerairtw.com", "flypeach.com", "jal.co.jp", "ana.co.jp"]) {
    await expect(page.locator(`a[href*="${host}"]`).first(), host).toBeAttached();
  }
  expect(await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.some((e) => (e.textContent ?? "").includes('"FAQPage"')))).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/power-bank$/);
  await expect(page.locator('link[rel="alternate"][hreflang="ja"]')).toHaveAttribute("href", /\/ja\/tools\/power-bank$/);
});

test("日文：lang=ja、日本語で結果、ページに中国語だけの字がない", async ({ page }) => {
  await page.goto("/ja/tools/power-bank");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("モバイルバッテリー 機内持込みチェック");
  await expect(page.getByTestId("pb-wh")).toHaveText(/74\s*Wh/);
  await fillUntil(page, /容量/, "30000", /111\s*Wh/);
  await expect(result(page)).toContainText("航空会社により扱いが異なります");
  await expect(page.getByTestId("pb-airlines").locator("li", { hasText: "チャイナエアライン" })).toContainText("不可");
  await expect(page.locator("#al-jal")).toContainText("2027年1月以降は100Whに制限される可能性");
  await expect(page.locator("#q-checked")).toContainText("不可です");
  // 繁体字だけの字（日本語の漢字にない字形）が見えるテキストに混ざっていない
  const body = await page.locator("main").innerText();
  const withTraditional = body.match(/[這沒顆與為對說幫從點當應該幾來會過們]/g);
  expect(withTraditional).toBeNull();
});

test("手機 390：不溢出、按鈕夠大、axe 沒有違規（中文、日文、有結果、超過 160）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/tools/power-bank", "/tools/power-bank?mah=30000&n=3", "/ja/tools/power-bank?wh=200", "/ja/tools/power-bank?mah=20000"]) {
    await page.goto(path);
    await expect(result(page)).not.toContainText("輸入 mAh 和電壓");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
    const box = await page.getByRole("button", { name: /[+＋]1$/ }).first().boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), path).toEqual([]);
  }
});

test("深色模式：axe 沒有違規（刻度條底色跟字色對比）", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  for (const path of ["/tools/power-bank?mah=30000", "/tools/power-bank?wh=200"]) {
    await page.goto(path);
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), path).toEqual([]);
  }
});

test("預設結果標明是範例（20,000 mAh × 3.7 V），改輸入後消失；網址帶輸入時不顯示", async ({ page }) => {
  await page.goto("/tools/power-bank");
  await expect(page.getByTestId("pb-example")).toContainText("預設範例：20,000 mAh × 3.7 V");
  await fillUntil(page, /容量/, "10000", /37\s*Wh/);
  await expect(page.getByTestId("pb-example")).toHaveCount(0);
  await page.goto("/tools/power-bank?mah=20000");
  await expect(page.getByTestId("pb-example")).toHaveCount(0);
  await page.goto("/ja/tools/power-bank");
  await expect(page.getByTestId("pb-example")).toContainText("初期値の例");
});

test("100 Wh 邊界：說明寫清楚正好 100 算可以帶，手機 390 刻度條文字互不重疊", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const wh of ["100", "99.9", "101", "160"]) {
    await page.goto(`/tools/power-bank?wh=${wh}`);
    await expect(page.getByTestId("wh-scale-note")).toContainText("剛好 100 Wh 算「可以帶」");
    const boxes = await page.getByTestId("wh-scale").locator("text").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ l: r.left, r: r.right, t: r.top, b: r.bottom })));
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        const hit = a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
        expect(hit, `wh=${wh} 文字 ${i} 與 ${j} 重疊`).toBe(false);
      }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
});
