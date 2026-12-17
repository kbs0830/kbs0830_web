import { test, expect } from "@playwright/test";

// 2026-12-02：台灣自來水硬度地圖（/tools/water-hardness、/en/tools/water-hardness）。數值與分類在 features/water-hardness/lib/hardness.test.ts，這裡看頁面接得對。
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
    await page.locator("details[data-tool-footer] > summary").first().click(); // 出處在預設收合的 <ToolNote>（6d729186 起）：先展開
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

  test("搜尋「大安」：除了台中市大安區，也列出台北市大安區並說明沒有資料；點進去看原因（B-25）", async ({ page }) => {
    await page.getByRole("searchbox").fill("大安");
    await expect(page.getByRole("button", { name: "台中市大安區", exact: true })).toBeVisible();
    const nd = page.getByTestId("wh-nodata-hit").first();
    await expect(nd).toContainText("台北市大安區");
    await expect(nd).toContainText("沒有資料");
    await nd.click();
    await expect(page.locator(".wh-result")).toContainText("沒有各行政區的對照");
  });

  test("手機（390px）：圖例與資料日期在地圖上方、第一屏看得到（B-25）", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tools/water-hardness", { waitUntil: "networkidle" });
    await expect(page.locator(".elx-map svg")).toBeVisible();
    const leg = page.locator(".wh-legend");
    const lb = await leg.boundingBox();
    const mb = await page.locator(".elx-map").boundingBox();
    expect(lb!.y + lb!.height).toBeLessThan(844);
    expect(lb!.y).toBeLessThan(mb!.y);
    await expect(leg).toContainText("資料集更新於");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test("滑鼠掃過鄉鎮地圖不會換掉選區，要點了才選（B-25 捲動誤觸）", async ({ page }) => {
    await page.goto("/tools/water-hardness?county=" + encodeURIComponent("高雄市") + "&town=" + encodeURIComponent("鳳山"), { waitUntil: "networkidle" });
    await expect(page.locator(".wh-result h2")).toContainText("鳳山區");
    const p = await page.locator('.elx-map path[aria-label*="小港"]').first().boundingBox();
    await page.mouse.move(p!.x + p!.width / 2, p!.y + p!.height / 2);
    await page.waitForTimeout(300);
    await expect(page.locator(".wh-result h2")).toContainText("鳳山區");
  });

  test("點地圖上的鄉鎮 → 上面的結果跟著變；灰色的點不動", async ({ page }) => {
    await countySel(page).selectOption("台南市");
    await expect(page.locator('.elx-map path[role="button"]').first()).toBeVisible();
    await page.locator('.elx-map path[aria-label*="安平"]').first().click();
    await expect(page.locator(".wh-result h2")).toContainText("安平區");
    await page.getByRole("button", { name: "回到全台" }).click();
    await expect(page.locator('.elx-map path[aria-label*="台南市"]')).toHaveAttribute("aria-label", /鄉鎮平均/);
    await expect(page.locator('.elx-map path[aria-label*="台北市"]')).toHaveAttribute("aria-label", /沒有鄉鎮數值/);
  });

  test("預設是縣市地圖：點縣市先看平均與範圍（寫明算法），「看各鄉鎮」才縮放進去；網址帶狀態", async ({ page }) => {
    await expect(page.locator('.elx-map path[role="button"]')).toHaveCount(22);
    await page.locator('.elx-map path[aria-label^="高雄市"]').click();
    const card = page.locator(".wh-sheet");
    await expect(card.locator("h2")).toHaveText("高雄市");
    await expect(card).toContainText("鄉鎮平均");
    await expect(card).toContainText("最低 71.1");
    await expect(card).toContainText("最高 293");
    await expect(card).toContainText("簡單平均");
    await expect(card).toContainText("蓋住了差異");
    expect(page.url()).not.toContain("county=");
    await page.getByRole("button", { name: "看各鄉鎮" }).click();
    await expect(page.locator('.elx-map path[role="button"]').nth(5)).toBeVisible();
    expect(await page.locator('.elx-map path[role="button"]').count()).toBeGreaterThan(30);
    expect(decodeURIComponent(page.url())).toContain("county=高雄市");
    await page.locator('.elx-map path[aria-label*="鳳山"]').first().click();
    await expect(page.locator(".wh-result h2")).toContainText("鳳山區");
    await expect(page.locator(".wh-result")).toContainText("鄉鎮簡單平均");
    expect(decodeURIComponent(page.url())).toContain("town=");
    // 分享網址：重新載入直接回到同一個鄉鎮
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator(".wh-result h2")).toContainText("鳳山區");
    await page.getByRole("button", { name: "回到全台" }).click();
    await expect(page.locator('.elx-map path[role="button"]')).toHaveCount(22);
    expect(page.url()).not.toContain("county=");
  });

  test("縣市表與鄉鎮表可切換排序：預設硬度高→低、低→高、名稱；按鈕 ≥44px", async ({ page }) => {
    const first = () => page.locator(".wh-tbl tbody tr").first().locator("th");
    await expect(first()).toHaveText("高雄市"); // 平均最高
    await page.getByRole("button", { name: "硬度低→高" }).click();
    await expect(first()).toHaveText("基隆市");
    await page.getByRole("button", { name: "名稱" }).click();
    await expect(first()).toHaveText("台北市");
    expect((await page.getByRole("button", { name: "硬度低→高" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.getByRole("button", { name: "硬度高→低" }).click();
    await countySel(page).selectOption("高雄市");
    await expect(first()).toContainText("旗山");
    await page.getByRole("button", { name: "硬度低→高" }).click();
    await expect(first()).not.toContainText("旗山");
  });

  test("沒有鄉鎮數值的縣市（台北市）：點進去說明原因、不假裝有平均", async ({ page }) => {
    await page.locator('.elx-map path[aria-label^="台北市"]').click();
    await expect(page.locator(".wh-sheet")).toContainText("直潭淨水場");
    await expect(page.locator(".wh-sheet")).not.toContainText("鄉鎮平均");
  });

  test("?county= 的分享網址直接開鄉鎮地圖", async ({ page }) => {
    await page.goto("/tools/water-hardness?county=" + encodeURIComponent("台南市") + "&town=" + encodeURIComponent("安平"), { waitUntil: "networkidle" });
    await expect(page.locator(".wh-result h2")).toContainText("安平區");
    await expect(page.getByRole("button", { name: "回到全台" })).toBeVisible();
  });

  test("手機（390px）：點縣市開底部抽屜，按鈕 ≥44px，不橫向捲動", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tools/water-hardness", { waitUntil: "networkidle" });
    await page.locator('.elx-map path[aria-label^="台中市"]').click();
    const sheet = page.locator(".wh-sheet");
    await expect(sheet).toBeVisible();
    const pos = await sheet.evaluate((el) => getComputedStyle(el).position);
    expect(pos).toBe("fixed");
    const go = await page.getByRole("button", { name: "看各鄉鎮" }).boundingBox();
    expect(go!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "看各鄉鎮" }).click();
    await expect(page.locator(".wh-sheet")).toHaveCount(0);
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

  test("英文頁：縣市地圖 → 點縣市看 township average → See townships", async ({ page }) => {
    await page.goto("/en/tools/water-hardness", { waitUntil: "networkidle" });
    await page.locator('.elx-map path[aria-label^="Kaohsiung"]').click();
    await expect(page.locator(".wh-sheet")).toContainText("Township average");
    await expect(page.locator(".wh-sheet")).toContainText("simple average");
    await page.getByRole("button", { name: "See townships" }).click();
    await expect(page.getByRole("button", { name: "Back to Taiwan" })).toBeVisible();
  });

  test("中英 hreflang 互相指", async ({ request }) => {
    const zh = await (await request.get("/tools/water-hardness")).text();
    const en = await (await request.get("/en/tools/water-hardness")).text();
    expect(zh.toLowerCase()).toContain('hreflang="en" href="https://kbs0830.com/en/tools/water-hardness"');
    expect(en.toLowerCase()).toContain('hreflang="zh-hant" href="https://kbs0830.com/tools/water-hardness"');
  });
});

// 2026-12-03 全站 UI/UX 健檢包 F：地圖只佔一個 Tab 停靠點（方向鍵在裡面移動），表格預設前 10 筆
test.describe("自來水硬度地圖：鍵盤與表格", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/tools/water-hardness", { waitUntil: "networkidle" });
    await expect(page.locator('.elx-map path[role="button"]')).toHaveCount(22);
  });

  test("鍵盤：Tab 一次進地圖、方向鍵移動且看得到對焦框、Enter 選取、再 Tab 一次就離開", async ({ page }) => {
    const stops = page.locator('.elx-map path[role="button"][tabindex="0"]');
    await expect(stops).toHaveCount(1); // 整張地圖只有一個 Tab 停靠點
    await stops.first().focus();
    await page.keyboard.press("ArrowDown");
    const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");
    const a = await focused();
    expect(a).not.toBe("");
    // 對焦框畫在最上層（不會被鄰居蓋住），也有鍵盤說明
    await expect(page.locator(".elx-map path.elx-ring")).toHaveCount(1);
    await expect(page.locator(".elx-kbd")).toBeVisible();
    await page.keyboard.press("ArrowDown");
    expect(await focused()).not.toBe(a);
    await page.keyboard.press("Enter");
    await expect(page.locator(".wh-sheet, .wh-result").first()).toBeVisible();
    // 下一個 Tab 已經不在地圖裡
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest(".elx-map"))).toBe(false);
  });

  test("縣市表預設前 10 筆、可以展開全部、再收回", async ({ page }) => {
    const rows = page.locator(".wh-tbl tbody tr");
    await expect(rows).toHaveCount(10);
    const more = page.locator(".wh-more button");
    await expect(more).toHaveText(/顯示全部 \d+ 筆/);
    await more.click();
    expect(await rows.count()).toBeGreaterThan(10);
    await page.locator(".wh-more button").click();
    await expect(rows).toHaveCount(10);
    const h = (await page.locator(".wh-more button").boundingBox())!.height;
    expect(h).toBeGreaterThanOrEqual(44);
  });
});

