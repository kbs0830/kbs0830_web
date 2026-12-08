import { test, expect } from "@playwright/test";

// 大阪、東京每月天氣與穿搭（流量待辦，2026-12-02）：/tools/osaka-weather/3、/tools/tokyo-weather/12，各 12 頁；做法跟福岡每月頁一樣。
const CITIES = [
  { slug: "osaka-weather", zh: "大阪" },
  { slug: "tokyo-weather", zh: "東京" },
];

for (const { slug, zh } of CITIES) {
  test(`${zh}月份頁：第一句是答案、標題帶搜尋字、有資料來源、13 城同月互連`, async ({ page }) => {
    await page.goto(`/tools/${slug}/1`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${zh} 1 月天氣與穿搭`);
    await expect(page.getByText(new RegExp(`${zh} 1 月平均最低 -?[0-9.]+°C、最高 [0-9.]+°C，穿「冬季重裝」`))).toBeVisible();
    await expect(page.getByText("這是近 10 年的月平均，不是預報")).toBeVisible();
    // 2026-12-07 頁尾瘦身：出處收在預設收合的「出處與說明」，點開才看得到
    const note = page.locator("details", { hasText: "出處與說明" }).first();
    await note.locator("summary").click();
    await expect(note.getByText(/Open-Meteo/).first()).toBeVisible();
    expect(await page.title()).toContain(`${zh} 1 月天氣與穿搭`);
    expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toContain(`/tools/${slug}/1`);
    const same = page.getByRole("navigation", { name: "其他城市同月份" }).getByRole("link");
    await expect(same).toHaveCount(12); // 13 城互連：其他 12 個城市
    await expect(page.getByRole("navigation", { name: "其他月份" }).getByRole("link")).toHaveCount(13); // 其他 11 個月＋上一月、下一月
  });

  test(`${zh}：不是 1～12 的月份 404；現在天氣頁列出 12 個月、sitemap 有 12 頁`, async ({ page, request }) => {
    for (const bad of ["0", "13", "03", "abc"]) expect((await request.get(`/tools/${slug}/${bad}`)).status()).toBe(404);
    await page.goto(`/tools/${slug}`);
    await expect(page.getByRole("navigation", { name: `${zh}每月穿搭` }).getByRole("link")).toHaveCount(12);
    const xml = await (await request.get("/sitemap.xml")).text();
    expect((xml.match(new RegExp(`<loc>https://kbs0830.com/tools/${slug}/[0-9]+<`, "g") /* 日文版 /ja/tools/… 也在 sitemap（2026-12-02），只數中文那 12 頁 */) ?? []).length).toBe(12);
  });
}

test("福岡月份頁也連到大阪、東京同月份", async ({ page }) => {
  await page.goto("/tools/fukuoka-weather/5");
  const same = page.getByRole("navigation", { name: "其他城市同月份" });
  await expect(same.getByRole("link", { name: "大阪 5 月天氣與穿搭" })).toHaveAttribute("href", "/tools/osaka-weather/5");
  await expect(same.getByRole("link", { name: "東京 5 月天氣與穿搭" })).toHaveAttribute("href", "/tools/tokyo-weather/5");
});
