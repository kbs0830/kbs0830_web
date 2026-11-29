import { test, expect } from "@playwright/test";

// 台灣選舉地圖（2026-11-29 MVP）：入口頁 /tools/election-map ＋ 靜態互動 App（public/apps/election-map/）。
// 兩個回歸：①投票率模式下點縣市，不能被瀏覽器的對焦外框（outline: auto）畫成蓋住整張地圖的大圓；②選中新北後，台北（新北裡面的洞）還要點得到。
const APP = "/apps/election-map/index.html";

test.describe("選舉地圖入口頁", () => {
  test("有標題、開啟地圖連結、授權顯名聲明", async ({ page }) => {
    await page.goto("/tools/election-map"); // 子頁面沒有 data-hydrated（只有首頁有），不用 gotoReady
    await expect(page.getByRole("heading", { level: 1, name: "台灣選舉地圖" })).toBeVisible();
    await expect(page.getByRole("link", { name: /開啟互動地圖/ }).first()).toHaveAttribute("href", APP);
    await expect(page.getByText("政府資料開放授權條款", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("data.gov.tw/license")).toBeVisible();
  });
  test("在小工具清單與 sitemap 裡", async ({ page, request }) => {
    await page.goto("/tools");
    await expect(page.getByRole("link", { name: /台灣選舉地圖/ }).first()).toBeVisible();
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml).toContain("/tools/election-map");
    expect(xml).not.toContain("/apps/election-map");
  });
});

test.describe("選舉地圖 App", () => {
  test.beforeEach(async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    (page as unknown as { __errors: string[] }).__errors = errors;
    await page.goto(APP, { waitUntil: "networkidle" });
  });

  test("載入後有 22 個縣市、沒有 console 錯誤、帶 noindex", async ({ page }) => {
    await expect(page.locator("#svg path")).toHaveCount(22);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
    expect((page as unknown as { __errors: string[] }).__errors).toEqual([]);
  });

  test("投票率模式下點縣市：地圖還在、沒有被大圓蓋住", async ({ page }) => {
    await page.getByRole("button", { name: "投票率" }).click();
    const nantou = page.locator('#svg path[data-k="南投縣"]');
    await nantou.click();
    await expect(page.locator("#panel h2")).toHaveText("南投縣");
    // 對焦外框要關掉（outline: auto 會在 SVG 上畫成超大的圓）
    const outline = await page.evaluate(() => getComputedStyle(document.activeElement as Element).outlineStyle);
    expect(outline).toBe("none");
    // 另一個縣市仍然點得到（沒有被蓋住）
    await page.locator('#svg path[data-k="花蓮縣"]').click();
    await expect(page.locator("#panel h2")).toHaveText("花蓮縣");
  });

  test("選中新北後，台北（新北裡面的洞）仍然點得到", async ({ page }) => {
    await page.locator('#svg path[data-k="新北市"]').click();
    await expect(page.locator("#panel h2")).toHaveText("新北市");
    const hit = await page.evaluate(() => {
      const r = document.querySelector('#svg path[data-k="台北市"]')!.getBoundingClientRect();
      return (document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) as SVGElement | null)?.dataset.k;
    });
    expect(hit).toBe("台北市");
  });

  test("看鄉鎮：台北市有 12 個行政區；切到總統、公投、議員、村里長都能載入", async ({ page }) => {
    await page.locator('#svg path[data-k="台北市"]').click();
    await page.getByRole("button", { name: /看鄉鎮/ }).click();
    await expect(page.locator("#svg path")).toHaveCount(12);
    for (const name of ["總統", "公投", "議員", "村里長", "立委"]) {
      await page.locator("#dsSeg").getByRole("button", { name, exact: true }).click();
      await expect(page.locator("#svg path").first()).toBeVisible();
    }
  });

  test("手機：第一屏看得到地圖，底部抽屜收合／展開", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(APP, { waitUntil: "networkidle" });
    const box = await page.locator("#svg").boundingBox();
    expect(box && box.y < 400).toBeTruthy(); // 地圖從第一屏就開始
    const panel = page.locator("#panel");
    const collapsed = (await panel.boundingBox())!.height;
    expect(collapsed).toBeLessThan(120);
    await page.locator("#panel .ph h2").click();
    await expect(panel).toHaveClass(/open/);
    // max-height 有 0.3 秒的過場動畫，等它長到位
    await expect.poll(async () => (await panel.boundingBox())!.height).toBeGreaterThan(300);
  });
});
