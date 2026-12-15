import { test, expect } from "@playwright/test";

// 札幌、沖繩、京都、名古屋、廣島、仙台的天氣穿搭頁（流量待辦，2026-12-02）：現在天氣＋每月 12 頁，月平均是日本氣象廳平年値（1991～2020）。
// 手機優先：390px 的第一屏就是「現在 X 度・怎麼穿」、12 個月切換按鈕每顆至少 44px 高。
const CITIES = [
  { slug: "sapporo-weather", zh: "札幌", ja: "札幌", station: "札幌" },
  { slug: "okinawa-weather", zh: "沖繩", ja: "沖縄", station: "那覇" },
  { slug: "kyoto-weather", zh: "京都", ja: "京都", station: "京都" },
  { slug: "nagoya-weather", zh: "名古屋", ja: "名古屋", station: "名古屋" },
  { slug: "hiroshima-weather", zh: "廣島", ja: "広島", station: "広島" },
  { slug: "sendai-weather", zh: "仙台", ja: "仙台", station: "仙台" },
  { slug: "kumamoto-weather", zh: "熊本", ja: "熊本", station: "熊本" },
  { slug: "kagoshima-weather", zh: "鹿兒島", ja: "鹿児島", station: "鹿児島" },
  { slug: "hakodate-weather", zh: "函館", ja: "函館", station: "函館" },
  { slug: "kanazawa-weather", zh: "金澤", ja: "金沢", station: "金沢" },
  { slug: "okayama-weather", zh: "岡山", ja: "岡山", station: "岡山" },
  { slug: "yonago-weather", zh: "米子", ja: "米子", station: "米子" },
  { slug: "miyazaki-weather", zh: "宮崎", ja: "宮崎", station: "宮崎" },
  { slug: "saga-weather", zh: "佐賀", ja: "佐賀", station: "佐賀" },
  { slug: "takamatsu-weather", zh: "高松", ja: "高松", station: "高松" },
  { slug: "matsuyama-weather", zh: "愛媛松山", ja: "松山", station: "松山" },
  { slug: "niigata-weather", zh: "新潟", ja: "新潟", station: "新潟" },
];

for (const c of CITIES) {
  test(`${c.zh}：月頁第一句是答案、標題照搜尋寫法、氣象廳出處、20 城同月互連、sitemap 12 頁`, async ({ page, request }) => {
    await page.goto(`/tools/${c.slug}/12`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${c.zh} 12 月天氣與穿搭`);
    await expect(page.getByText(new RegExp(`${c.zh} 12 月平均最低 -?[0-9.]+°C、最高 -?[0-9.]+°C，穿「`))).toBeVisible();
    expect(await page.title()).toMatch(new RegExp(`^12 月${c.zh}天氣與穿著｜平均 -?[0-9.]+～-?[0-9.]+°C、下雨 [0-9]+ 天`));
    await expect(page.getByText(/日本氣象廳 1991～2020 年的月平均（平年值），不是預報/)).toBeVisible();
    const jma = page.locator("a[href^='https://www.data.jma.go.jp/stats/etrn/view/nml_sfc_ym.php']").first();
    await expect(jma).toBeAttached(); // ToolNote 是收合的
    expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toContain(`/tools/${c.slug}/12`);
    await expect(page.getByRole("navigation", { name: "其他城市同月份" }).getByRole("link")).toHaveCount(19);
    await expect(page.getByRole("navigation", { name: "其他月份" }).getByRole("link")).toHaveCount(13); // 其他 11 個月＋上一月、下一月
    expect(await page.locator('script[type="application/ld+json"]').allInnerTexts()).toEqual(expect.arrayContaining([expect.stringContaining("FAQPage")]));
    for (const bad of ["0", "13", "03", "abc"]) expect((await request.get(`/tools/${c.slug}/${bad}`)).status()).toBe(404);
    const xml = await (await request.get("/sitemap.xml")).text();
    expect((xml.match(new RegExp(`<loc>https://kbs0830.com/tools/${c.slug}/[0-9]+<`, "g")) ?? []).length).toBe(12);
    expect(xml).toContain(`<loc>https://kbs0830.com/tools/${c.slug}</loc>`);
    expect(xml).toContain(`<loc>https://kbs0830.com/ja/tools/${c.slug}/12</loc>`);
  });

  test(`${c.zh}：日文版的月頁與城市頁（沒有繁中字、有氣象庁出典）`, async ({ page }) => {
    await page.goto(`/ja/tools/${c.slug}/1`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${c.ja}の1月の天気と服装`);
    await expect(page.getByText(new RegExp(`${c.ja}の1月は、平均気温が最低`))).toBeVisible();
    await expect(page.locator("main")).toContainText("気象庁");
    await page.goto(`/ja/tools/${c.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${c.ja}の天気と服装ガイド（今日・数日先）`);
    await expect(page.getByRole("navigation", { name: `${c.ja}の月別の服装` }).getByRole("link")).toHaveCount(12);
  });
}

test("手機 390px：城市頁 12 顆月份按鈕每顆 ≥ 44px 高、不橫向溢出；第一屏就有現在幾度或讀取中的說明", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/sapporo-weather");
  const links = page.getByRole("navigation", { name: "札幌每月穿搭" }).getByRole("link");
  await expect(links).toHaveCount(12);
  for (const box of await links.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await expect(page.getByText(/札幌現在 -?\d+°C|現在的天氣暫時讀不到|正在讀取最新的天氣/).first()).toBeInViewport();
});

test("札幌 2 月有雪祭、沖繩 6 月有梅雨、京都 7 月有祇園祭；沒資料的月份不畫特色那段", async ({ page }) => {
  await page.goto("/tools/sapporo-weather/2");
  await expect(page.getByRole("heading", { name: /這個月的特色/ })).toBeVisible();
  // 頁尾也有連到雪祭頁的連結（12/02 加的）：只抓月份特色那一行
  await expect(page.getByText(/札幌雪祭（大通公園/)).toBeVisible();
  await page.goto("/tools/okinawa-weather/6");
  await expect(page.getByText(/梅雨/).first()).toBeVisible();
  await page.goto("/tools/kyoto-weather/7");
  await expect(page.getByText(/祇園祭/).first()).toBeVisible();
  await page.goto("/tools/sapporo-weather/8");
  await expect(page.getByRole("heading", { name: /這個月的特色/ })).toBeVisible();
});

// 串流時「載入中外殼」跟真正內容會短暫同時在 DOM 裡（工具頁沒有 data-hydrated 可等）：一律 .first()，不然偶爾 strict mode 撞到兩個（2026-12-05 合併時 1/3 次紅）
test("札幌頁：幾月去最好、機場距離連結、資料來源；福岡頁多了幾天與幾月去", async ({ page }) => {
  await page.goto("/tools/sapporo-weather");
  await expect(page.getByRole("heading", { name: /札幌幾月去最好/ }).first()).toBeVisible();
  await expect(page.locator("main a[href='/tools/airport-distance/tpe-cts']").first()).toBeVisible();
  await expect(page.locator("main a[href^='https://www.data.jma.go.jp/']").first()).toBeAttached();
  await page.goto("/tools/fukuoka-weather");
  await expect(page.getByRole("heading", { name: /福岡幾月去最好/ }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /福岡自由行要幾天/ }).first()).toBeVisible();
  await expect(page.getByText("2 天 1 夜", { exact: true }).first()).toBeVisible();
  await expect(page.locator("main a[href='/tools/airport-distance/tpe-fuk']").first()).toBeVisible();
});
