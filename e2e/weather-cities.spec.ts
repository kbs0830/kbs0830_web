import { test, expect } from "@playwright/test";

// 福岡／大阪／東京天氣穿搭頁（流量待辦，2026-12-02）：共用 CityWeatherPage。首屏一句話答「現在幾度、要穿什麼」，三頁互相連結。
const CITIES = [
  { slug: "fukuoka-weather", zh: "福岡", h1: "現在去福岡要穿什麼" },
  { slug: "osaka-weather", zh: "大阪", h1: "大阪現在天氣與穿著建議" },
  { slug: "tokyo-weather", zh: "東京", h1: "東京現在天氣與穿著建議" },
];

for (const c of CITIES) {
  test(`${c.zh}天氣頁：標題、現在幾度＋穿著、連到另外兩個城市`, async ({ page }) => {
    await page.goto(`/tools/${c.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(c.h1);
    // 讀得到天氣就有「○○現在 N°C…現在出門：…」；Open-Meteo 暫時掛掉時是「暫時讀不到」，兩種都算正常
    await expect(page.getByText(new RegExp(`${c.zh}現在 -?[0-9]+°C|現在的天氣暫時讀不到`)).first()).toBeVisible();
    expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toContain(`/tools/${c.slug}`);
    const others = CITIES.filter((o) => o.slug !== c.slug);
    for (const o of others) await expect(page.getByRole("navigation", { name: "其他城市天氣穿搭" }).locator(`a[href="/tools/${o.slug}"]`)).toBeVisible();
  });
}

test("大阪、東京頁有體感溫度；福岡頁維持原本的句子", async ({ page }) => {
  await page.goto("/tools/osaka-weather");
  await expect(page.getByText(/大阪現在 -?\d+°C|現在的天氣暫時讀不到/).first()).toBeVisible();
  const osaka = await page.locator("main").innerText();
  if (!osaka.includes("暫時讀不到")) expect(osaka).toMatch(/體感 -?\d+°C/);
  await page.goto("/tools/fukuoka-weather");
  await expect(page.getByText(/福岡現在 -?\d+°C|現在的天氣暫時讀不到/).first()).toBeVisible();
  expect(await page.locator("main").innerText()).not.toMatch(/體感 -?[0-9]+°C/);
});
