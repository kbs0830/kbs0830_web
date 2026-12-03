import { expect, test, type Page } from "@playwright/test";

// （KeyboardShortcuts 只掛在首頁，子頁的 data-hydrated 不會出現，所以這支用 page.goto，不用 gotoReady）
// 國道客運（2026-12-02；12/03 改交通共用版型）：選起訖城市 → 結論句 → 各家比較長條圖（點一家看細節）→ 路線清單（可排序）→ 完整表格，中英兩版。
const lead = (page: Page) => page.locator("main [aria-live=polite] > p, main [aria-live=polite] > div > p").first();
const from = (page: Page) => page.getByRole("combobox", { name: /出發|From/ });
const to = (page: Page) => page.getByRole("combobox", { name: /目的|^To/ });
/** 在選城市的 combobox 打字再按 Enter（選第一筆） */
async function pick(box: ReturnType<typeof from>, text: string) {
  await box.click();
  await box.fill(text);
  await box.press("Enter");
}
const routeList = (page: Page, en = false) => page.getByRole("list", { name: en ? "Routes" : "路線", exact: true });

test("預設台北→台中：結論句有最便宜與最快，路線清單有票價；換成高雄、對調都會更新", async ({ page }) => {
  await page.goto("/tools/intercity-bus");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("國道客運");
  await expect(lead(page)).toContainText("台北到台中");
  await expect(lead(page)).toContainText("最快約");
  await expect(routeList(page).getByRole("listitem").first()).toContainText("票價");
  await expect(page.getByRole("list", { name: "各家客運比較" })).toBeVisible();
  await pick(to(page), "高雄");
  await expect(lead(page)).toContainText("台北到高雄");
  await page.getByRole("button", { name: "對調起訖站" }).click();
  await expect(lead(page)).toContainText("高雄到台北");
  await expect(page).toHaveURL(/#bus\/KHH\/TPE$/);
});

test("七個點：有新北、機場，沒有新竹、嘉義；打別名也找得到（機場、板橋）", async ({ page }) => {
  await page.goto("/tools/intercity-bus");
  const box = from(page);
  await box.click();
  const names = await page.getByRole("listbox", { name: "出發" }).getByRole("option").locator("span:first-child").allTextContents();
  expect(names).toEqual(["台北", "新北", "桃園", "桃園機場", "台中", "台南", "高雄"]);
  await box.fill("機場");
  await expect(page.getByRole("listbox", { name: "出發" }).getByRole("option").first()).toContainText("桃園機場");
  await box.fill("板橋");
  await expect(page.getByRole("listbox", { name: "出發" }).getByRole("option").first()).toContainText("新北");
  await box.fill("新竹");
  await expect(page.getByText("找不到這站")).toBeVisible();
});

test("台北⇄新北沒有資料時照實說、給下一步，也不出路線清單", async ({ page }) => {
  await page.goto("/tools/intercity-bus");
  await pick(to(page), "新北");
  await expect(page.getByText("這份資料裡沒有 台北 → 新北")).toBeVisible();
  await expect(page.getByRole("button", { name: "台北 → 台中" }).last()).toBeVisible(); // 下一步：台北出發有班次的城市
  await expect(routeList(page)).toHaveCount(0);
});

test("常用路線 chip 一鍵切換並寫進網址；重新整理後還原", async ({ page }) => {
  await page.goto("/tools/intercity-bus");
  await page.getByRole("button", { name: "台中 → 高雄" }).first().click();
  await expect(lead(page)).toContainText("台中到高雄");
  await expect(page).toHaveURL(/#bus\/TXG\/KHH$/);
  await page.reload();
  await expect(lead(page)).toContainText("台中到高雄");
});

test("圖說：切到行車時間會多一列高鐵（標資料來源）；點一家客運展開細節、網址帶業者、可關閉", async ({ page }) => {
  await page.goto("/tools/intercity-bus#bus/TPE/TXG");
  const metric = page.getByRole("group", { name: "比什麼" });
  await metric.getByRole("button", { name: "行車時間" }).click();
  const bars = page.getByRole("list", { name: "各家客運比較" });
  await expect(bars).toContainText("高鐵");
  await expect(bars).toContainText("TDX 高鐵時刻表");
  await metric.getByRole("button", { name: "票價" }).click();
  const first = bars.getByRole("button").first();
  const op = (await first.locator("span").first().textContent()) ?? "";
  await first.click();
  const detail = page.locator("#bus-detail");
  await expect(detail).toContainText(op);
  await expect(detail).toContainText("條路線");
  await expect(page).toHaveURL(/#bus\/TPE\/TXG\/.+/);
  await page.reload();
  await expect(page.locator("#bus-detail")).toContainText(op);
  await page.getByRole("button", { name: "關閉" }).click();
  await expect(page.locator("#bus-detail")).toHaveCount(0);
});

test("排序：預設票價低到高（沒票價排最後），切到班次高到低再反向；名詞小解釋點了才展開", async ({ page }) => {
  await page.goto("/tools/intercity-bus");
  const fares = async () => (await routeList(page).getByRole("listitem").evaluateAll((els) => els.map((e) => e.textContent ?? ""))).map((t) => Number(/(\d+) 元起/.exec(t)?.[1] ?? NaN));
  const a = (await fares()).filter((n) => !Number.isNaN(n));
  expect(a.length).toBeGreaterThan(1);
  expect(a).toEqual(a.toSorted((x, y) => x - y));
  await page.getByRole("button", { name: "班次", exact: true }).nth(1).click();
  await page.getByRole("button", { name: /大到小|小到大/ }).click();
  const hint = page.getByRole("button", { name: /全票/ }).last();
  await expect(hint).toHaveAttribute("aria-expanded", "false");
  await hint.click();
  await expect(hint).toHaveAttribute("aria-expanded", "true");
});

test("完整表格收在摺疊裡；幾點最密切換假日會改變圖的說明；FAQPage、Dataset、麵包屑", async ({ page }) => {
  await page.goto("/tools/intercity-bus");
  const table = page.getByRole("region", { name: /完整路線表/ });
  await expect(table.locator("table")).toBeHidden();
  await page.getByText("看完整表格").click();
  await expect(table.locator("tbody tr").first()).toBeVisible();
  await page.getByText("幾點最密？").click();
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

test("手機 390px：沒有橫向溢出、結論句在第一屏、輸入框與按鈕點擊範圍夠大", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/intercity-bus");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const box = await lead(page).boundingBox();
  expect(box && box.y + box.height, "結論句要在第一屏內").toBeLessThanOrEqual(844 * 1.6);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll("main button, main select, main input, main summary")]
      .filter((a) => !a.closest("section[aria-labelledby=tool-faq-title], .border-t, [inert]") && a.getBoundingClientRect().height > 0 && a.getBoundingClientRect().height < 40)
      .map((a) => `${a.tagName}:${(a.textContent ?? "").trim().slice(0, 20)}:${Math.round(a.getBoundingClientRect().height)}`),
  );
  expect(small, small.join(" | ")).toEqual([]);
});

test("英文版沒有漢字（含各城市對、展開細節、完整表格）、hreflang 互指", async ({ page, request }) => {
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
  await expect(lead(page)).toContainText("Taipei to Taichung");
  for (const [f, t] of [["Taoyuan", "Airport"], ["Taipei", "Airport"], ["Tainan", "Kaohsiung"], ["Kaohsiung", "Taichung"]]) {
    await pick(from(page), f);
    await pick(to(page), t);
    await page.getByRole("button", { name: "Time", exact: true }).click();
    await page.getByRole("list", { name: "Operators compared" }).getByRole("button").first().click();
    await page.getByText("Full table").click();
    expect(await han(), `${f}>${t}`).toEqual([]);
  }
  expect(await (await request.get("/tools/intercity-bus")).text()).toContain("/en/tools/intercity-bus");
});
