import { test, expect } from "@playwright/test";

// 高雄小港機場航班動態 /airports/khh（流量待辦，2026-12-01）：首屏就是接下來一小時的出發／抵達。
// 子頁面沒有 data-hydrated，直接 goto。航班是即時資料：測試站可能剛好在深夜（今天都飛完了）或抓不到機場網站，三種狀態都要是正常的畫面。

test("HTML 本身就有航班答案（不是靠瀏覽器載入），標題帶搜尋字、canonical、Airport 結構化資料", async ({ request }) => {
  const html = await (await request.get("/airports/khh")).text();
  expect(html).toMatch(/<title>小港機場即時航班｜航班動態、今日起降/);
  expect(html).toContain('<link rel="canonical" href="https://kbs0830.com/airports/khh"');
  expect(html).toContain("出發 · Departures");
  // 串流進來的那段也在同一份 HTML 裡：抓得到機場資料就是今天的摘要，抓不到就是說明
  expect(html).toMatch(/今天小港機場表定出發|航班資料暫時讀不到/);
  // 今日延誤／準點摘要跟口徑說明一起在 HTML 裡（沒資料時整段不會出現）
  if (html.includes("今天小港機場表定出發")) expect(html).toMatch(/今日延誤・準點[\s\S]*延誤＝實際或預計時間比表定晚超過 15 分鐘/);
  const lds = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const page = lds.find((d) => d["@type"] === "WebPage");
  expect(page?.about).toMatchObject({ "@type": "Airport", iataCode: "KHH", icaoCode: "RCKH" });
  expect(lds.map((d) => d["@type"])).toContain("BreadcrumbList");
});

test("首屏：出發、抵達兩塊，各自是航班表或「都飛走了／都到了」", async ({ page }) => {
  await page.goto("/airports/khh");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("小港機場航班動態");
  const main = page.locator("main");
  for (const [name, done] of [["小港機場接下來出發的航班", "出發班機都飛走了"], ["小港機場接下來抵達的航班", "抵達班機都到了"]] as const) {
    await main.getByRole("tab", { name: name.includes("出發") ? "出發" : "抵達" }).click();
    const region = main.getByRole("region", { name });
    const empty = main.getByText(/航班資料暫時讀不到/);
    if (await empty.count()) continue;
    await expect(region).toBeVisible();
    await expect(region.getByRole("list").or(region.getByText(done))).toBeVisible();
  }
  await expect(main.getByRole("heading", { name: /航廈與交通/ })).toBeVisible();
  await expect(main.getByRole("link", { name: /自家雷達/ })).toHaveAttribute("href", "/radar");
});

test("從 /airports、/flights、/tools 都連得到", async ({ page }) => {
  for (const path of ["/airports", "/flights", "/tools"]) { // 2026-12-03 包 B：/tools 直接列（「飛機與機場」組）；主題頁 /tools/air-tools 2026-12-10 拆掉
    await page.goto(path);
    await expect(page.locator(`main a[href="/airports/khh"]`).first()).toBeAttached();
  }
});

test("常見問答：FAQPage 結構化資料＋搜尋框找得到航班（沒資料時是說明）", async ({ page, request }) => {
  const html = await (await request.get("/airports/khh")).text();
  const faq = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map((m) => JSON.parse(m[1])).find((d) => d["@type"] === "FAQPage");
  // 工具頁 FAQ 只顯示前 3 題（2026-12-07 頁尾瘦身 6d729186，JSON-LD 跟畫面同一份）
  expect(faq?.mainEntity.length).toBeGreaterThanOrEqual(3);
  expect(html).toContain("高雄市小港區中山四路 2 號");
  await page.goto("/airports/khh");
  const main = page.locator("main");
  await expect(main.getByRole("heading", { name: /常見問答/ })).toBeVisible();
  if (await main.getByText(/航班資料暫時讀不到/).count()) return;
  const box = main.getByRole("searchbox", { name: /搜尋航班號/ });
  await expect(box).toBeVisible();
  await box.fill("zzzz-不存在");
  await expect(main.getByText("今天沒有符合的航班")).toBeVisible();
});
