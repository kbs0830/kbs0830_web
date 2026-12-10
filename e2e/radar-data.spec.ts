import { test, expect } from "@playwright/test";

// 雷達 CSV 下載（給 @nkust.edu.tw 的 Google 帳號，2026-12-03）：本機放行、經過 Cloudflare 沒帶對的 JWT 一律 404、noindex、不進 sitemap、檔名白名單。
// 這頁沒有首頁的 KeyboardShortcuts（不會設 data-hydrated），不用 gotoReady：直接等 h1。
// （真正的 JWT 驗證——網域比對、aud、過期、後台擋掉這個身分——在 src/features/radar-data/lib/access.test.ts）
const PAGES = ["/radar-data", "/en/radar-data", "/api/radar-data?file=2026-01-01-flights.csv"];

test("雷達資料下載：外部（沒有對的 JWT）404、本機頁面 200 且 noindex", async ({ request, page }) => {
  for (const p of PAGES) {
    expect((await request.get(p, { headers: { "cf-connecting-ip": "203.0.113.9" } })).status(), p).toBe(404);
    expect((await request.get(p, { headers: { "cf-connecting-ip": "203.0.113.9", "cf-access-jwt-assertion": "a.b.c" } })).status(), p).toBe(404);
  }
  for (const p of ["/radar-data", "/en/radar-data"]) {
    await page.goto(p);
    await expect(page.locator("h1").last()).toBeVisible(); // 串流中 Suspense 的載入殼也有一個 h1，換掉前會有兩個
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByText(/ICAO|icao24/).first()).toBeVisible(); // 欄位說明有寫「拿掉了什麼」
  }
  await page.goto("/en/radar-data");
  await expect(page.locator("h1").last()).toBeVisible(); // 串流中 Suspense 的載入殼也有一個 h1，換掉前會有兩個
  expect(await page.locator("main").innerText()).not.toMatch(/\p{Script=Han}/u);
});

test("雷達資料下載：不進 sitemap；後台其他頁面不受影響（外部仍 404）", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).not.toContain("radar-data");
  expect((await request.get("/admin/radar-csv", { headers: { "cf-connecting-ip": "203.0.113.9" } })).status()).toBe(404);
});

test("雷達資料下載 API：亂檔名 404（沒登入連 daily-history.csv 也是 404）", async ({ request }) => {
  for (const f of ["", "../radar.json", "..%2Fradar.json", "2026-01-01-flights.csv/../../x", "2026-01-01-secret.csv", "2026-01-01-flights.csv", "daily-history.csv", "../daily-history.csv", "daily-history.csv/../x", "history-daily.csv", "history-2026-12-01-flights.csv", "history-..%2Fx.csv", "radar-history/2026-12-01-flights.csv"]) {
    expect((await request.get(`/api/radar-data?file=${f}`)).status(), f).toBe(404);
  }
});

// 個人 API 金鑰（2026-12-03）：頁面按「產生金鑰」→ 只顯示一次 → 用 Bearer 打 /api/v1/radar-data（Access 範圍外）→ 後台看得到 → 撤銷後 401
test("/nkust 轉到 /radar-data；API 沒金鑰 401、產生金鑰後可用、撤銷後失效、不在 /developers", async ({ page, request }) => {
  const res = await request.get("/nkust", { maxRedirects: 0 });
  expect([307, 302]).toContain(res.status());
  expect(res.headers().location).toMatch(/\/radar-data$/);

  expect((await request.get("/api/v1/radar-data")).status()).toBe(401);
  expect((await request.get("/api/v1/radar-data?key=kbsr_x")).status()).toBe(400);

  await page.goto("/radar-data");
  await page.getByRole("button", { name: "產生金鑰" }).click();
  const key = (await page.locator("code").first().innerText()).trim();
  expect(key).toMatch(/^kbsr_[\w-]{43}$/);
  await expect(page.locator("pre")).toContainText(key); // 範例換成真的金鑰（只在這個畫面）

  const ok = await request.get("/api/v1/radar-data", { headers: { authorization: `Bearer ${key}` } });
  expect(ok.status()).toBe(200);
  const listing = await ok.json();
  expect(Array.isArray(listing.files)).toBe(true);
  expect(Array.isArray(listing.historyFiles)).toBe(true);
  expect(listing.historySource.license).toBe("ODbL 1.0"); // 歷史回補檔的來源與授權要跟著列表回傳

  await page.goto("/admin/radar-csv");
  await expect(page.getByText("API 金鑰").first()).toBeVisible();
  await expect(page.getByText(key.slice(0, 10)).first()).toBeVisible();

  await page.goto("/radar-data");
  await page.getByRole("button", { name: "撤銷" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "撤銷" }).click(); // 確認框是 <ConfirmModal>，不是原生 confirm
  await expect(page.getByText("還沒有金鑰")).toBeVisible();
  expect((await request.get("/api/v1/radar-data", { headers: { authorization: `Bearer ${key}` } })).status()).toBe(401);

  for (const p of ["/developers", "/api/v1/openapi.json", "/en/developers"]) expect(await (await request.get(p)).text(), p).not.toContain("radar-data");
});
