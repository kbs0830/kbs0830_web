import { test, expect } from "@playwright/test";

// 雷達 CSV 下載（給 @nkust.edu.tw 的 Google 帳號，2026-12-03）：本機放行、經過 Cloudflare 沒帶對的 JWT 一律 404、noindex、不進 sitemap、檔名白名單。
// 這頁沒有首頁的 KeyboardShortcuts（不會設 data-hydrated），不用 gotoReady：直接等 h1。
// （真正的 JWT 驗證——網域比對、aud、過期、後台擋掉這個身分——在 src/lib/radar-data/access.test.ts）
const PAGES = ["/radar-data", "/en/radar-data", "/api/radar-data?file=2026-01-01-flights.csv"];

test("雷達資料下載：外部（沒有對的 JWT）404、本機頁面 200 且 noindex", async ({ request, page }) => {
  for (const p of PAGES) {
    expect((await request.get(p, { headers: { "cf-connecting-ip": "203.0.113.9" } })).status(), p).toBe(404);
    expect((await request.get(p, { headers: { "cf-connecting-ip": "203.0.113.9", "cf-access-jwt-assertion": "a.b.c" } })).status(), p).toBe(404);
  }
  for (const p of ["/radar-data", "/en/radar-data"]) {
    await page.goto(p);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByText(/ICAO|icao24/).first()).toBeVisible(); // 欄位說明有寫「拿掉了什麼」
  }
  await page.goto("/en/radar-data");
  await expect(page.locator("h1")).toBeVisible();
  expect(await page.locator("main").innerText()).not.toMatch(/\p{Script=Han}/u);
});

test("雷達資料下載：不進 sitemap；後台其他頁面不受影響（外部仍 404）", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).not.toContain("radar-data");
  expect((await request.get("/admin/radar-csv", { headers: { "cf-connecting-ip": "203.0.113.9" } })).status()).toBe(404);
});

test("雷達資料下載 API：亂檔名 404", async ({ request }) => {
  for (const f of ["", "../radar.json", "..%2Fradar.json", "2026-01-01-flights.csv/../../x", "2026-01-01-secret.csv", "2026-01-01-flights.csv"]) {
    expect((await request.get(`/api/radar-data?file=${f}`)).status(), f).toBe(404);
  }
});
