import { test, expect } from "@playwright/test";

// 2026-12-06：高雄捷運到站＋YouBike 即時（/tools/kaohsiung-transit-live）。資料是 TDX 即時，測試站可能沒金鑰或剛好額度用完：
// 「有資料」跟「暫時讀不到」兩種畫面都要是正常的；定位與「離我最近」用假的 geolocation＋攔截 API，不吃 TDX 額度。

test("第一屏一句結論、標題帶搜尋字、canonical、出處；有資料時標「更新於」", async ({ page, request }) => {
  const html = await (await request.get("/tools/kaohsiung-transit-live")).text();
  expect(html).toMatch(/<title>高雄 YouBike 哪裡有車/);
  expect(html).toContain('<link rel="canonical" href="https://kbs0830.com/tools/kaohsiung-transit-live"');
  await page.goto("/tools/kaohsiung-transit-live");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("YouBike");
  const summary = page.getByTestId("khh-summary");
  await expect(summary).toBeVisible();
  await expect(summary).toContainText(/全市 \d+ 站有車可借|YouBike 的即時資料暫時讀不到/);
  await expect(page.getByText("資料來源：交通部運輸資料流通服務平臺（TDX）").first()).toBeVisible();
  await expect(page.locator("#tool-faq-title")).toBeVisible();
  if (await page.getByText(/YouBike 更新於/).count()) await expect(page.getByText(/更新於 \d\d:\d\d，約 (\d+|不到 1) 分鐘前/).first()).toBeVisible();
});

test("可借排行：多到少／少到多切換，數字排序正確", async ({ page }) => {
  await page.goto("/tools/kaohsiung-transit-live");
  const list = page.getByRole("list", { name: /可借車輛由/ });
  if ((await list.count()) === 0) test.skip(true, "測試站抓不到 YouBike 資料");
  const nums = async () => (await list.locator("li > span:nth-child(3)").allTextContents()).map((t) => Number(t.split("/")[0].trim()));
  const d = await nums();
  expect(d).toEqual(d.toSorted((a, b) => b - a));
  await page.getByRole("button", { name: /多到少/ }).click();
  await expect(page.getByRole("button", { name: /少到多/ })).toBeVisible();
  const a = await nums();
  expect(a).toEqual(a.toSorted((x, y) => x - y));
});

test("離我最近：按了才要定位；座標不會送到伺服器（API 沒有參數、沒有 body）", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["geolocation"], { origin: new URL(baseURL!).origin });
  await context.setGeolocation({ latitude: 22.6313, longitude: 120.3029 });
  const asked: { url: string; method: string; body: string | null }[] = [];
  await page.route("**/api/transit/kaohsiung-bikes**", async (route) => {
    const r = route.request();
    asked.push({ url: r.url(), method: r.method(), body: r.postData() });
    await route.fulfill({ json: { updatedAt: Date.now(), stale: false, rows: [
      { id: "1", name: "捷運美麗島站(10號出口)", lat: 22.63213, lon: 120.30212, rent: 4, ret: 10, status: 1 },
      { id: "2", name: "空的站", lat: 22.6314, lon: 120.3030, rent: 0, ret: 10, status: 1 },
      { id: "3", name: "暫停的站", lat: 22.6315, lon: 120.3031, rent: 9, ret: 1, status: 0 },
    ] } });
  });
  await page.goto("/tools/kaohsiung-transit-live");
  const btn = page.getByRole("button", { name: /用我現在的位置找最近有車的站/ });
  if ((await btn.count()) === 0) test.skip(true, "測試站抓不到 YouBike 資料");
  expect(asked).toHaveLength(0); // 載入頁面不會自己去要定位或打 API
  await btn.click();
  const out = page.getByRole("list").filter({ hasText: /公尺・可借/ });
  await expect(out).toBeVisible();
  await expect(out).toContainText("捷運美麗島站(10號出口)");
  await expect(out).not.toContainText("空的站");
  await expect(out).not.toContainText("暫停的站");
  expect(asked).toHaveLength(1);
  expect(asked[0].method).toBe("GET");
  expect(new URL(asked[0].url).search).toBe("");
  expect(asked[0].body).toBeNull();
});

test("手機 390 與 320 不橫向溢出", async ({ page }) => {
  for (const w of [390, 320]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto("/tools/kaohsiung-transit-live");
    await expect(page.getByTestId("khh-summary")).toBeVisible();
    for (const d of await page.locator("main details").all()) await d.evaluate((el) => ((el as HTMLDetailsElement).open = true));
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, `${w}px`).toBeLessThanOrEqual(0);
  }
});
