import { test, expect, type Page } from "@playwright/test";
import { gotoIsland } from "./helpers";

// 2026-12-14：日本 47 都道府縣・台灣人住宿熱度地圖（/tools/japan-stays）。數字、排行、比較的算法在 features/japan-stays/lib/model.test.ts，
// 解析觀光廳 Excel 在 scripts/test_build_japan_stays.py；這裡看頁面接得對：第一屏答案、地圖可點可用鍵盤、手機方塊地圖每格點得到。
// 工具頁沒有 data-hydrated：用 gotoIsland 等地圖被 React 接管。

const geoPath = (page: Page, code: string) => page.locator(`.jm-geo path[data-code="${code}"]`);
const detail = (page: Page) => page.locator("#stays-detail-title");

test.describe("日本住宿熱度地圖（桌機）", () => {
  const errors: string[] = [];
  test.beforeEach(async ({ page }) => {
    errors.length = 0;
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoIsland(page, "/tools/japan-stays", '.jm-geo path[data-code="40"]');
  });

  test("第一屏：標題、前 5 縣答案、47 縣地圖；FAQ、出處與加工註記；沒有 console 錯誤", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toContainText("台灣人住宿熱度地圖");
    const top = page.getByRole("list", { name: /台灣人住宿人泊最多的 5 個都道府縣/ });
    await expect(top.locator("li")).toHaveCount(5);
    await expect(top).toContainText("東京都");
    await expect(page.locator('.jm-geo path[role="button"]')).toHaveCount(47);
    await expect(detail(page)).toContainText("福岡縣"); // 預設選福岡
    await expect(page.locator("#tool-faq-title")).toBeVisible();
    await page.locator("details[data-tool-footer] > summary").first().click();
    await expect(page.getByText("公共データ利用規約").first()).toBeVisible();
    await expect(page.getByText("加工註記").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("點地圖上的長野（沖繩是一串小島、框的中心是海，不拿來點） → 明細換成長野縣，有去年同月與 2019 同月兩個比較", async ({ page }) => {
    await geoPath(page, "20").click();
    await expect(detail(page)).toContainText("長野縣");
    const art = page.locator('article[aria-labelledby="stays-detail-title"]');
    await expect(art).toContainText("比去年同月");
    await expect(art).toContainText("比2019 年同月");
    await expect(art.locator("svg rect").first()).toBeVisible(); // 近兩年長條圖（整份歷史載入後）
  });

  test("鍵盤：Tab 進地圖只有一個停靠點，方向鍵移動、Enter 選取", async ({ page }) => {
    const stop = page.locator('.jm-geo path[tabindex="0"]');
    await expect(stop).toHaveCount(1);
    await stop.focus();
    await page.keyboard.press("ArrowLeft");
    const focused = page.locator(".jm-geo path:focus");
    const code = await focused.getAttribute("data-code");
    expect(code).not.toBe("40");
    await page.keyboard.press("Enter");
    await expect(focused).toHaveAttribute("aria-pressed", "true");
  });

  test("切換韓國：標題跟著變；排行可切低→高、可列入誤差大的縣", async ({ page }) => {
    await page.getByRole("button", { name: "韓國", exact: true }).click();
    await expect(page.locator("#stays-app-title")).toContainText("韓國人");
    await expect(page.locator("#stays-rank-title")).toContainText("韓國人最愛住哪裡");
    await page.getByRole("button", { name: "切換排序方向" }).click();
    await expect(page.locator("#stays-rank-title")).toContainText("最少去的地方");
    const rows = page.locator('section[aria-labelledby="stays-rank-title"] ol > li');
    await page.getByRole("button", { name: /顯示全部/ }).click();
    const before = await rows.count();
    const box = page.getByRole("checkbox", { name: /列入誤差大的縣/ });
    if (await box.count()) {
      await box.check();
      expect(await rows.count()).toBeGreaterThan(before);
      await expect(rows.filter({ hasText: "誤差大" }).first()).toBeVisible();
    }
  });

  test("換月份到 2019 年 9 月：明細與排行跟著換；點排行的縣會選到它", async ({ page }) => {
    await page.getByRole("combobox").first().selectOption("2019-09");
    await expect(page.locator("article").getByText("2019 年 9 月・觀光廳第 2 次速報")).toBeVisible();
    await page.locator('section[aria-labelledby="stays-rank-title"] ol > li button').nth(2).click();
    const name = await page.locator('section[aria-labelledby="stays-rank-title"] ol > li button[aria-pressed="true"] span').nth(1).innerText();
    await expect(detail(page)).toContainText(name.replace("誤差大", "").trim());
  });
});

// 方塊地圖撐滿內容寬（左右各 24px padding）：390 寬每格約 35px、360 寬約 32px；格子裡的字不能被裁掉；
// 格子小於 44px，所以下面的排行（每列一個按鈕、可顯示全部 47 縣）是點得到的替代清單。
for (const width of [390, 360]) {
  test.describe(`日本住宿熱度地圖（手機 ${width}）`, () => {
    test.use({ viewport: { width, height: 844 } });

    test("方塊地圖：47 格撐滿內容寬、每格 ≥ 30px、字沒被裁；點東京 → 左上摘要與明細換成東京都；選取不改格子大小", async ({ page }) => {
      await gotoIsland(page, "/tools/japan-stays", '.jm-tiles button[data-code="13"]');
      await expect(page.locator(".jm-geo")).toBeHidden();
      const tiles = page.locator(".jm-tiles button.jm-tile");
      await expect(tiles).toHaveCount(47);
      const grid = (await page.locator(".jm-tiles .jm-grid").boundingBox())!;
      expect(grid.width).toBeGreaterThanOrEqual(width - 48 - 1);
      const sizes = await tiles.evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          const s = el.querySelector("span")!;
          return { code: el.getAttribute("data-code"), w: r.width, h: r.height, x: r.x, clipped: s.scrollWidth > s.clientWidth + 0.5 || s.getBoundingClientRect().width > r.width };
        }),
      );
      for (const s of sizes) {
        expect(s.w, s.code ?? "").toBeGreaterThanOrEqual(30);
        expect(s.h, s.code ?? "").toBeGreaterThanOrEqual(30);
        expect(s.x).toBeGreaterThanOrEqual(0);
        expect(s.x + s.w).toBeLessThanOrEqual(width);
        expect(s.clipped, `${s.code} 的字被裁掉`).toBe(false);
      }
      const tokyo = page.locator('.jm-tiles button[data-code="13"]');
      const before = (await tokyo.boundingBox())!;
      await tokyo.click();
      await expect(tokyo).toHaveAttribute("aria-pressed", "true");
      expect((await tokyo.boundingBox())!.width).toBeCloseTo(before.width, 1);
      await expect(page.locator(".jm-corner")).toContainText("東京都");
      await expect(detail(page)).toContainText("東京都");
      // 替代清單：排行每列都是按鈕，顯示全部後 47 縣都在（誤差大的另外可列入）
      const rank = page.locator('section[aria-labelledby="stays-rank-title"]');
      await rank.getByRole("button", { name: /顯示全部/ }).click();
      expect(await rank.locator("ol > li button").count()).toBeGreaterThanOrEqual(40);
      // 整頁沒有橫向捲動
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  });
}
