import { expect, test } from "@playwright/test";

// （KeyboardShortcuts 只掛在首頁，子頁的 data-hydrated 不會出現，所以這支用 page.goto，不用 gotoReady）
// 西部國道客運（2026-12-02）：總覽的選擇器（選兩個城市 → 一張結果卡）＋城市對頁，中英兩版。
const PAIRS = ["taipei-taichung", "taipei-kaohsiung", "taichung-kaohsiung", "taipei-hsinchu"];

test("總覽：預設台北→台中有結果卡，換成高雄會更新，對調有效", async ({ page }) => {
  await page.goto("/tools/intercity-bus");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("國道客運");
  const card = page.locator("main [aria-live=polite]");
  await expect(card).toContainText("台北 → 台中");
  await expect(card).toContainText("表定行車時間");
  await page.getByRole("combobox", { name: /目的/ }).selectOption("KHH");
  await expect(card).toContainText("台北 → 高雄");
  await page.getByRole("button", { name: "對調出發與目的" }).click();
  await expect(card).toContainText("高雄 → 台北");
  await expect(card.getByRole("link", { name: /時間軸/ })).toHaveAttribute("href", /\/tools\/intercity-bus\/taipei-kaohsiung/);
});

test("總覽：台南→高雄沒有資料時照實說，不給連結", async ({ page }) => {
  await page.goto("/tools/intercity-bus");
  await page.getByRole("combobox", { name: /出發/ }).selectOption("TNN");
  await page.getByRole("combobox", { name: /目的/ }).selectOption("KHH");
  const card = page.locator("main [aria-live=polite]");
  await expect(card).toContainText("沒有");
  await expect(card.getByRole("link")).toHaveCount(0);
});

test("城市對頁：兩個方向、時間軸切換假日、FAQPage、Dataset", async ({ page }) => {
  await page.goto("/tools/intercity-bus/taipei-taichung");
  await expect(page.getByRole("heading", { level: 2, name: "台北 → 台中" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "台中 → 台北" })).toBeVisible();
  const before = await page.getByRole("img").first().getAttribute("aria-label");
  await page.getByRole("button", { name: /假日/ }).first().click();
  expect(await page.getByRole("img").first().getAttribute("aria-label")).not.toBe(before);
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.some((t) => t.includes('"FAQPage"'))).toBe(true);
  expect(ld.some((t) => t.includes('"BreadcrumbList"'))).toBe(true);
  await page.goto("/tools/intercity-bus");
  const hub = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(hub.some((t) => t.includes('"Dataset"'))).toBe(true);
});

test("資料檔可下載", async ({ request }) => {
  const res = await request.get("/intercity-bus/west.json");
  expect(res.status()).toBe(200);
  expect(Object.keys((await res.json()).pairs).length).toBeGreaterThan(20);
});

test("不存在的組合是 404", async ({ page }) => {
  const res = await page.goto("/tools/intercity-bus/taichung-taipei");
  expect(res?.status()).toBe(404);
});

for (const slug of ["", ...PAIRS.map((s) => `/${s}`)]) {
  test(`手機 390px 沒有橫向溢出、點擊範圍夠大：/tools/intercity-bus${slug}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/tools/intercity-bus${slug}`);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over).toBeLessThanOrEqual(0);
    // 共用的 FAQ 摘要列（ToolFaq）不算，其他是這頁自己的元件
    const small = await page.evaluate(
      () => [...document.querySelectorAll("main nav a, main button, main select, main summary")].filter((a) => !a.closest("#tool-faq-title, section[aria-labelledby=tool-faq-title]") && a.getBoundingClientRect().height > 0 && a.getBoundingClientRect().height < 40).map((a) => `${a.tagName}:${(a.textContent ?? "").trim().slice(0, 20)}:${Math.round(a.getBoundingClientRect().height)}`),
    );
    expect(small, small.join(" | ")).toEqual([]);
  });
}

test("手機第一屏就看得到兩個選單和結果卡", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/intercity-bus");
  for (const loc of [page.getByRole("combobox", { name: /出發/ }), page.getByRole("combobox", { name: /目的/ }), page.locator("main [aria-live=polite]")]) {
    const box = await loc.boundingBox();
    expect(box && box.y + box.height).toBeLessThanOrEqual(844);
  }
});

for (const slug of ["", ...PAIRS.map((s) => `/${s}`)]) {
  test(`英文版沒有漢字、hreflang 互指：/en/tools/intercity-bus${slug}`, async ({ page, request }) => {
    await page.goto(`/en/tools/intercity-bus${slug}`);
    expect(await page.locator("html").getAttribute("lang")).toBe("en");
    const left = await page.evaluate(() => {
      const out: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || el.closest("script, style, [lang='ja'], [lang='zh-Hant'], [hidden]")) continue;
        if (/\p{Script=Han}/u.test(n.nodeValue ?? "")) out.push((n.nodeValue ?? "").trim().slice(0, 40));
      }
      return out;
    });
    expect(left).toEqual([]);
    const zhHtml = await (await request.get(`/tools/intercity-bus${slug}`)).text();
    expect(zhHtml).toContain(`/en/tools/intercity-bus${slug}`);
  });
}
