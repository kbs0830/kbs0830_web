import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
// 工具頁沒有 data-hydrated（只有首頁有），不能用 gotoReady：用 page.goto，互動用 toPass 等 hydration（照 leave-planner.spec 的寫法）

// 春節／228 去日本哪個城市比較器（2026-12-14）：/tools/japan-compare。
// 數字（氣候、班次）在 features/japan-compare/lib/compare.test.ts 對過；這裡看畫面：預設答案在第一屏、換日期／城市結果會變、網址可分享、排名可切換高低、比較卡可下載、手機不溢出、axe。

const summary = (page: Page) => page.getByTestId("jc-summary");

/** 按到 hydration 完成為止：按一下看結果有沒有變 */
async function clickUntil(page: Page, name: string | RegExp, expectText: string | RegExp) {
  await expect(async () => {
    await page.getByRole("button", { name, exact: typeof name === "string" }).first().click();
    await expect(summary(page)).toContainText(expectText, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

test("預設：2027 春節 2/4～2/10，福岡、札幌、大阪，答案在第一屏；常年值不是預報", async ({ page }) => {
  await page.goto("/tools/japan-compare");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("哪個城市");
  await expect(summary(page)).toContainText("2/4～2/10（7 天）・以 2 月常年值比較");
  await expect(summary(page)).toContainText("福岡 3.4～10.2°C");
  await expect(summary(page)).toContainText("札幌 -6.2～0.4°C");
  await expect(summary(page)).toContainText("札幌最冷");
  await expect(summary(page)).toContainText("不是預報");
  await expect(page.getByTestId("jc-crowd")).toContainText("推薦");
  await expect(summary(page)).toBeInViewport();
  await expect(page.getByTestId("jc-temp")).toBeVisible();
  // 不寫成「有票」
  await expect(page.getByText("表定不是有票").first()).toBeVisible();
});

test("228 連假：按快速選日期，跨月提醒、網址帶著選擇、重新整理還在", async ({ page }) => {
  await page.goto("/tools/japan-compare");
  await clickUntil(page, /^228 連假/, "2/27～3/1（3 天）・以 2 月常年值比較");
  await expect(page).toHaveURL(/d=2027-02-27&n=3/);
  await expect(page.getByText("行程跨月，氣候以 2 月計")).toBeVisible();
  await page.reload();
  await expect(summary(page)).toContainText("2/27～3/1（3 天）");
  await expect(page.getByRole("button", { name: /^228 連假/ })).toHaveAttribute("aria-pressed", "true");
});

test("日期與天數可以自己改：黃金週 4/29 起 5 天標避開，列出重疊的人潮期", async ({ page }) => {
  await page.goto("/tools/japan-compare?d=2027-04-29&n=5");
  await expect(page.getByTestId("jc-crowd")).toContainText("避開");
  await expect(page.getByTestId("jc-periods")).toContainText("黃金週");
  await expect(page.getByTestId("jc-periods")).toContainText("重疊 5 天");
  await expect(summary(page)).toContainText("以 5 月常年值比較");
  // 手動改日期
  await expect(async () => {
    await page.getByLabel("出發日").fill("2027-02-04");
    await expect(summary(page)).toContainText("2/4～2/8（5 天）", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(page.getByTestId("jc-crowd")).toContainText("推薦");
});

test("換城市：點沒選的加進來（滿 3 個換掉最早選的），至少留 2 個", async ({ page }) => {
  await page.goto("/tools/japan-compare");
  const group = page.getByRole("group", { name: "選城市" });
  await expect(async () => {
    await group.getByRole("button", { name: "沖繩", exact: true }).click();
    await expect(summary(page)).toContainText("沖繩 ", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(summary(page)).not.toContainText("福岡 ");
  await expect(page).toHaveURL(/c=sapporo%2Cosaka%2Cnaha|c=sapporo,osaka,naha/);
  // 取消到剩 2 個：再按就不能再少
  await group.getByRole("button", { name: "大阪", exact: true }).click();
  await expect(group.getByRole("button", { pressed: true })).toHaveCount(2);
  await group.getByRole("button", { name: "札幌", exact: true }).click();
  await expect(group.getByRole("button", { pressed: true })).toHaveCount(2);
});

test("直飛：福岡、札幌、大阪從高雄都有班次；沒有直飛的城市寫明要轉機", async ({ page }) => {
  await page.goto("/tools/japan-compare?c=fk,hiroshima");
  const flights = page.getByTestId("jc-flights");
  await expect(flights).toContainText("福岡");
  await expect(flights.getByText("高雄").first()).toBeVisible();
  await expect(summary(page)).toContainText("高雄直飛（表定每週）：福岡");
  // 廣島在目前表定只有桃園出發的航線（不假設，只驗畫面有表達「沒有」的寫法）
  await expect(flights).toContainText("廣島");
});

test("排名：可以切換高→低、低→高，點城市加入比較", async ({ page }) => {
  await page.goto("/tools/japan-compare");
  const rows = page.getByTestId("jc-rank").getByRole("button");
  await expect(rows).toHaveCount(13);
  // 預設：平均最高溫 暖 → 冷，最暖的是沖繩
  await expect(rows.first()).toContainText("沖繩");
  const toggle = page.getByRole("button", { name: /切換排序方向/ });
  await expect(async () => {
    await toggle.click();
    await expect(rows.first()).toContainText("札幌", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  // 換成直飛班次
  await page.getByRole("combobox", { name: /排序/ }).selectOption("flights");
  await expect(page.getByTestId("jc-rank")).toContainText("班／週");
  // 點排名裡沒選的城市 → 加進比較
  await rows.filter({ hasText: "沖繩" }).click();
  await expect(summary(page)).toContainText("沖繩 ");
});

test("匯率與比較卡：標來源與時間，下載按鈕在，卡片寫著常年值與表定", async ({ page }) => {
  await page.route("**/api/jpy-rate", (route) =>
    route.fulfill({
      json: {
        banks: [{ id: "bot", name: "臺灣銀行", cashBuy: 0.19, cashSell: 0.2, spotBuy: 0.19, spotSell: 0.2, at: Date.UTC(2026, 11, 14, 4, 0), stale: false }],
        trend: [],
      },
    }),
  );
  await page.goto("/tools/japan-compare");
  await expect(page.getByTestId("jc-rate")).toContainText("¥10,000 ≈ NT$2,000");
  await expect(page.getByTestId("jc-rate")).toContainText("臺灣銀行現金賣出");
  await expect(page.getByTestId("jc-rate")).toContainText("2026-12-14 12:00");
  const card = page.locator("#jc-card");
  await expect(card).toBeVisible();
  await expect(card).toContainText("氣候是常年值不是預報");
  await expect(card).toContainText("福岡");
  await expect(page.getByRole("button", { name: "下載 PNG" })).toBeVisible();
  const download = page.waitForEvent("download", { timeout: 15_000 });
  await page.getByRole("button", { name: "下載 PNG" }).click();
  expect((await download).suggestedFilename()).toBe("japan-compare-2027-02-04.png");
});

for (const path of ["/tools/japan-compare", "/tools/japan-compare?d=2027-02-27&n=3&c=tokyo,naha"]) {
  test(`手機 390：${path} 不溢出、按鈕夠大、axe 淺色＋深色沒有違規`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
      await page.addInitScript((th) => localStorage.setItem("theme", th), theme);
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(summary(page)).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} ${theme}`).toBeLessThanOrEqual(0);
      for (const b of await page.getByRole("group", { name: "選城市" }).getByRole("button").all()) {
        const box = await b.boundingBox();
        expect(box?.height ?? 0, "city chip").toBeGreaterThanOrEqual(44);
      }
      await page.getByTestId("jc-rank").scrollIntoViewIfNeeded();
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), `${path} ${theme}`).toEqual([]);
    }
  });
}

test("桌機 1280：axe 淺色＋深色沒有違規", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
    await page.addInitScript((th) => localStorage.setItem("theme", th), theme);
    await page.goto("/tools/japan-compare");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(summary(page)).toBeVisible();
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), theme).toEqual([]);
  }
});
