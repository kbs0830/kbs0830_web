import { test, expect } from "@playwright/test";

// 2026-12-02：台灣自來水硬度地圖（/tools/water-hardness、/en/tools/water-hardness）。數值與分類在 lib/water/hardness.test.ts，這裡看頁面接得對。
// 子頁面沒有 data-hydrated，所以用 page.goto＋等地圖出現。

const countySel = (page: import("@playwright/test").Page) => page.locator(".wh-selects select").nth(0);
const townSel = (page: import("@playwright/test").Page) => page.locator(".wh-selects select").nth(1);

test.describe("自來水硬度地圖（中文）", () => {
  const errors: string[] = [];
  test.beforeEach(async ({ page }) => {
    errors.length = 0;
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("/tools/water-hardness", { waitUntil: "networkidle" });
    await expect(page.locator(".elx-map svg")).toBeVisible();
  });

  test("標題、地圖、圖例四級、FAQ、顯名聲明，沒有 console 錯誤", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toContainText("台灣自來水硬度地圖");
    await expect(page.locator(".wh-legend")).toContainText("軟水 ≤ 60");
    await expect(page.locator(".wh-legend")).toContainText("很硬 > 180");
    await expect(page.locator(".wh-legend")).toContainText("沒有資料");
    await expect(page.getByText("政府資料開放授權條款").first()).toBeVisible();
    await expect(page.locator("#tool-faq-title")).toBeVisible();
    expect((await page.content()).match(/"@type":"Dataset"/g)).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test("選縣市＋鄉鎮 → 顯示數值、分類、法定上限與來源", async ({ page }) => {
    await countySel(page).selectOption("新北市");
    await townSel(page).selectOption({ label: "板橋區" });
    const card = page.locator(".wh-result");
    await expect(card).toContainText("73.3");
    await expect(card).toContainText("中等硬度");
    await expect(card).toContainText("300 mg/L");
    await expect(card).toContainText("沒有附採樣日期");
  });

  test("搜尋鄉鎮名可直接選到；桃園區（新名稱）對得到舊底圖", async ({ page }) => {
    await page.getByRole("searchbox").fill("桃園區");
    await page.getByRole("button", { name: "桃園市桃園區", exact: true }).click();
    await expect(page.locator(".wh-result h2")).toContainText("桃園區");
    await expect(page.locator(".wh-result")).toContainText("92.9");
  });

  test("台北市：只列 3 座淨水場、說明沒有行政區對照；金門：這份資料沒有涵蓋", async ({ page }) => {
    await countySel(page).selectOption("台北市");
    await expect(page.locator(".wh-result")).toContainText("直潭淨水場");
    await expect(page.locator(".wh-result")).toContainText("沒有各行政區的對照");
    await countySel(page).selectOption("金門縣");
    await expect(page.locator(".wh-result")).toContainText("沒有涵蓋");
  });

  test("點地圖上的鄉鎮 → 上面的結果跟著變；灰色的點不動", async ({ page }) => {
    await countySel(page).selectOption("台南市");
    await expect(page.locator(".elx-map path").first()).toBeVisible();
    await page.locator('.elx-map path[aria-label*="安平"]').first().click();
    await expect(page.locator(".wh-result h2")).toContainText("安平區");
    await page.getByRole("button", { name: "看全台灣" }).click();
    const grey = page.locator('.elx-map path[aria-label*="台北市"][aria-disabled="true"]').first();
    await expect(grey).toHaveAttribute("aria-label", /沒有資料/);
  });

  test("手機寬度（390px）不橫向捲動、第一屏就有縣市與鄉鎮選單（≥44px）", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tools/water-hardness", { waitUntil: "networkidle" });
    const sel = countySel(page);
    const box = await sel.boundingBox();
    expect(box!.y + box!.height).toBeLessThan(844);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe("自來水硬度地圖（英文）", () => {
  test("英文頁：hreflang、選單可用、結果沒有漏翻的漢字", async ({ page }) => {
    await page.goto("/en/tools/water-hardness", { waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("soft or hard");
    await expect(page.locator(".elx-map svg")).toBeVisible();
    await countySel(page).selectOption("新北市");
    await townSel(page).selectOption({ label: "板橋區" });
    await expect(page.locator(".wh-result")).toContainText("Moderately hard");
    const bad = await page.evaluate(() => {
      const out: string[] = [];
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const el = n.parentElement;
        if (!el || el.closest("script, style, [lang='ja'], [lang='zh-Hant'], [hidden], dialog:not([open])")) continue;
        if (/[぀-ヿ㐀-鿿]/.test(n.textContent ?? "")) out.push((n.textContent ?? "").trim().slice(0, 40));
      }
      return out;
    });
    expect(bad).toEqual([]);
  });

  test("中英 hreflang 互相指", async ({ request }) => {
    const zh = await (await request.get("/tools/water-hardness")).text();
    const en = await (await request.get("/en/tools/water-hardness")).text();
    expect(zh.toLowerCase()).toContain('hreflang="en" href="https://kbs0830.com/en/tools/water-hardness"');
    expect(en.toLowerCase()).toContain('hreflang="zh-hant" href="https://kbs0830.com/tools/water-hardness"');
  });
});
