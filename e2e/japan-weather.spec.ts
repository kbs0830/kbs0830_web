import { test, expect } from "@playwright/test";

// 子頁面沒有 data-hydrated（只有首頁有，gotoReady 在這裡不能用），互動前用 toPass 等 hydration。
// 日本天氣與穿搭總覽（2026-12-02，9 城合成一個入口）：/tools/japan-weather。城市頁網址照舊（weather-cities.spec 管），這裡看入口本身。
const CITY_ZH = ["福岡", "大阪", "東京", "札幌", "沖繩", "京都", "名古屋", "廣島", "仙台", "熊本", "鹿兒島", "函館", "金澤", "岡山", "米子", "宮崎", "佐賀", "高松", "愛媛松山", "新潟"];
const NOW = /現在 -?\d+°C|現在的天氣暫時讀不到/; // Open-Meteo 暫時掛掉時是「暫時讀不到」，兩種都算正常

test("總覽：20 顆城市 chip、切換顯示那個城市、網址帶 hash、連到城市頁與每月頁", async ({ page }) => {
  await page.goto("/tools/japan-weather");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("日本天氣與穿搭：現在幾度、穿什麼");
  const tabs = page.getByRole("tablist", { name: "選城市" }).getByRole("tab");
  await expect(tabs).toHaveCount(20);
  expect(await tabs.allInnerTexts()).toEqual(CITY_ZH);
  // 預設福岡
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel").getByText(new RegExp(`福岡${NOW.source}`)).first()).toBeVisible();
  // 切到札幌：面板換掉、hash 更新、有連到札幌自己的頁面與 12 個月
  await expect(async () => {
    await tabs.nth(3).click();
    await expect(tabs.nth(3)).toHaveAttribute("aria-selected", "true", { timeout: 500 });
  }).toPass();
  expect(new URL(page.url()).hash).toBe("#sapporo");
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByText(new RegExp(`札幌${NOW.source}`)).first()).toBeVisible();
  await expect(panel.locator('a[href="/tools/sapporo-weather"]')).toBeVisible();
  await expect(panel.getByRole("navigation", { name: "札幌每月穿搭" }).getByRole("listitem")).toHaveCount(12);
  // 鍵盤：→ 換下一個城市
  await tabs.nth(3).focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(4)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel").getByText(new RegExp(`沖繩${NOW.source}`)).first()).toBeVisible();
});

test("總覽：網址 #osaka 直接打開大阪；20 城今天溫度一覽 20 列、連到各城頁；季節性頁面連結", async ({ page }) => {
  await page.goto("/tools/japan-weather#osaka");
  await expect(page.getByRole("tab", { name: "大阪" })).toHaveAttribute("aria-selected", "true");
  const table = page.getByRole("region", { name: "20 城今天溫度一覽" });
  await expect(table.locator("li")).toHaveCount(20); // 溫度條（2026-12-03 由表格改成清單）
  for (const slug of ["fukuoka", "osaka", "tokyo", "sapporo", "okinawa", "kyoto", "nagoya", "hiroshima", "sendai", "kumamoto", "kagoshima", "hakodate", "kanazawa", "okayama", "yonago", "miyazaki", "saga", "takamatsu", "matsuyama", "niigata"]) {
    await expect(table.locator(`a[href="/tools/${slug}-weather"]`)).toBeVisible();
  }
  const seasonal = page.getByRole("navigation", { name: "季節性的天氣工具" });
  for (const href of ["/tools/ski-weather", "/tools/sakura", "/tools/sapporo-snow-festival"]) await expect(seasonal.locator(`a[href="${href}"]`)).toBeVisible();
  expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toContain("/tools/japan-weather");
  // 常見問答、JSON-LD
  await expect(page.getByRole("heading", { name: /常見問答/ })).toBeVisible();
  expect(await page.locator('script[type="application/ld+json"]').allTextContents().then((l) => l.join(""))).toContain("FAQPage");
});

test("城市頁上方有「切換城市」：連到總覽與其他 19 城，目前這個城市不是連結；canonical 還是自己", async ({ page }) => {
  await page.goto("/tools/fukuoka-weather");
  const nav = page.getByRole("navigation", { name: "切換城市" });
  await expect(nav.locator('a[href="/tools/japan-weather"]')).toBeVisible();
  await expect(nav.getByRole("link")).toHaveCount(20); // 總覽＋其他 19 城
  await expect(nav.locator('[aria-current="page"]')).toHaveText("福岡");
  expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toContain("/tools/fukuoka-weather");
});

test("工具總覽 /tools 只有一項日本天氣、Ctrl+K 搜城市名找得到城市頁、sitemap 有總覽＋20 城", async ({ page, request }) => {
  await page.goto("/tools");
  const main = page.locator("main");
  await expect(main.locator('a[href="/tools/japan-weather"]').first()).toBeVisible();
  for (const slug of ["fukuoka", "osaka", "tokyo", "sapporo", "okinawa", "kyoto", "nagoya", "hiroshima", "sendai", "kumamoto", "kagoshima", "hakodate", "kanazawa", "okayama", "yonago", "miyazaki", "saga", "takamatsu", "matsuyama", "niigata"]) {
    await expect(main.locator(`a[href="/tools/${slug}-weather"]`)).toHaveCount(0);
  }
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const p of ["japan-weather", "fukuoka-weather", "sendai-weather", "fukuoka-weather/3"]) expect(xml).toContain(`<loc>https://kbs0830.com/tools/${p}</loc>`);
  const llms = await (await request.get("/llms.txt")).text();
  expect(llms).toContain("/tools/japan-weather");
  expect(llms).toContain("/tools/sendai-weather");
});

test.describe("手機 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("第一屏就有城市切換＋今天穿什麼；chip 與連結 ≥44px；不橫向溢出", async ({ page }) => {
    await page.goto("/tools/japan-weather");
    const tabs = page.getByRole("tab");
    await expect(tabs.first()).toBeInViewport();
    for (const t of await tabs.all()) expect((await t.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // 「現在幾度、穿什麼」整句在第一屏（844px）內
    const sentence = page.getByRole("tabpanel").getByText(NOW).first();
    await expect(sentence).toBeVisible();
    const box = (await sentence.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    const row = page.getByRole("region", { name: "20 城今天溫度一覽" }).locator("li a").first();
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });

  test("城市頁的切換城市列在手機上可橫向捲動、每顆 ≥44px", async ({ page }) => {
    await page.goto("/tools/osaka-weather");
    const nav = page.getByRole("navigation", { name: "切換城市" });
    await expect(nav.getByRole("link").first()).toBeVisible();
    // 總覽＋20 城共 21 顆（目前這個是 span）；版面穩定前高度可能是 0，用 poll 等
    await expect.poll(async () => (await nav.evaluate((n) => [...n.children].map((e) => e.getBoundingClientRect().height))).filter((h) => h >= 44).length).toBe(21);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  });
});

test("20 城一覽可排序：北→南、溫度高→低、低→高；sitemap 有總覽（中英日）", async ({ page, request }) => {
  await page.goto("/tools/japan-weather");
  const rows = page.getByRole("region", { name: "20 城今天溫度一覽" }).locator("li");
  await expect(rows.first()).toContainText("札幌"); // 預設北→南
  await expect(rows.last()).toContainText("沖繩");
  const temps = async () => (await rows.locator("span.font-mono").allInnerTexts()).map((t) => parseInt(t, 10));
  await expect(async () => {
    await page.getByRole("button", { name: "溫度高 → 低" }).click();
    await expect(page.getByRole("button", { name: "溫度高 → 低" })).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
  }).toPass();
  const desc = await temps();
  if (desc.every((n) => !Number.isNaN(n))) expect(desc).toEqual(desc.toSorted((a, b) => b - a));
  await page.getByRole("button", { name: "溫度低 → 高" }).click();
  const asc = await temps();
  if (asc.every((n) => !Number.isNaN(n))) expect(asc).toEqual(asc.toSorted((a, b) => a - b));
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const p of ["/tools/japan-weather", "/en/tools/japan-weather", "/ja/tools/japan-weather"]) expect(xml).toContain(`<loc>https://kbs0830.com${p}</loc>`);
});
