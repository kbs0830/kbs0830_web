import { test, expect } from "@playwright/test";

// 台北・台中・高雄的天氣穿搭（2026-12-08，日文版需求：要來台灣的日本人看；中文版共用元件）。
// 每月數字是交通部中央氣象署 1991～2020 年平年值；比較對象是東京；沒有英文版。
const CITIES = [
  { slug: "taipei-weather", zh: "台北", ja: "台北" },
  { slug: "taichung-weather", zh: "台中", ja: "台中" },
  { slug: "kaohsiung-weather", zh: "高雄", ja: "高雄" },
];

for (const c of CITIES) {
  test(`${c.zh}：中文月頁有答案句、氣象署出處、同月互連，月份不合法回 404，sitemap 有 12 頁（中日文）`, async ({ page, request }) => {
    await page.goto(`/tools/${c.slug}/12`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${c.zh} 12 月天氣與穿搭`);
    await expect(page.getByText(new RegExp(`${c.zh} 12 月平均最低 -?[0-9.]+°C、最高 -?[0-9.]+°C，穿「`))).toBeVisible();
    await expect(page.locator("main")).toContainText("東京");
    expect(await page.title()).toMatch(new RegExp(`^12 月${c.zh}天氣與穿著｜平均 `));
    expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toContain(`/tools/${c.slug}/12`);
    await expect(page.locator("a[href^='https://www.cwa.gov.tw/']").first()).toBeAttached();
    await expect(page.getByRole("navigation", { name: "其他城市同月份" }).getByRole("link")).toHaveCount(2);
    await expect(page.getByRole("navigation", { name: "其他月份" }).getByRole("link")).toHaveCount(13);
    for (const bad of ["0", "13", "03", "abc"]) expect((await request.get(`/tools/${c.slug}/${bad}`)).status()).toBe(404);
    const xml = await (await request.get("/sitemap.xml")).text();
    expect((xml.match(new RegExp(`<loc>https://kbs0830.com/tools/${c.slug}/[0-9]+<`, "g")) ?? []).length).toBe(12);
    expect((xml.match(new RegExp(`<loc>https://kbs0830.com/ja/tools/${c.slug}/[0-9]+<`, "g")) ?? []).length).toBe(12);
    expect(xml).toContain(`<loc>https://kbs0830.com/tools/${c.slug}</loc>`);
    expect(xml).toContain(`<loc>https://kbs0830.com/ja/tools/${c.slug}</loc>`);
    expect(xml).not.toContain(`/en/tools/${c.slug}`);
  });

  test(`${c.zh}：日文月頁與城市頁（沒有「臺」、標題不帶站名、有気象署の出典、${c.ja === "高雄" ? "高雄頁本身會提到高雄" : "不提高雄"}）`, async ({ page }) => {
    await page.goto(`/ja/tools/${c.slug}/1`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${c.ja}の1月の天気と服装`);
    await expect(page.getByText(new RegExp(`${c.ja}の1月は、平均最低 -?[0-9.]+°C`))).toBeVisible();
    await expect(page.locator("main")).toContainText("中央気象署");
    await expect(page.locator("main")).toContainText("東京");
    expect(await page.title()).not.toContain("PINGWEI");
    expect(await page.locator("main").innerText()).not.toContain("臺");
    if (c.slug !== "kaohsiung-weather") expect(await page.title()).not.toContain("高雄");
    await page.goto(`/ja/tools/${c.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${c.ja}の天気と服装ガイド（今日・数日先）`);
    await expect(page.getByRole("navigation", { name: `${c.ja}の月別の服装` }).getByRole("link")).toHaveCount(12);
    await expect(page.getByRole("navigation", { name: "ほかの台湾の都市" }).getByRole("link")).toHaveCount(2);
    expect(await page.locator("html").getAttribute("lang")).toBe("ja");
  });
}

test("手機 390px：台北城市頁與月頁不橫向溢出、月份按鈕 ≥ 44px 高", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const p of ["/tools/taipei-weather", "/tools/taipei-weather/7", "/ja/tools/taipei-weather", "/ja/tools/kaohsiung-weather/7"]) {
    await page.goto(p);
    const nav = page.getByRole("navigation", { name: /月別の服装|每月穿搭|其他月份|ほかの月/ }).first();
    for (const h of await nav.locator("ul a").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(h, p).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), p).toBe(true);
  }
});

test("日文城市頁：日本から台湾の飛行時間リンクがある（台北は桃園／松山発着）", async ({ page }) => {
  await page.goto("/ja/tools/taipei-weather");
  await expect(page.getByRole("heading", { name: /日本から台北へ/ })).toBeVisible();
});
