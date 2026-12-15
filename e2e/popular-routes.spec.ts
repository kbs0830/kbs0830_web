import { test, expect } from "@playwright/test";

// 熱門航線距離頁（TODO V3，2026-11-27）：/tools/airport-distance/tpe-fuk，去程＋回程 70 頁靜態產生，第一句就是答案。子頁面沒有 data-hydrated，直接 goto。

test("航線頁：第一句是答案、有距離跟時間、標題帶搜尋字、有麵包屑", async ({ page }) => {
  await page.goto("/tools/airport-distance/tpe-fuk");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^桃園（台北）飛福岡多久？約 \d 小時 \d+ 分$/);
  await expect(page.getByText(/台北（桃園，TPE）到福岡（FUK）的直線距離約 1,\d{3} 公里/)).toBeVisible();
  // 2026-12-14 CTR 換方向：有班表的航線第一屏先給班表時間、每週班次、最早／最晚起飛（搜尋結果沒有的）；<dt> 裡還有副標，用 dt 定位
  await expect(page.locator("dt").filter({ hasText: "班表飛行時間" })).toBeVisible();
  await expect(page.locator("dt").filter({ hasText: "最早起飛" })).toBeVisible();
  await expect(page.getByText("日本時間比台灣快 1 小時").first()).toBeVisible();
  expect(await page.title()).toMatch(/^桃園飛福岡多久？約 \d 小時 \d+ 分｜.*(\d+ 班|起飛)/);
  const types = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t)["@type"]);
  expect(types).toContain("BreadcrumbList");
  expect(types).toContain("FAQPage"); // 2026-12-02 常見問答
  await expect(page.getByRole("heading", { name: "別名與代碼 · Names & codes" })).toBeVisible();
  // 常見問答整區預設收合（2026-12-07 頁尾瘦身）：點開標題才看到題目，第一題直接打開
  await page.getByRole("heading", { name: /常見問答/ }).click();
  await expect(page.getByText("桃園飛福岡要多久？")).toBeVisible();
  // 頁面只放前 3 題（同一次瘦身）；第 4 題「台北有幾個機場？」不在頁面上了，這裡改看第 2 題
  await expect(page.getByText("桃園飛福岡最早、最晚幾點有班機？")).toBeVisible();
});

test("別名與同城市機場：成田頁連到羽田與松山；札幌＝新千歲；地方機場只有桃園出發", async ({ page }) => {
  await page.goto("/tools/airport-distance/tpe-nrt");
  await expect(page.getByRole("link", { name: "台北（桃園）飛東京（羽田）" })).toBeVisible();
  await expect(page.getByRole("link", { name: "台北（松山）飛東京（成田）" })).toBeVisible();
  await page.goto("/tools/airport-distance/tpe-cts");
  await expect(page.getByText(/「札幌」「北海道」「千歲」常指同一個機場/).first()).toBeVisible();
  await page.goto("/tools/airport-distance/tpe-sdj");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^桃園（台北）飛仙台多久？/);
  expect((await page.goto("/tools/airport-distance/khh-sdj"))?.status()).toBe(404);
});

test("航線頁互相連結：同出發地其他城市、同目的地其他機場；福岡那頁連到今天的直飛班機", async ({ page }) => {
  await page.goto("/tools/airport-distance/khh-fuk");
  await expect(page.getByText("從高雄飛其他日本城市")).toBeVisible();
  await expect(page.getByRole("link", { name: /^台中 / })).toBeVisible();
  await expect(page.getByRole("link", { name: "台灣 ⇄ 福岡直飛班機" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /直飛航空與班號/ })).toBeVisible();
  await expect(page.getByText("CI138", { exact: true }).first()).toBeVisible(); // 小港看板出現過的華航班號（時刻表跟班號清單各一個）
  await page.getByRole("link", { name: /^東京（羽田）/ }).click();
  await expect(page).toHaveURL(/\/tools\/airport-distance\/khh-hnd$/);
  await expect(page.getByRole("link", { name: "台灣 ⇄ 福岡直飛班機" })).toHaveCount(0);
});

test("沒有班次資料的航線照實說；反方向互相連結", async ({ page }) => {
  await page.goto("/tools/airport-distance/tnn-nrt");
  await expect(page.getByText("本站沒有台南（TNN）到東京（成田，NRT）的直飛班次資料")).toBeVisible();
  await expect(page.getByRole("link", { name: "高雄到東京（成田）" })).toBeVisible();
  await page.getByRole("link", { name: "東京（成田）飛台南" }).click();
  await expect(page).toHaveURL(/\/tools\/airport-distance\/nrt-tnn$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^成田（東京）飛台南多久？約 \d 小時 \d+ 分$/);
});

test("不存在的航線 404；主工具頁列出熱門航線；sitemap 有 100 頁（含那霸、地方機場、回程）", async ({ page, request }) => {
  expect((await page.goto("/tools/airport-distance/tpe-khh"))?.status()).toBe(404);
  expect((await request.get("/tools/airport-distance/xxx-yyy")).status()).toBe(404);
  await page.goto("/tools/airport-distance");
  await expect(page.getByText("熱門航線 · Popular routes")).toBeVisible();
  expect(await page.locator('a[href^="/tools/airport-distance/"]').count()).toBeGreaterThanOrEqual(30);
  const xml = await (await request.get("/sitemap.xml")).text();
  // 中文 100 頁＋英文版 100 頁（2026-12-02 90 頁、2026-12-15 加 5 個機場）
  expect((xml.match(/\.com\/tools\/airport-distance\/[a-z]{3}-[a-z]{3}</g) ?? []).length).toBe(100);
  expect((xml.match(/\.com\/en\/tools\/airport-distance\/[a-z]{3}-[a-z]{3}</g) ?? []).length).toBe(100);
});

// 2026-12-02 航線時刻表：小港看板有資料的航線首屏有時刻表（use cache、每 30 分鐘重讀記錄檔）。沒有記錄檔的環境整塊不顯示，所以先看有沒有再驗內容
test("高雄飛福岡：標題是時刻表搜尋字、時刻表有班號與出處；桃園那頁沒有時刻表", async ({ page }) => {
  await page.goto("/tools/airport-distance/khh-fuk");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^高雄飛福岡多久？約 \d 小時 \d+ 分$/);
  expect(await page.title()).toMatch(/^高雄飛福岡多久？約 \d 小時 \d+ 分｜/);
  const tt = page.getByRole("heading", { name: /時刻表 · Timetable/ });
  if (await tt.count()) {
    await expect(page.getByText(/小港機場看板整理/)).toBeVisible();
    await expect(page.getByRole("table", { name: /去程/ }).getByRole("columnheader", { name: "起飛" })).toBeVisible();
    await expect(page.getByText(/航空公司或機場官網為準/).first()).toBeVisible();
  }
  await page.goto("/tools/airport-distance/tpe-fuk");
  await expect(page.getByRole("heading", { name: /時刻表 · Timetable/ })).toHaveCount(0);
});

// 2026-12-12 GSC：航線頁加班表去程／回程（回程比去程久）
test("航線頁：班表去程／回程並排、日本→台灣頁也有", async ({ page }) => {
  await page.goto("/tools/airport-distance/nrt-tpe");
  await expect(page.getByRole("heading", { name: /班表飛行時間 · 去程與回程/ })).toBeVisible();
  await expect(page.getByText(/從日本飛回台灣比從台灣出發多約 \d+ 分鐘/)).toBeVisible();
  await page.goto("/en/tools/airport-distance/tpe-nrt");
  await expect(page.getByRole("heading", { name: "Scheduled flight time, both ways" })).toBeVisible();
  await expect(page.getByText(/the return from Japan takes about \d+ minutes longer/)).toBeVisible();
  await page.goto("/ja/tools/airport-distance/nrt-tpe");
  await expect(page.getByRole("heading", { name: /時刻表の所要時間（往路・復路）/ })).toBeVisible();
});

// 2026-12-14 CTR 換方向：第一屏答案之後給下一步——跳到班號清單、落地後到市區；沒班表的航線第一屏照舊（距離、粗估）
test("航線頁第一屏：下一步連到班號清單與機場到市區；日文版也有班次摘要；沒班表的照舊", async ({ page }) => {
  await page.goto("/tools/airport-distance/tpe-fuk");
  await page.getByRole("link", { name: /^看全部 \d+ 個班號的起降時刻與週幾飛/ }).click();
  await expect(page).toHaveURL(/#direct-flights$/);
  await expect(page.getByRole("heading", { name: /直飛航空與班號/ })).toBeInViewport();
  await expect(page.getByRole("link", { name: "落地後：福岡機場到市區要多久 →" })).toHaveAttribute("href", "/tools/airport-to-city/fuk");
  await page.goto("/en/tools/airport-distance/tpe-kix");
  await expect(page.locator("dt").filter({ hasText: "Scheduled flight time" })).toBeVisible();
  await expect(page.getByRole("link", { name: /After landing: Kansai Airport to the city/ })).toHaveAttribute("href", "/en/tools/airport-to-city/kix");
  await page.goto("/ja/tools/airport-distance/fuk-tpe");
  await expect(page.locator("dt").filter({ hasText: "始発便" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^全\d+便の時刻と運航曜日を見る/ })).toBeVisible();
  await page.goto("/tools/airport-distance/tnn-nrt");
  await expect(page.locator("dt").filter({ hasText: "粗估飛行時間" })).toBeVisible();
  await expect(page.getByRole("link", { name: /個班號的起降時刻/ })).toHaveCount(0);
});
