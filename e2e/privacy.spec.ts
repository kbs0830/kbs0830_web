import { expect, test } from "@playwright/test";

// 使用者的規則（CLAUDE.md Key Constraints 1，2026-11-05 再確認）：
// 中文本名「李秉威」AI 跟爬蟲要找得到，但人在網頁上看不到——只能在 JSON-LD、/llms.txt、Markdown 版這種不可見的地方。
// Facebook 連結 2026-11-05 起先隱藏。這支測試擋住「之後改版不小心把它們放回畫面上」。
// 只讀文字、不做互動，所以直接 page.goto（gotoReady 等的 data-hydrated 只有首頁才有）。
// 2026-12-01 雙語版：英文頁一樣只能寫 PINGWEI LI
const PAGES = ["/", "/en", "/projects", "/en/projects", "/about", "/en/about", "/en/resume", "/en/projects/kbs0830-web", "/en/blog", "/en/blog/task-scheduler-72-hours", "/en/now", "/en/uses", "/en/developers", "/en/colophon", "/en/2026", "/en/privacy", "/en/cookies", "/en/terms", "/en/accessibility", "/en/license", "/en/ai", "/en/security", "/en/ask", "/en/changelog", "/en/flights", "/en/hotels", "/en/travel", "/en/airports", "/en/airports/khh", "/en/radar", "/en/radar/zukan", "/en/stats", "/en/status", "/en/tools/japan-month/12", "/en/tools/flight-number", "/en/tools/japan-compare", "/ja/tools/japan-compare", "/ja/tools/japan-stays", "/tools/flight-number", "/resume", "/now", "/uses", "/flights", "/hotels", "/radar", "/radar/3d", "/airports", "/airports/khh", "/stats", "/changelog", "/status", "/colophon", "/credentials", "/credentials/zzzzzzzzzz", "/developers", "/travel", "/blog", "/blog/task-scheduler-72-hours", "/projects/kbs0830-web", "/privacy", "/cookies", "/terms", "/accessibility", "/license", "/ai", "/security"];

// E2E_PRIVACY_SMOKE=1（2026-12-13，test-server.js e2e --changed 只因「固定 smoke」帶進來時設，見 scripts/lib/e2e-map.json 的 smokeEnv）：
// 只查頁框不同的 6 頁（中英首頁、中文 PageShell、英文頁、中英文章），其餘 56 頁留給總機 --merge 的整套。改到這支或 credentials 規則挑到時照完整跑
const SMOKE_PAGES = ["/", "/en", "/about", "/en/resume", "/blog/task-scheduler-72-hours", "/en/blog/task-scheduler-72-hours"];
for (const path of process.env.E2E_PRIVACY_SMOKE ? PAGES.filter((p) => SMOKE_PAGES.includes(p)) : PAGES) {
  test(`${path}：畫面上看不到本名、也沒有 Facebook 連結`, async ({ page }) => {
    await page.goto(path);
    // innerText 只算真的顯示出來的文字（<script> 裡的 JSON-LD 不算）；<title> 跟 meta description 會出現在搜尋結果，也要檢查
    expect(await page.locator("body").innerText()).not.toContain("李秉威");
    expect(await page.title()).not.toContain("李秉威");
    const description = await page.locator('meta[name="description"]').getAttribute("content");
    expect(description ?? "").not.toContain("李秉威");
    await expect(page.locator('a[href*="facebook.com"]')).toHaveCount(0);
  });
}

test("首頁的 JSON-LD（不可見）有本名，搜尋引擎跟 AI 才找得到", async ({ page }) => {
  await page.goto("/");
  const jsonLd = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
  expect(jsonLd).toContain("李秉威");
});

test("首頁 JSON-LD sameAs 有 LinkedIn，Contact 區有這個連結（2026-12-04 使用者同意公開）", async ({ page }) => {
  await page.goto("/");
  const jsonLd = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
  expect(jsonLd).toContain("https://www.linkedin.com/in/pingwei-li-934711381");
  await expect(page.locator('#contact a[href="https://www.linkedin.com/in/pingwei-li-934711381"]')).toHaveCount(1);
});
