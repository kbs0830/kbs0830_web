import { expect, test } from "@playwright/test";
import { gotoReady } from "./helpers";

// 日本年末年始頁（2026-12-02；2026-12-06 改成時間軸）＋Ctrl+K 搜尋字紀錄的送出時機。子頁沒有 data-hydrated，用 page.goto
test("中文頁：總結句、6 天 × 6 業別時間軸、點一天展開細節與出處、查證日、FAQPage", async ({ page }) => {
  await page.goto("/tools/japan-new-year");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("日本年末年始");
  // 2026-12-06 健檢包 D：最上面一句總結（從資料算）
  const summary = page.locator("[data-ny-summary]");
  await expect(summary).toContainText("12/29～1/3 官廳休息");
  await expect(summary).toContainText("12/31～1/3 銀行窗口休息");
  // 時間軸：6 顆日期鈕、8 列、48 格（2026-12-12 郵局拆窗口／配達、超商與百貨分開）
  const days = page.locator("[data-ny-day]");
  await expect(days).toHaveCount(6);
  await expect(page.locator("[data-ny-row]")).toHaveCount(8);
  await expect(page.locator("[data-ny-cell]")).toHaveCount(48);
  await expect(page.locator('[data-ny-row="cvs"] [data-ny-cell="mostly"]')).toHaveCount(6);
  await expect(summary).toContainText("超商 12/29～1/3 大多照常營業");
  await expect(page.locator('[data-ny-row="gov"] [data-ny-cell="closed"]')).toHaveCount(6);
  await expect(page.locator('[data-ny-row="bank"] [data-ny-cell="open"]')).toHaveCount(2);
  // 一開始不展開任何一天（面板在 HTML 裡但 hidden）
  await expect(page.locator("#d1231")).toBeHidden();
  await expect(page.locator("#d1231")).toContainText("大祓式", { useInnerText: false });
  await expect(page.getByText("資料查證日").first()).toBeVisible();
  // 點 12/31：展開那天、按鈕 aria-pressed、出處連結看得到
  await page.locator('[data-ny-day="d1231"]').click();
  await expect(page.locator('[data-ny-day="d1231"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#d1231")).toBeVisible();
  await expect(page.locator("#d1231").getByText("大祓式")).toBeVisible();
  await expect(page.locator('#d1231 a[href^="https://laws.e-gov.go.jp/law/363AC0000000091"]').first()).toBeVisible();
  await expect(page.locator('#d1231 a[href^="https://www.dazaifutenmangu.or.jp/archives/2005"]').first()).toBeVisible();
  // 點格子也能換天；再點同一天收起
  await page.locator('[data-ny-row="shrine"] [data-ny-cell]').nth(3).click();
  await expect(page.locator("#d0101")).toBeVisible();
  await expect(page.locator("#d1231")).toBeHidden();
  await page.locator('[data-ny-day="d0101"]').click();
  await expect(page.locator("#d0101")).toBeHidden();
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.some((t) => t.includes('"FAQPage"'))).toBe(true);
});

test("網址 #d0101 直接展開 1/1（舊版每日卡片的錨點）", async ({ page }) => {
  await page.goto("/tools/japan-new-year#d0101");
  await expect(page.locator("#d0101")).toBeVisible();
  await expect(page.locator('[data-ny-day="d0101"]')).toHaveAttribute("aria-pressed", "true");
});

for (const path of ["/tools/japan-new-year", "/en/tools/japan-new-year"]) {
  for (const width of [390, 320]) {
    test(`手機 ${width}px 沒有橫向溢出、出處連結 ≥ 44px：${path}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(path);
      await expect(page.locator("[data-ny-summary]")).toBeVisible();
      await page.locator('[data-ny-day="d0101"]').click();
      await expect(page.locator("#d0101")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll("main li a, main article a, main section > div a")]
          .map((a) => a.getBoundingClientRect().height)
          .filter((h) => h > 0 && h < 44).length,
      );
      expect(small).toBe(0);
      // 日期鈕高度 ≥ 44
      for (const h of await page.locator("[data-ny-day]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(44);
    });
  }
}

test("英文版沒有漏翻的漢字、hreflang 互指", async ({ page, request }) => {
  await page.goto("/en/tools/japan-new-year");
  expect(await page.locator("html").getAttribute("lang")).toBe("en");
  await expect(page.locator("[data-ny-summary]")).toContainText("Government offices are closed 29 Dec–3 Jan");
  await page.locator('[data-ny-day="d0101"]').click(); // 展開一天，面板裡也不能有漢字
  await expect(page.locator("#d0101")).toBeVisible();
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
  expect(await (await request.get("/tools/japan-new-year")).text()).toContain("/en/tools/japan-new-year");
});

test("Ctrl+K：打字中途不送，停下來才送一次（字＋有沒有結果）；點結果再送點了哪一頁", async ({ page }) => {
  const posts: Record<string, unknown>[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/site-search")) posts.push(JSON.parse(r.postData() ?? "{}"));
  });
  await gotoReady(page, "/");
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("textbox", { name: "搜尋頁面、作品、文章" })).toBeFocused(); // 畫完下一格才 showModal()（Modal paintFirst），中文走 insertText 要等焦點
  await page.keyboard.type("年末年始", { delay: 80 });
  await expect(page.locator("dialog.quick-jump").getByRole("link", { name: /日本年末年始/ })).toBeVisible();
  expect(posts).toEqual([]); // 還沒停滿 1.5 秒
  await expect.poll(() => posts.length, { timeout: 5000 }).toBe(1);
  expect(posts[0]).toEqual({ q: "年末年始", hit: true });
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tools\/japan-new-year$/);
  expect(posts).toHaveLength(2);
  expect(posts[1]).toEqual({ q: "年末年始", href: "/tools/japan-new-year" });
});
