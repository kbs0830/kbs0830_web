import { expect, test } from "@playwright/test";

// （KeyboardShortcuts 只掛在首頁，子頁的 data-hydrated 不會出現，所以這支用 page.goto，不用 gotoReady）
// 日本機場到市區（2026-12-02）：總覽＋7 個機場頁，中英兩版。手機 390px 沒有橫向溢出、卡片有官方來源與更新日、英文頁沒有漢字
const SLUGS = ["fuk", "nrt", "hnd", "kix", "ngo", "cts", "oka"];

test("總覽：七個機場、每個一張連結卡", async ({ page }) => {
  await page.goto("/tools/airport-to-city");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("機場到市區");
  for (const s of SLUGS) await expect(page.locator(`a[href="/tools/airport-to-city/${s}"]`).first()).toBeVisible();
  // 出處說明在預設收合的 <ToolNote>（2026-12-07 工具頁頁尾瘦身 6d729186 起）：先展開再看
  await page.locator("details[data-tool-footer] > summary").first().click();
  await expect(page.getByText("資料更新日").first()).toBeVisible();
});

test("福岡頁：博多 5 分、官方來源、FAQPage、麵包屑", async ({ page }) => {
  await page.goto("/tools/airport-to-city/fuk");
  await expect(page.getByText("約 5 分", { exact: true })).toBeVisible();
  await expect(page.locator('a[href^="https://www.fukuoka-airport.jp"]').first()).toBeVisible();
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.some((t) => t.includes('"FAQPage"'))).toBe(true);
  expect(ld.some((t) => t.includes('"BreadcrumbList"'))).toBe(true);
});

test("福岡頁：第一屏就看到國際線全程合計（接駁＋地鐵、不含等車），接駁卡排第一", async ({ page }) => {
  for (const [vp, label] of [[{ width: 390, height: 844 }, "手機"], [{ width: 1440, height: 900 }, "桌機"]] as const) {
    await page.setViewportSize(vp);
    await page.goto("/tools/airport-to-city/fuk");
    const box = page.locator("#intl-total");
    await expect(box, label).toContainText("約 15 分");
    await expect(box, label).toContainText("約 21 分");
    await expect(box, label).toContainText("不含等車");
    const bottom = await box.evaluate((el) => el.getBoundingClientRect().bottom);
    expect(bottom, `${label}第一屏內`).toBeLessThanOrEqual(vp.height);
  }
  await expect(page.locator("main h3").first()).toContainText("接駁巴士");
});

test("總覽：每張卡有票價與可點提示", async ({ page }) => {
  await page.goto("/tools/airport-to-city");
  const cards = page.locator('main a[href^="/tools/airport-to-city/"]').filter({ hasText: "看怎麼搭" });
  await expect(cards).toHaveCount(7);
  await expect(cards.first()).toContainText("日圓");
});

test("總覽與機場頁：第一屏有查證日、切換列有城市名、卡上有市區終點與票價區間", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/airport-to-city");
  const stamp = page.getByText("資料查證日：2026-12-02").first();
  await expect(stamp).toBeVisible();
  expect(await stamp.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(844);
  const fuk = page.locator('main a[href="/tools/airport-to-city/fuk"]').filter({ hasText: "看怎麼搭" });
  await expect(fuk).toContainText("最快到市區（博多・天神）");
  await expect(page.locator('main a[href="/tools/airport-to-city/kix"]').filter({ hasText: "看怎麼搭" })).toContainText("種搭法合計");
  await page.goto("/tools/airport-to-city/fuk");
  await expect(page.getByText("資料查證日：2026-12-02").first()).toBeVisible();
  await expect(page.getByRole("navigation", { name: "機場" }).getByRole("link", { name: /NRT\s*成田/ })).toBeVisible();
});

test("關西頁：T2（LCC）落地的合計（接駁 7～9 分＋南海／JR）", async ({ page }) => {
  await page.goto("/tools/airport-to-city/kix");
  const box = page.locator("#intl-total");
  await expect(box).toContainText("約 41～49 分");
  await expect(box).toContainText("約 77～79 分");
  await expect(box).toContainText("不含等車");
  await page.goto("/en/tools/airport-to-city/kix");
  await expect(page.locator("#intl-total")).toContainText("About 41–49 min");
});

test("不存在的機場是 404", async ({ page }) => {
  const res = await page.goto("/tools/airport-to-city/xxx");
  expect(res?.status()).toBe(404);
});

for (const slug of ["", ...SLUGS.map((s) => `/${s}`)]) {
  test(`手機 390px 沒有橫向溢出：/tools/airport-to-city${slug}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/tools/airport-to-city${slug}`);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over).toBeLessThanOrEqual(0);
    // 卡片、清單裡的連結與機場跳轉鈕（頁面自己的元件）點擊範圍 ≥ 40px；共用的 FAQ 出處行內連結不算
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("main ul a, main nav a")].filter((a) => a.getBoundingClientRect().height > 0 && a.getBoundingClientRect().height < 40).length,
    );
    expect(small).toBe(0);
  });
}

for (const slug of ["", ...SLUGS.map((s) => `/${s}`)]) {
  test(`英文版沒有漢字、hreflang 互指：/en/tools/airport-to-city${slug}`, async ({ page, request }) => {
    await page.goto(`/en/tools/airport-to-city${slug}`);
    const html = await page.locator("html").getAttribute("lang");
    expect(html).toBe("en");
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
    const zhHtml = await (await request.get(`/tools/airport-to-city${slug}`)).text();
    expect(zhHtml).toContain(`/en/tools/airport-to-city${slug}`);
  });
}
