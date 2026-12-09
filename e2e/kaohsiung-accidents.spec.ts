import { test, expect } from "@playwright/test";

// 2026-11-30：高雄交通事故地圖（/tools/kaohsiung-accidents）。資料整理與篩選函式在 features/kaohsiung-accidents/lib/model.test.ts，這裡看頁面接得對不對。
// 子頁面沒有 data-hydrated（只有首頁的 KeyboardShortcuts 會加），所以用 page.goto、不用 gotoReady。

test.describe("高雄交通事故地圖", () => {
  const errors: string[] = [];
  test.beforeEach(async ({ page }) => {
    errors.length = 0;
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("/tools/kaohsiung-accidents", { waitUntil: "networkidle" });
    await expect(page.locator("figure svg").first()).toBeVisible();
  });

  test("有標題、地圖、熱點排行、說明與顯名聲明，沒有 console 錯誤", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toContainText("高雄交通事故地圖");
    await expect(page.getByRole("img", { name: /熱點地圖/ })).toBeVisible();
    await expect(page.locator("ol li button")).toHaveCount(15);
    await expect(page.getByText("件數多≠危險")).toBeVisible();
    await page.locator("details[data-tool-footer] > summary").first().click(); // 出處在預設收合的 <ToolNote>（6d729186 起）：先展開
    await expect(page.getByText(/政府資料開放授權條款/).first()).toBeVisible();
    await expect(page.getByText("座標不是每筆都能用")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("篩選：選年份、只看死亡事故，排行與數字會跟著變", async ({ page }) => {
    const first = () => page.locator("ol li button").first();
    const all = await first().innerText();
    await page.getByRole("group", { name: "年份" }).getByRole("button", { name: "2025", exact: true }).click();
    await expect(page.getByText(/排行 · 2025/)).toBeVisible();
    await page.getByRole("group", { name: "嚴重度" }).getByRole("button", { name: /只看死亡事故/ }).click();
    await expect(page.getByText(/排行 · 2025 · 死亡事故/)).toBeVisible();
    expect(await first().innerText()).not.toBe(all);
    // 熱度格跟著重畫
    await expect(page.locator("figure svg rect").first()).toBeVisible();
  });

  test("點排行的一列：地圖上標出那個位置、再點取消", async ({ page }) => {
    const row = page.locator("ol li button").first();
    await row.click();
    await expect(row).toHaveAttribute("aria-pressed", "true");
    await row.click();
    await expect(row).toHaveAttribute("aria-pressed", "false");
  });

  test("市區／全市切換不會讓地圖消失", async ({ page }) => {
    await page.getByRole("group", { name: "地圖範圍" }).getByRole("button", { name: /全市/ }).click();
    await expect(page.locator("figure svg path").first()).toBeVisible();
    await page.getByRole("group", { name: "地圖範圍" }).getByRole("button", { name: "市區" }).click();
    await expect(page.locator("figure svg rect").first()).toBeVisible();
  });

  test("一句結論（2026-12-03）：事故最多的路口、最常發生的時段；伺服器 HTML 就有（不用等資料）", async ({ page, request }) => {
    // React 會在相鄰的文字之間插 <!-- --> 註解，比對前先拿掉標籤
    const html = (await (await request.get("/tools/kaohsiung-accidents")).text()).replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, "");
    expect(html).toMatch(/最多的路口是/);
    expect(html).toMatch(/最常發生在/);
    expect(html).toMatch(/平均每天約/);
    await expect(page.getByText(/最多的路口是/).first()).toBeVisible();
  });

  test("地圖：熱度格有 5 級圖例（寫數字）；依行政區可點區看數字、選取寫進網址", async ({ page }) => {
    await expect(page.getByLabel("圖例")).toContainText("每格");
    expect(await page.locator("figure svg rect").count()).toBeGreaterThan(50);
    await page.getByRole("group", { name: "地圖呈現" }).getByRole("button", { name: "依行政區" }).click();
    await expect(page).toHaveURL(/map=district/);
    const first = page.locator("ol").first().locator("li button").first();
    await first.click();
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(/區中第 1 多/)).toBeVisible();
    await expect(page).toHaveURL(/d=/);
    // 重新整理還是同一個狀態
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByText(/區中第 1 多/)).toBeVisible();
  });

  test("手機 390：小字都 ≥ 12px、觸控鈕 ≥ 44px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tools/kaohsiung-accidents", { waitUntil: "networkidle" });
    await expect(page.locator("figure svg rect").first()).toBeVisible();
    const small = await page.evaluate(() => {
      const out: string[] = [];
      // 只看這一頁自己的內容（data-acc）；頁框、相關工具這些共用元件不在包 F 範圍
      for (const el of document.querySelectorAll("[data-acc] *")) {
        if (el.closest("svg")) continue; // SVG 裡的字隨地圖縮放
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
        if (!own || !(el as HTMLElement).offsetParent) continue;
        if (parseFloat(getComputedStyle(el).fontSize) < 12) out.push(`${el.tagName}.${el.className}`.slice(0, 60));
      }
      return out;
    });
    expect(small).toEqual([]);
    const chip = await page.getByRole("group", { name: "年份" }).getByRole("button").first().boundingBox();
    expect(chip!.height).toBeGreaterThanOrEqual(44);
  });

  test("手機寬度（390px）不會橫向捲動", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tools/kaohsiung-accidents", { waitUntil: "networkidle" });
    await expect(page.locator("figure svg").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test("事故資料檔只在這一頁載入（首頁、小工具清單都不抓）", async ({ page }) => {
  const loaded: string[] = [];
  page.on("response", (r) => loaded.push(r.url()));
  await page.goto("/tools", { waitUntil: "networkidle" });
  expect(loaded.some((u) => u.includes("/accidents/kaohsiung.json"))).toBe(false);
  await page.goto("/tools/open-data", { waitUntil: "networkidle" }); // 2026-12-03 起事故地圖收在「台灣開放資料」總覽裡
  expect(loaded.some((u) => u.includes("/accidents/kaohsiung.json"))).toBe(false);
  // 在 main 的分組清單裡找，理由見 air-travel-stats.spec.ts 同一條
  await expect(page.getByRole("main").locator('a[href="/tools/kaohsiung-accidents"]')).toBeVisible();
});
