import { test, expect, type Page } from "@playwright/test";

// 台灣選舉地圖（/tools/election-map）：2026-11-29 MVP 是獨立的靜態 App，2026-11-30 改寫成站內 React 元件（features/election-map/components/）。
// 回歸：①投票率模式下點縣市，不能被瀏覽器的對焦外框（outline: auto）畫成蓋住整張地圖的大圓；②選中新北後，台北（新北裡面的洞）還要點得到。
const MAP = '.elx-map svg path[role="button"]';
const pathOf = (page: Page, k: string) => page.locator(`${MAP}[aria-label^="${k}"]`);
const panelTitle = (page: Page) => page.locator(".elx-panel h2");

test.describe("選舉地圖入口頁", () => {
  test("有標題、互動地圖、授權顯名聲明", async ({ page }) => {
    await page.goto("/tools/election-map"); // 子頁面沒有 data-hydrated（只有首頁有），不用 gotoReady
    await expect(page.getByRole("heading", { level: 1, name: "台灣選舉地圖" })).toBeVisible();
    await expect(page.locator(".elx-map svg")).toBeVisible();
    // 出處說明在預設收合的 <ToolNote>（2026-12-07 工具頁頁尾瘦身 6d729186 起）：先展開再看
    await page.locator("details[data-tool-footer] > summary").first().click();
    await expect(page.getByText("政府資料開放授權條款", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("data.gov.tw/license").first()).toBeVisible(); // 中選會、戶政司各有一則顯名聲明，所以有兩個連結
  });
  test("第一張圖（最新一屆縣市長）與結論句在 HTML 裡就有，不等 JS 與 JSON；資料沒到前擋掉 JSON 也看得到", async ({ page, request }) => {
    // 2026-12-04 A21s LCP 修正（features/election-map/lib/first-view.ts）：build 時先算好預設狀態的地圖
    const html = await (await request.get("/tools/election-map")).text();
    expect(html).toContain('aria-label="全台灣縣市地圖"');
    expect((html.match(/<path[^>]+role="button"/g) ?? []).length).toBe(22);
    expect(html).toMatch(/class="elx-head"[^>]*>[\s\S]*?縣市長：/);
    // JSON 全部卡住：伺服器畫的那張圖照樣在，選舉地圖不顯示「載入中」
    await page.route("**/election/*.json", () => {});
    await page.goto("/tools/election-map");
    await expect(page.locator(MAP)).toHaveCount(22);
    await expect(page.locator(".elx-head")).toContainText("縣市長：");
    await expect(page.locator(".elx-map.elx-loading")).toHaveCount(0);
  });
  test("在小工具清單與 sitemap 裡，舊的靜態 App 已移除", async ({ page, request }) => {
    // 2026-12-10：台灣開放資料主題頁拆掉，選舉地圖直接列在 /tools 的「台灣資料地圖」組
    await page.goto("/tools");
    await expect(page.getByRole("main").locator('a[href="/tools/election-map"]').first()).toBeVisible();
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml).toContain("/tools/election-map");
    expect(xml).not.toContain("/apps/election-map");
    expect((await request.get("/apps/election-map/index.html")).status()).toBe(404);
  });
});

test.describe("選舉地圖", () => {
  const errors: string[] = [];
  test.beforeEach(async ({ page }) => {
    errors.length = 0;
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("/tools/election-map", { waitUntil: "networkidle" });
    await expect(page.locator(MAP)).toHaveCount(22);
  });

  test("載入後有 22 個縣市、沒有 console 錯誤、只載入需要的資料集", async ({ page }) => {
    expect(errors).toEqual([]);
    // 預設是縣市長：不該載入其他資料集（公投、村里長、立委都比較大）
    const loaded = await page.evaluate(() => performance.getEntriesByType("resource").map((e) => e.name));
    expect(loaded.some((u) => u.includes("/election/m.json"))).toBe(true);
    expect(loaded.some((u) => u.includes("/election/ref.json"))).toBe(false);
    expect(loaded.some((u) => u.includes("/election/v.json"))).toBe(false);
  });

  test("投票率模式下點縣市：地圖還在、沒有被大圓蓋住", async ({ page }) => {
    await page.getByRole("group", { name: "顯示內容" }).getByRole("button", { name: "投票率" }).click();
    await pathOf(page, "南投縣").click();
    await expect(panelTitle(page)).toHaveText("南投縣");
    // 對焦外框要關掉（outline: auto 會在 SVG 上畫成超大的圓）
    const outline = await page.evaluate(() => getComputedStyle(document.activeElement as Element).outlineStyle);
    expect(outline).toBe("none");
    // 另一個縣市仍然點得到（沒有被蓋住）
    await pathOf(page, "花蓮縣").click();
    await expect(panelTitle(page)).toHaveText("花蓮縣");
  });

  test("選中新北後，台北（新北裡面的洞）仍然點得到", async ({ page }) => {
    await pathOf(page, "新北市").click();
    await expect(panelTitle(page)).toHaveText("新北市");
    const hit = await page.evaluate(() => {
      const paths = [...document.querySelectorAll<SVGPathElement>('.elx-map svg path[role="button"]')];
      const r = paths.find((p) => p.getAttribute("aria-label")?.startsWith("台北市"))!.getBoundingClientRect();
      return (document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) as SVGElement | null)?.getAttribute("aria-label")?.split("：")[0];
    });
    expect(hit).toBe("台北市");
  });

  test("鍵盤（2026-12-03）：地圖只佔一個 Tab 停靠點；方向鍵往南北移動、Enter／空白鍵選取、看得到對焦框、Tab 一次離開", async ({ page }) => {
    // 只有目前選取的（預設台北市）是 Tab 停靠點
    const stops = page.locator(`${MAP}[tabindex="0"]`);
    await expect(stops).toHaveCount(1);
    await expect(stops).toHaveAttribute("aria-label", /^台北市/);
    // 從「跳到」選單往後按 Tab，下一站就是地圖（中間沒有別的地圖色塊）
    await page.getByRole("combobox", { name: "選擇縣市或鄉鎮" }).focus();
    await page.keyboard.press("Tab");
    const active = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label")?.split("：")[0] ?? "");
    expect(await active()).toBe("台北市");
    await expect(page.locator(".elx-map path.elx-ring")).toHaveCount(1);
    await expect(page.locator(".elx-kbd")).toBeVisible();
    // 往南走幾步：y 座標要變大（越來越南）
    const y = () => page.evaluate(() => (document.activeElement as SVGGraphicsElement).getBBox().y);
    const y0 = await y();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    expect(await y()).toBeGreaterThan(y0);
    const name = await active();
    await page.keyboard.press("Enter");
    await expect(panelTitle(page)).toHaveText(name);
    await expect(pathOf(page, name)).toHaveAttribute("aria-pressed", "true");
    // End＝最南邊，空白鍵也能選
    await page.keyboard.press("End");
    const south = await active();
    await page.keyboard.press(" ");
    await expect(panelTitle(page)).toHaveText(south);
    // 再按一次 Tab 就離開地圖
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest(".elx-map"))).toBe(false);
  });

  test("一句結論（2026-12-03）：寫出各黨拿下幾個縣市、跟上一屆比", async ({ page }) => {
    const head = page.locator(".elx-head");
    await expect(head).toContainText("縣市長");
    await expect(head).toContainText(/當選的是 .+ \d+ 個縣市/);
    await expect(head).toContainText(/跟 \d{4} 比/);
    // 切到公投：改寫同意／不同意
    await page.getByRole("group", { name: "選舉類型" }).getByRole("button", { name: "公投", exact: true }).click();
    await expect(head).toContainText(/個縣市同意較多/);
  });

  test("選取狀態寫進網址，分享的網址直接打開同一張圖（2026-12-03）", async ({ page }) => {
    await pathOf(page, "高雄市").click();
    await expect(page).toHaveURL(/u=%E9%AB%98%E9%9B%84%E5%B8%82|u=高雄市/);
    await page.goto("/tools/election-map?ds=P&c=" + encodeURIComponent("高雄市"), { waitUntil: "networkidle" });
    await expect(page.locator(MAP)).toHaveCount(38);
    await expect(page.getByRole("group", { name: "選舉類型" }).getByRole("button", { name: "總統", exact: true })).toHaveAttribute("aria-pressed", "true");
    // 打錯的縣市回到全台，不會卡在載入中
    await page.goto("/tools/election-map?c=" + encodeURIComponent("不存在縣"), { waitUntil: "networkidle" });
    await expect(page.locator(MAP)).toHaveCount(22);
  });

  test("看鄉鎮：台北市有 12 個行政區；切到總統、公投、議員、村里長、立委都能載入", async ({ page }) => {
    await pathOf(page, "台北市").click();
    await page.getByRole("button", { name: /看鄉鎮/ }).click();
    await expect(page.locator(MAP)).toHaveCount(12);
    for (const name of ["總統", "公投", "議員", "村里長", "立委"]) {
      await page.getByRole("group", { name: "選舉類型" }).getByRole("button", { name, exact: true }).click();
      await expect(page.locator(MAP).first()).toBeVisible();
      await expect(page.locator(".elx-error")).toHaveCount(0);
    }
    await page.getByRole("button", { name: "全台灣" }).click();
    await expect(page.locator(MAP)).toHaveCount(22);
  });

  test("公投：選案件後面板有同意率與歷屆表", async ({ page }) => {
    await page.getByRole("group", { name: "選舉類型" }).getByRole("button", { name: "公投", exact: true }).click();
    await expect(page.locator(".elx-case")).toBeVisible();
    await pathOf(page, "台北市").click();
    await expect(page.getByText("同意票占選舉人").first()).toBeVisible();
  });

  test("人口結構（2026-11-30）：人口檔在縣市界之後才抓、老年人口圖層與關係圖都能用", async ({ page }) => {
    const loaded = await page.evaluate(() => performance.getEntriesByType("resource").map((e) => e.name));
    expect(loaded.some((u) => u.includes("/election/pop.json"))).toBe(true);
    // 明細多一塊人口結構（人口檔載完才有）
    await expect(page.locator(".elx-panel").getByText(/人口結構/)).toBeVisible();
    // 「顯示」切到老年人口占比：圖例換成 65 歲以上占比、沒有灰色的縣市
    await page.getByRole("group", { name: "顯示內容" }).getByRole("button", { name: "老年人口占比" }).click();
    await expect(page.locator(".elx-legend")).toContainText("65 歲以上占比");
    await expect(page.locator(".elx-error")).toHaveCount(0);
    await expect(page.locator(".elx-map path.elx-nodata")).toHaveCount(0);
    // 往前選 2014 年（戶政司月資料 2018 年起）：全灰、說明寫原因
    await page.getByRole("group", { name: "年份" }).getByRole("button", { name: "2014", exact: true }).click();
    await expect(page.locator(".elx-note").first()).toContainText("2018 年起");
    await page.getByRole("group", { name: "年份" }).getByRole("button", { name: "2026", exact: true }).click();
    // 關係圖：有散布圖、相關係數，切橫軸會重算
    const rel = page.locator(".elx-rel");
    await expect(rel.getByRole("img", { name: /散布圖/ })).toBeVisible();
    // 白話一句在外面，r、ρ 這些統計數字收在展開區（附解釋）
    await expect(rel.locator(".elx-relsum")).not.toContainText("r =");
    await rel.locator(".elx-stat summary").click();
    await expect(rel.locator(".elx-stat")).toContainText("相關係數 r =");
    await expect(rel.locator(".elx-stat")).toContainText("從 −1 到 1");
    const before = await rel.locator(".elx-relsum").innerText();
    await rel.getByRole("group", { name: "橫軸：人口指標" }).getByRole("button", { name: "中位年齡" }).click();
    await expect(rel.getByRole("img", { name: /中位年齡與/ })).toBeVisible();
    expect(await rel.locator(".elx-relsum").innerText()).not.toBe(before);
    // 免責：地區層級、不能推論個人
    await expect(rel).toContainText("不是一個人");
  });

  test("人口與結果的關係：看鄉鎮（高雄市）也能畫、手機不會橫向捲動", async ({ page }) => {
    await pathOf(page, "高雄市").click();
    await page.getByRole("button", { name: /看鄉鎮/ }).click();
    await expect(page.locator(MAP)).toHaveCount(38);
    await expect(page.locator(".elx-rel svg circle")).toHaveCount(38);
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("列表：點一列選到那個縣市", async ({ page }) => {
    await page.locator(".elx-list tbody").getByRole("button", { name: "高雄市" }).click();
    await expect(panelTitle(page)).toHaveText("高雄市");
  });

  test("深色模式：地圖填色用主題變數，不是固定的淺色", async ({ page }) => {
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    const bg = await page.locator(".elx-map").evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).not.toBe("rgb(240, 237, 232)"); // 淺色的 --surface
  });

  test("手機 320×700（2026-12-03）：第一屏看得到地圖；控制列收成「篩選」鈕；明細不會一直蓋住後面的內容", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto("/tools/election-map", { waitUntil: "networkidle" });
    await expect(page.locator(MAP)).toHaveCount(22);
    const map = (await page.locator(".elx-map svg").boundingBox())!;
    expect(700 - map.y).toBeGreaterThan(200); // 地圖在第一屏露出至少 200px
    // 控制列收起來，按「篩選」才展開
    await expect(page.getByRole("group", { name: "選舉類型" })).toBeHidden();
    const filter = page.getByRole("button", { name: /篩選/ });
    expect((await filter.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await filter.click();
    await expect(filter).toHaveAttribute("aria-expanded", "true");
    await page.getByRole("group", { name: "選舉類型" }).getByRole("button", { name: "總統", exact: true }).click();
    await expect(page.locator(".elx-fbar")).toContainText("總統");
    // 捲到列表：明細抽屜已經留在地圖下面、不在畫面裡（不會蓋住列表）
    await page.locator(".elx-tblwrap").scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 400));
    const p = (await page.locator(".elx-panel").boundingBox())!;
    expect(p.y + p.height).toBeLessThanOrEqual(0);
    // 小區塊快選鈕 ≥ 44px
    await page.evaluate(() => window.scrollTo(0, 0));
    expect((await page.locator(".elx-quick button").first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // 輸入框 ≥ 16px（iPhone 不會整頁放大）
    const fs = await page.locator(".elx-opts select").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(fs).toBeGreaterThanOrEqual(16);
  });

  test("手機：第一屏看得到地圖，底部抽屜收合／展開", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tools/election-map", { waitUntil: "networkidle" });
    await expect(page.locator(MAP)).toHaveCount(22);
    const box = await page.locator(".elx-map svg").boundingBox();
    expect(box && box.y < 560).toBeTruthy(); // 地圖從第一屏就開始
    const panel = page.locator(".elx-panel");
    const collapsed = (await panel.boundingBox())!.height;
    expect(collapsed).toBeLessThan(130);
    await page.locator(".elx-panel .elx-ph h2").click();
    await expect(panel).toHaveClass(/elx-open/);
    // max-height 有 0.3 秒的過場動畫，等它長到位
    await expect.poll(async () => (await panel.boundingBox())!.height).toBeGreaterThan(300);
  });
});
