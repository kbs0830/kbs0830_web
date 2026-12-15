import { test, expect, type Page } from "@playwright/test";
import { gotoIsland } from "./helpers";

// 2026-12-15：日本 47 都道府縣踏破地圖（/tools/japan-visited）。編碼、稱號、制霸、台灣人視角的算法在 features/japan-visited/lib/model.test.ts；
// 這裡看頁面接得對：點縣 → 踏破率變、存進 localStorage 與網址 ?v=、分享連結打開是唯讀、分享圖下載成 PNG、手機方塊地圖與 44px 清單。
// 工具頁沒有 data-hydrated：用 gotoIsland 等地圖被 React 接管。

const PATH = "/tools/japan-visited";
const rate = (page: Page) => page.getByTestId("visited-rate");
const visited = (page: Page, n: number) => expect(rate(page)).toHaveAttribute("data-visited", String(n));
const geo = (page: Page, code: string) => page.locator(`.jm-geo path[data-code="${code}"]`);

test.describe("日本踏破地圖（桌機）", () => {
  const errors: string[] = [];
  test.beforeEach(async ({ page }) => {
    errors.length = 0;
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoIsland(page, PATH, '.jm-geo path[data-code="40"]');
  });

  test("第一屏就有地圖；點縣 → 踏破率與稱號變、網址帶 ?v=、重新整理還在；同一種再點一次＝取消", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toContainText("踏破地圖");
    await expect(page.locator('.jm-geo path[role="button"]')).toHaveCount(47);
    const box = (await geo(page, "40").boundingBox())!;
    expect(box.y).toBeLessThan(900); // 福岡在第一屏
    await visited(page, 0);
    await expect(page.getByTestId("visited-tier")).toContainText("日本旅行準備中");

    // 預設筆刷「玩過」：點福岡、長野
    await geo(page, "40").click();
    await geo(page, "20").click();
    await visited(page, 2);
    await expect(rate(page)).toContainText("4%");
    await expect(page.getByTestId("visited-tier")).toContainText("日本初心者");
    await expect(geo(page, "40")).toHaveAttribute("aria-label", "福岡縣：玩過");
    // 換筆刷「住過」再點福岡
    await page.getByRole("group", { name: "點地圖時標成" }).getByRole("button", { name: "住過" }).click();
    await geo(page, "40").click();
    await expect(geo(page, "40")).toHaveAttribute("aria-label", "福岡縣：住過");
    expect(new URL(page.url()).searchParams.get("v")).toBeTruthy();
    await expect(page.getByTestId("visited-coverage")).not.toContainText("有 0 晚");

    await page.reload();
    await gotoIsland(page, PATH, '.jm-geo path[data-code="40"]');
    await expect(geo(page, "40")).toHaveAttribute("aria-label", "福岡縣：住過");
    await visited(page, 2);

    // 同一種（住過）再點一次＝取消
    await page.getByRole("group", { name: "點地圖時標成" }).getByRole("button", { name: "住過" }).click();
    await geo(page, "40").click();
    await expect(geo(page, "40")).toHaveAttribute("aria-label", "福岡縣：沒去過");
    await visited(page, 1);
    expect(errors).toEqual([]);
  });

  test("九州・沖繩 8 縣全去（用清單標，沖繩在地圖上是一串小島）→ 制霸；八地方可以切低→高", async ({ page }) => {
    const list = page.getByTestId("visited-list");
    await list.locator("summary").click();
    for (const zh of ["福岡縣", "佐賀縣", "長崎縣", "熊本縣", "大分縣", "宮崎縣", "鹿兒島縣", "沖繩縣"]) await list.getByRole("button", { name: `${zh}：路過` }).click();
    await visited(page, 8);
    await expect(page.getByRole("list", { name: "制霸的地方" })).toContainText("九州・沖繩制霸");
    const regions = page.getByTestId("visited-regions").locator("li");
    await expect(regions.first()).toContainText("九州・沖繩");
    await page.getByRole("button", { name: /切換排序方向/ }).click();
    await expect(regions.last()).toContainText("九州・沖繩");
  });

  test("分享圖：下載 PNG；分享連結打開是唯讀，可以存成我的", async ({ page, browser }) => {
    // 實際形狀地圖上東京、大阪太小（中心點會落在鄰縣上），桌機測試點大一點的縣；小縣在手機測試用清單點
    await geo(page, "40").click();
    await geo(page, "20").click();
    await page.getByLabel(/暱稱/).fill("測試員");
    await expect(page.locator("#japan-visited-card")).toContainText("測試員 的日本 47 都道府縣踏破地圖");
    const [png] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "下載 PNG" }).click()]);
    expect(png.suggestedFilename()).toBe("japan-visited-2.png");
    const url = (await page.getByTestId("visited-url").innerText()).trim();
    expect(url).toContain("?v=");
    expect(url).toContain("n=");

    // 另一個人（新的 context，沒有 localStorage）打開分享連結
    const other = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p2 = await other.newPage();
    await gotoIsland(p2, new URL(page.url()).origin + new URL(url).pathname + new URL(url).search, '.jm-geo path[data-code="13"]');
    await expect(p2.getByTestId("visited-shared")).toContainText("測試員");
    await visited(p2, 2);
    await geo(p2, "01").click(); // 唯讀：不會改
    await visited(p2, 2);
    await p2.getByRole("button", { name: "存成我的地圖" }).click();
    await expect(p2.getByTestId("visited-shared")).toHaveCount(0);
    await geo(p2, "01").click();
    await visited(p2, 3);
    await other.close();
  });
});

for (const width of [390, 360]) {
  test.describe(`日本踏破地圖（手機 ${width}）`, () => {
    test.use({ viewport: { width, height: 844 } });

    test("方塊地圖在第一屏、點東京踏破率變；清單每顆按鈕 44px；沒有橫向捲動", async ({ page }) => {
      await gotoIsland(page, PATH, '.jm-tiles button[data-code="13"]');
      await expect(page.locator(".jm-geo")).toBeHidden();
      await expect(page.locator(".jm-tiles button.jm-tile")).toHaveCount(47);
      const tokyo = page.locator('.jm-tiles button[data-code="13"]');
      expect((await tokyo.boundingBox())!.y).toBeLessThan(844);
      await tokyo.click();
      await expect(page.getByTestId("visited-corner")).toContainText("2%");
      await expect(page.getByTestId("visited-corner")).toContainText("東京都：玩過");

      // 清單後備：香川標成住過
      const list = page.getByTestId("visited-list");
      await list.locator("summary").click();
      const btn = list.getByRole("button", { name: "香川縣：住過" });
      const b = (await btn.boundingBox())!;
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
      await btn.click();
      await expect(page.getByTestId("visited-corner")).toContainText("4%");
      await expect(page.locator('.jm-tiles button[data-code="37"]')).toHaveAttribute("aria-label", "香川縣：住過");

      const dl = (await page.getByRole("button", { name: "下載 PNG" }).boundingBox())!;
      expect(dl.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  });
}
