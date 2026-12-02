import { expect, test } from "@playwright/test";
import { gotoReady } from "./helpers";

// 日本年末年始頁（2026-12-02）＋Ctrl+K 搜尋字紀錄的送出時機。子頁沒有 data-hydrated，用 page.goto
test("中文頁：六張日期卡、官方來源連結、查證日、FAQPage", async ({ page }) => {
  await page.goto("/tools/japan-new-year");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("日本年末年始");
  for (const id of ["d1229", "d1230", "d1231", "d0101", "d0102", "d0103"]) await expect(page.locator(`#${id}`)).toBeVisible();
  await expect(page.getByText("資料查證日").first()).toBeVisible();
  await expect(page.locator('a[href^="https://laws.e-gov.go.jp/law/363AC0000000091"]').first()).toBeVisible();
  await expect(page.locator('a[href^="https://www.dazaifutenmangu.or.jp/archives/2005"]').first()).toBeVisible();
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.some((t) => t.includes('"FAQPage"'))).toBe(true);
});

for (const path of ["/tools/japan-new-year", "/en/tools/japan-new-year"]) {
  test(`手機 390px 沒有橫向溢出、連結夠大：${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("main li a, main dd a")].filter((a) => a.getBoundingClientRect().height > 0 && a.getBoundingClientRect().height < 40).length,
    );
    expect(small).toBe(0);
  });
}

test("英文版沒有漏翻的漢字、hreflang 互指", async ({ page, request }) => {
  await page.goto("/en/tools/japan-new-year");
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
  expect(await (await request.get("/tools/japan-new-year")).text()).toContain("/en/tools/japan-new-year");
});

test("Ctrl+K：打字中途不送，停下來才送一次（字＋有沒有結果）；點結果再送點了哪一頁", async ({ page }) => {
  const posts: Record<string, unknown>[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/site-search")) posts.push(JSON.parse(r.postData() ?? "{}"));
  });
  await gotoReady(page, "/");
  await page.keyboard.press("Control+k");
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
