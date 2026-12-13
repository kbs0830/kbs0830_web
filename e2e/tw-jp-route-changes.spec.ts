import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
// 工具頁沒有 data-hydrated：用 page.goto，互動用 toPass 等 hydration（照 koyo.spec 的寫法）
// 網址參數（?tw=KHH…）用 useSyncExternalStore 讀，所以伺服器輸出的是未篩選的完整時間軸（有一個測試直接看 HTML 確認）

// 台日直飛航線變化（2026-12-13）：/tools/tw-jp-route-changes。算法在 features/tw-jp-route-changes/lib、scripts/lib/route-changes.js 的單元測試驗；
// 班表每週更新，所以這裡不寫死哪條航線，只驗關係：篩了之後每一筆都符合、點週只剩那週、排序方向相反、第一屏有白話結論、手機不溢出。

const events = (page: Page) => page.getByTestId("rc-event");
const count = async (page: Page) => events(page).count();

/** 點到 hydration 完成為止：點一次看按鈕狀態有沒有變 */
async function pressUntil(page: Page, name: string | RegExp) {
  await expect(async () => {
    const b = page.getByRole("button", { name }).first();
    await b.click();
    await expect(b).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

test("第一屏：有白話結論、有機場篩選與每週長條圖、有時間軸", async ({ page }) => {
  await page.goto("/tools/tw-jp-route-changes");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("台日直飛航線變化");
  await expect(page.getByTestId("rc-headline")).toContainText("的表定班表有");
  await expect(page.getByTestId("rc-detail")).toContainText("新開");
  await expect(page.getByTestId("rc-chart").locator("[data-week-bar]").first()).toBeAttached();
  expect(await count(page)).toBeGreaterThan(5);
  // 資料範圍要寫清楚：未來班表、不是歷史、沒排到不算停飛
  await expect(page.getByTestId("rc-range")).toContainText("不是已經發生的歷史");
  await expect(page.getByTestId("rc-range")).toContainText("不算停飛");
});

test("篩台灣機場：每一筆都是那個機場，數字跟著變，網址可分享", async ({ page }) => {
  await page.goto("/tools/tw-jp-route-changes");
  const all = await count(page);
  await pressUntil(page, "高雄");
  await expect(page).toHaveURL(/tw=KHH/);
  const n = await count(page);
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(all);
  const tws = await events(page).evaluateAll((els) => els.map((e) => e.getAttribute("data-tw")));
  expect(new Set(tws)).toEqual(new Set(["KHH"]));
  await expect(page.getByTestId("rc-count")).toHaveText(`${n} 項`);
  await expect(page.getByTestId("rc-headline")).toContainText("高雄");
  // 高雄的班表只排到 2 月底：資料範圍要講
  await expect(page.getByTestId("rc-cutoff")).toContainText("高雄的班表只排到");

  // 重新整理，條件還在
  await page.reload();
  await expect(events(page)).toHaveCount(n);
  await expect(page.getByRole("button", { name: "高雄" }).first()).toHaveAttribute("aria-pressed", "true");
});

test("篩日本機場與變化類型", async ({ page }) => {
  await page.goto("/tools/tw-jp-route-changes");
  const sel = page.getByTestId("rc-jp");
  // 挑清單裡第一個日本機場（選項依事件數多到少）
  const value = await sel.locator("option").nth(1).getAttribute("value");
  expect(value).toBeTruthy();
  await expect(async () => {
    await sel.selectOption(value!);
    await expect(page).toHaveURL(new RegExp(`jp=${value}`), { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  const jps = await events(page).evaluateAll((els) => els.map((e) => e.getAttribute("data-jp")));
  expect(jps.length).toBeGreaterThan(0);
  expect(new Set(jps)).toEqual(new Set([value]));

  await sel.selectOption("");
  await pressUntil(page, /^新開 \d+$/);
  const kinds = await events(page).evaluateAll((els) => els.map((e) => e.getAttribute("data-kind")));
  expect(kinds.length).toBeGreaterThan(0);
  expect(new Set(kinds)).toEqual(new Set(["start"]));
});

test("時間軸：點一週的長條只看那一週，再點一次回到全部", async ({ page }) => {
  await page.goto("/tools/tw-jp-route-changes");
  const all = await count(page);
  const bar = page.locator("[data-week-bar]:not([disabled])").first();
  const week = await bar.getAttribute("data-week-bar");
  await expect(async () => {
    await bar.click();
    await expect(bar).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  const weeks = await events(page).evaluateAll((els) => els.map((e) => e.getAttribute("data-week")));
  expect(weeks.length).toBeGreaterThan(0);
  expect(new Set(weeks)).toEqual(new Set([week]));
  await bar.click();
  expect(await count(page)).toBe(all);
});

test("排序：日期早→晚、晚→早；變動班數大→小", async ({ page }) => {
  await page.goto("/tools/tw-jp-route-changes");
  const weekOrder = () => events(page).evaluateAll((els) => els.map((e) => e.getAttribute("data-week")!));
  const asc = await weekOrder();
  expect([...asc].sort()).toEqual(asc);
  await expect(async () => {
    await page.getByRole("button", { name: /切換排序方向/ }).click();
    await expect(page).toHaveURL(/sort=date\.desc/, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  const desc = await weekOrder();
  expect([...desc].sort().reverse()).toEqual(desc);

  await page.getByRole("combobox", { name: /排序/ }).selectOption("size");
  await expect(page).toHaveURL(/sort=size\.desc/);
  // 變動班數排序不分組：時間軸變成一個平面清單
  await expect(page.locator("[data-week-group]")).toHaveCount(0);
  expect(await count(page)).toBeGreaterThan(5);
});

test("點一筆展開：班號與看全部直飛的連結", async ({ page }) => {
  await page.goto("/tools/tw-jp-route-changes");
  const first = events(page).first();
  await expect(async () => {
    await first.locator("summary").click();
    await expect(first.locator("details")).toHaveJSProperty("open", true, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(first).toContainText("班號：");
  await expect(first.getByRole("link", { name: /的全部直飛/ })).toHaveAttribute("href", /\/tools\/direct-flights-japan\/(tpe|tsa|khh|rmq|tnn)$/);
});

test("手機 390×844：第一屏有結論、不橫向溢出", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/tw-jp-route-changes");
  const head = page.getByTestId("rc-headline");
  await expect(head).toBeVisible();
  const box = await head.boundingBox();
  expect(box!.y + box!.height).toBeLessThan(844);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(0);
  // 長條圖 14 欄都放得進 390 寬、每欄至少 24px（點得到）
  const widths = await page.locator("[data-week-bar]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
  expect(widths.length).toBeGreaterThan(5);
  for (const w of widths) expect(w).toBeGreaterThanOrEqual(23.5);
});

test("axe：沒有嚴重或重大問題", async ({ page }) => {
  await page.goto("/tools/tw-jp-route-changes");
  await expect(page.getByTestId("rc-headline")).toBeVisible();
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);
});

test("伺服器輸出的 HTML 就有結論與時間軸（不靠 JavaScript）", async ({ request }) => {
  const html = await (await request.get("/tools/tw-jp-route-changes")).text();
  expect(html).toContain("的表定班表有");
  expect(html).toContain('data-testid="rc-event"');
});

test("sitemap 與 llms.txt 有這個工具", async ({ request }) => {
  const sm = await (await request.get("/sitemap.xml")).text();
  expect(sm).toContain("/tools/tw-jp-route-changes");
  const llms = await (await request.get("/llms.txt")).text();
  expect(llms).toContain("/tools/tw-jp-route-changes");
});

test("手機 320px：週長條圖自己橫向捲，整頁不橫向溢出、每欄仍 ≥ 24px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/tools/tw-jp-route-changes");
  await expect(page.getByTestId("rc-headline")).toBeVisible();
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(0);
  const widths = await page.locator("[data-week-bar]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
  for (const w of widths) expect(w).toBeGreaterThanOrEqual(23.5);
  // 圖比畫面寬時，捲動區本身可以橫向捲、提示文字出現
  const scrollable = await page.getByTestId("rc-chart-scroll").evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(scrollable).toBe(true);
  await expect(page.getByText("圖可以左右滑動看全部的週")).toBeVisible();
});
