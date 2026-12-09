import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
// 工具頁沒有 data-hydrated（只有首頁有），不能用 gotoReady：用 page.goto，互動用 toPass 等 hydration（照 power-bank.spec 的寫法）
// 串流時外殼與內容可能短暫同時在 DOM，定位一律 .first()

// 我的日本旅程（2026-12-09）：/tools/my-trip。句子的組法在 features/my-trip/lib/plan.test.ts 驗；這裡看畫面：
// 範例行程第一屏就有結論、網址參數可分享、改城市寫回網址與 localStorage、六塊都連回原工具、手機不溢出、axe。
// 測試站 JMA_QUAKE_OFFLINE=1 且沒有地震快照 → 地震那塊是「讀不到」的後備句。

const summary = (page: Page) => page.getByTestId("trip-summary").first();
const block = (page: Page, id: string) => page.getByTestId(id).first();

test("沒填過：範例行程（福岡），六塊結論都在，第一屏看得到摘要", async ({ page }) => {
  await page.goto("/tools/my-trip");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("我的日本旅程");
  await expect(summary(page)).toContainText("範例：");
  await expect(summary(page)).toContainText("5 天 4 夜，福岡");
  await expect(summary(page)).toBeInViewport();
  for (const id of ["trip-weather", "trip-holiday", "trip-season", "trip-jpy", "trip-quake", "trip-prep"]) await expect(block(page, id)).toBeVisible();
  await expect(block(page, "trip-weather")).toContainText("福岡");
  await expect(block(page, "trip-quake").getByRole("link", { name: /日本地震/ })).toHaveAttribute("href", "/tools/japan-earthquake");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/my-trip$/);
});

test("分享連結：2027 黃金週大阪＋東京，連假、台灣勞動節、插頭 50／60Hz 都對，每塊連回原工具", async ({ page }) => {
  await page.goto("/tools/my-trip?from=2027-05-01&to=2027-05-05&c=osaka,tokyo");
  await expect(summary(page)).toHaveText(/^5\/1（六）～5\/5（三），5 天 4 夜，大阪、東京；還有 \d+ 天出發。$/);
  await expect(summary(page)).not.toContainText("範例");
  await expect(block(page, "trip-holiday")).toContainText("碰到日本連假（5/1（六）～5/5（三） 5 天）");
  await expect(block(page, "trip-holiday")).toContainText("也碰到台灣勞動節連假");
  await expect(block(page, "trip-holiday").getByRole("link").first()).toHaveAttribute("href", "/tools/jp-holidays");
  await expect(block(page, "trip-season")).toContainText("不是櫻花季");
  await expect(block(page, "trip-weather")).toContainText("看往年平均");
  await expect(block(page, "trip-weather").getByRole("link", { name: /^大阪：5 月平均/ })).toHaveAttribute("href", "/tools/osaka-weather/5");
  await expect(block(page, "trip-prep")).toContainText("東京 50Hz、大阪 60Hz");
  const prepLinks = await block(page, "trip-prep").getByRole("link").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(prepLinks).toEqual(["/tools/japan-entry", "/tools/power-bank", "/tools/plug-check", "/tools/japan-tax#refund", "/tools/taiwan-customs"]);
  await expect(block(page, "trip-jpy").getByRole("link").last()).toHaveAttribute("href", "/tools/jpy");
});

test("改城市：寫回網址與 localStorage，重新打開沒帶參數也記得；清除後回到範例", async ({ page }) => {
  await page.goto("/tools/my-trip?from=2027-03-28&to=2027-04-02&c=tokyo");
  await expect(block(page, "trip-season")).toContainText("東京的行程碰到櫻花季");
  await expect(async () => {
    await page.getByRole("button", { name: "京都", exact: true }).first().click();
    await expect(page.getByRole("button", { name: "京都", exact: true }).first()).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(page).toHaveURL(/c=tokyo%2Ckyoto/);
  await expect(block(page, "trip-season")).toContainText("東京、京都的行程碰到櫻花季");

  // 網址參數裡只有日期與城市
  const keys = [...new URL(page.url()).searchParams.keys()];
  expect(keys.toSorted()).toEqual(["c", "from", "to"]);

  await page.goto("/tools/my-trip");
  await expect(summary(page)).toContainText("東京、京都");
  await expect(summary(page)).not.toContainText("範例");

  await page.getByRole("button", { name: "清除我的行程" }).first().click();
  await expect(summary(page)).toContainText("範例：");
  expect(await page.evaluate(() => localStorage.getItem("my-trip"))).toBe("");
});

test("改日期：出發日改到回程之後，回程跟著移、天數不變", async ({ page }) => {
  await page.goto("/tools/my-trip?from=2027-06-08&to=2027-06-11&c=fk");
  await expect(summary(page)).toContainText("4 天 3 夜");
  // 工具頁沒有 data-hydrated：hydration 前填的值留在 DOM，重試時填同一個值 React 不會觸發 onChange（滿載時常見）
  // ——每次重試都重新打開網址，從同一個起點（6/8～6/11）再填
  let first = true;
  await expect(async () => {
    if (!first) await page.goto("/tools/my-trip?from=2027-06-08&to=2027-06-11&c=fk");
    first = false;
    await page.getByLabel("出發日").first().fill("2027-06-20");
    await expect(summary(page)).toContainText("6/20（日）～6/23（三），4 天 3 夜", { timeout: 3000 });
  }).toPass({ timeout: 15_000 });
  await expect(page).toHaveURL(/from=2027-06-20&to=2027-06-23/);
});

test("手機 390：不溢出、城市按鈕 ≥ 44px、axe 沒有違規", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/tools/my-trip", "/tools/my-trip?from=2027-03-28&to=2027-04-02&c=tokyo,kyoto,sapporo,naha"]) {
    await page.goto(path);
    await expect(block(page, "trip-prep")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
    const box = await page.getByRole("button", { name: "福岡", exact: true }).first().boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), path).toEqual([]);
  }
});

test("深色模式：axe 沒有違規（城市按鈕選中、連結、地震讀不到的句子）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  for (const path of ["/tools/my-trip", "/tools/my-trip?from=2027-03-28&to=2027-04-02&c=tokyo,kyoto,sapporo,naha"]) {
    await page.goto(path);
    await expect(block(page, "trip-prep")).toBeVisible();
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`), path).toEqual([]);
  }
});
