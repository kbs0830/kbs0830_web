import { expect, test } from "@playwright/test";

// /api/radar/live 的延遲規則（2026-12-03）：公開版延遲、帶對金鑰（header）才即時、錯的金鑰不報錯。
// 金鑰靠環境變數 RADAR_LIVE_KEY：測試站有設才測「對的金鑰」（node scripts/test-server.js 繼承 shell 的環境變數）
const KEY = process.env.RADAR_LIVE_KEY;

test("/api/radar/live：沒金鑰、錯的金鑰都是延遲版；對的金鑰才即時", async ({ request }) => {
  const plain = await request.get("/api/radar/live");
  expect(plain.status()).toBe(200);
  expect((await plain.json()).delayMs).toBe(5 * 60_000);
  const wrong = await request.get("/api/radar/live", { headers: { "x-radar-live-key": "definitely-wrong" } });
  expect(wrong.status()).toBe(200);
  expect((await wrong.json()).delayMs).toBe(5 * 60_000);
  // 金鑰放網址（?k=）不算數
  expect((await (await request.get(`/api/radar/live?k=${KEY ?? "x"}`)).json()).delayMs).toBe(5 * 60_000);
  test.skip(!KEY, "測試站沒設 RADAR_LIVE_KEY");
  const live = await request.get("/api/radar/live", { headers: { "x-radar-live-key": KEY! } });
  expect((await live.json()).delayMs).toBe(0);
});

test("/radar/live：沒帶金鑰顯示「畫面延遲約 5 分鐘」，帶金鑰顯示「即時」，API 請求帶 header 不帶 query", async ({ page }) => {
  test.skip(!KEY, "測試站沒設 RADAR_LIVE_KEY");
  await page.goto("/radar/live");
  await expect(page.getByText("畫面延遲約 5 分鐘 · Delayed")).toBeVisible();

  const reqs: { url: string; key: string | undefined }[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/radar/live")) reqs.push({ url: r.url(), key: r.headers()["x-radar-live-key"] });
  });
  await page.goto(`/radar/live?k=${KEY}`);
  await expect(page.getByText("即時 · Live")).toBeVisible();
  expect(reqs.length).toBeGreaterThan(0);
  for (const r of reqs) {
    expect(r.key).toBe(KEY);
    expect(r.url).not.toContain("k=");
  }
});

test("/radar 第一屏有看直播入口（連到 YouTube），沒有直播資料時不輸出 VideoObject", async ({ page }) => {
  for (const p of ["/radar", "/en/radar"]) {
    await page.goto(p);
    const a = page.getByTestId("radar-watch-live").first();
    await expect(a).toBeVisible();
    await expect(a).toHaveAttribute("href", /^https:\/\/www\.youtube\.com\//);
    // 測試站沒有 data/radar-live-stream.json → 不編結構化資料
    expect(await page.locator('script[type="application/ld+json"]').filter({ hasText: "BroadcastEvent" }).count()).toBe(0);
  }
});
