import { expect, test } from "@playwright/test";

// 2027 元旦連假交通頁（2026-12-07）。工具頁沒有 data-hydrated，用 page.goto；串流時外殼可能有兩份，定位加 .first()
test("總結句、5 天時間軸、每項有出處與查證日、連到各交通工具頁、FAQPage", async ({ page }) => {
  await page.goto("/tools/new-year-holiday-2027");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("2027 元旦連假交通");
  await expect(page.locator("[data-nyh-summary]").first()).toContainText("1/1（五）～1/3（日）共 3 天");
  await expect(page.getByText("資料查證日").first()).toBeVisible();
  for (const id of ["d1231", "d0101", "d0102", "d0103", "d0104"]) await expect(page.locator(`#${id}`).first()).toBeVisible();
  await expect(page.locator('#d0102 a[href^="https://www.freeway.gov.tw/"]').first()).toBeVisible();
  await expect(page.locator('#d0101 a[href^="https://www.freeway.gov.tw/"]').first()).toContainText("11/25");
  await expect(page.getByText("查證 12/07").first()).toBeVisible();
  for (const href of ["/tools/freeway", "/tools/tra"]) {
    await expect(page.locator(`a[data-track^="nyh-"][href="${href}"]`).first()).toBeVisible();
  }
  // 頁尾：接著看最多 2 個、FAQ 最多 2 題且預設收合
  await expect(page.locator('nav[aria-label="接著看"] a')).toHaveCount(2);
  const faq = page.locator("#nyh-faq ~ details, section[aria-labelledby=nyh-faq] details");
  expect(await faq.count()).toBeLessThanOrEqual(2);
  expect(await page.locator("section[aria-labelledby=nyh-faq] details[open]").count()).toBe(0);
  // 沒有 overflow
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.some((t) => t.includes('"FAQPage"'))).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/new-year-holiday-2027$/);
});

test("頂部狀態會依今天切換（現在是連假前：倒數；沒有「已結束」橫幅）", async ({ page }) => {
  await page.goto("/tools/new-year-holiday-2027");
  const status = page.locator("[data-nyh-status]").first();
  await expect(status).toBeVisible();
  // 測試跑在 2027-01-04 之前時是 before／during；之後這題會看到 ended，兩種都要有內容
  const kind = await status.getAttribute("data-nyh-status");
  if (kind === "ended") await expect(status).toContainText("這次連假已結束，下一個連假是春節");
  else await expect(status).toContainText(/離連假第一天|疏運期間進行中/);
});
