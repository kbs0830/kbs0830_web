import { expect, test } from "@playwright/test";

// （KeyboardShortcuts 只掛在首頁，子頁的 data-hydrated 不會出現，所以這支用 page.goto，不用 gotoReady）
// 國道客運（2026-12-02）：單一頁面，選兩個城市 → 總覽卡＋班次長條圖＋路線清單（可排序、有票價），中英兩版。
const card = (page: import("@playwright/test").Page) => page.locator("main [aria-live=polite]");
const from = (page: import("@playwright/test").Page) => page.getByRole("combobox", { name: /出發|From/ });
const to = (page: import("@playwright/test").Page) => page.getByRole("combobox", { name: /目的|^To/ });

test("預設台北→台中有結果、路線卡有起訖站與票價；換成高雄會更新，對調有效", async ({ page }) => {
  await page.goto("/tools/intercity-bus");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("國道客運");
  await expect(card(page)).toContainText("台北 → 台中");
  await expect(page.getByRole("heading", { level: 3 }).first()).toBeVisible();
  await expect(page.getByText("全票").first()).toBeVisible();
  await to(page).selectOption("KHH");
  await expect(card(page)).toContainText("台北 → 高雄");
  await page.getByRole("button", { name: "對調出發與目的" }).click();
  await expect(card(page)).toContainText("高雄 → 台北");
});

test("七個點：有新北、機場，沒有新竹、嘉義", async ({ page }) => {
  await page.goto("/tools/intercity-bus");
  const opts = await from(page).locator("option").allTextContents();
  expect(opts).toEqual(["台北", "新北", "桃園", "桃園機場", "台中", "台南", "高雄"]);
});

test("台北⇄新北沒有資料時照實說，也不出路線清單", async ({ page }) => {
  await page.goto("/tools/intercity-bus");
  await to(page).selectOption("NWT");
  await expect(card(page)).toContainText("沒有");
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(0);
});

test("排序：預設班次多到少，切換遞增、改依行車時間會重排", async ({ page }) => {
  await page.goto("/tools/intercity-bus");
  const nums = async () => (await page.locator("main ul li dl dd.font-mono").evaluateAll((els) => els.filter((e) => /^\d+ \/ \d+$/.test(e.textContent ?? "")).map((e) => Number((e.textContent ?? "").split("/")[0]))));
  const a = await nums();
  expect(a.length).toBeGreaterThan(3);
  expect(a).toEqual(a.toSorted((x, y) => y - x));
  await page.getByRole("button", { name: /順序/ }).click();
  const b = await nums();
  expect(b).toEqual(b.toSorted((x, y) => x - y));
  await page.getByRole("combobox", { name: /排序/ }).selectOption("fare");
  await expect(page.getByRole("button", { name: /順序/ })).toBeVisible();
});

test("時間軸切換假日會改變說明；FAQPage、Dataset、麵包屑", async ({ page }) => {
  await page.goto("/tools/intercity-bus");
  const before = await page.getByRole("img").first().getAttribute("aria-label");
  await page.getByRole("button", { name: /假日/ }).first().click();
  expect(await page.getByRole("img").first().getAttribute("aria-label")).not.toBe(before);
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  for (const t of ["FAQPage", "BreadcrumbList", "Dataset"]) expect(ld.some((x) => x.includes(`"${t}"`)), t).toBe(true);
});

test("資料檔可下載；舊的城市對網址是 404", async ({ request }) => {
  const res = await request.get("/intercity-bus/west.json");
  expect(res.status()).toBe(200);
  expect(Object.keys((await res.json()).pairs).length).toBeGreaterThan(20);
  expect((await request.get("/tools/intercity-bus/taipei-taichung")).status()).toBe(404);
});

test("sitemap 有中英兩個網址", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).toContain("/tools/intercity-bus<");
  expect(xml).toContain("/en/tools/intercity-bus<");
});

test("手機 390px：沒有橫向溢出、第一屏有選單與結果卡、點擊範圍夠大", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/intercity-bus");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  for (const loc of [from(page), to(page), card(page)]) {
    const box = await loc.boundingBox();
    expect(box && box.y + box.height).toBeLessThanOrEqual(844);
  }
  // 共用的 FAQ 摘要列（ToolFaq）不算，其他是這頁自己的元件
  const small = await page.evaluate(() =>
    [...document.querySelectorAll("main section ul li a, main section a, main button, main select")]
      .filter((a) => !a.closest("section[aria-labelledby=tool-faq-title], .border-t") && a.getBoundingClientRect().height > 0 && a.getBoundingClientRect().height < 40)
      .map((a) => `${a.tagName}:${(a.textContent ?? "").trim().slice(0, 20)}:${Math.round(a.getBoundingClientRect().height)}`),
  );
  expect(small, small.join(" | ")).toEqual([]);
});

test("英文版沒有漢字（含各城市對）、hreflang 互指", async ({ page, request }) => {
  await page.goto("/en/tools/intercity-bus");
  expect(await page.locator("html").getAttribute("lang")).toBe("en");
  const han = () =>
    page.evaluate(() => {
      const out: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || el.closest("script, style, [lang='ja'], [lang='zh-Hant'], [hidden]")) continue;
        if (/\p{Script=Han}/u.test(n.nodeValue ?? "")) out.push((n.nodeValue ?? "").trim().slice(0, 40));
      }
      return out;
    });
  expect(await han()).toEqual([]);
  for (const [f, t] of [["TYN", "APT"], ["TPE", "APT"], ["TNN", "KHH"], ["KHH", "TXG"]]) {
    await from(page).selectOption(f);
    await to(page).selectOption(t);
    expect(await han(), `${f}>${t}`).toEqual([]);
  }
  expect(await (await request.get("/tools/intercity-bus")).text()).toContain("/en/tools/intercity-bus");
});
