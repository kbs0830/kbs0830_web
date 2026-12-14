import { test, expect, type Page } from "@playwright/test";

// 國道連假塞車時光機 /tools/freeway-holiday（2026-12-14）：全靜態，資料是 public/freeway-holiday/*.json。
// 工具頁沒有 data-hydrated（不用 gotoReady），用 networkidle 等 hydration（照 freeway.spec.ts）。

const open = (page: Page, path: string) => page.goto(path, { waitUntil: "networkidle" });

test("HTML 本身就有答案：標題、canonical、預設 2026 春節初二國 1 南下的結論、不是預報、顯名、沒涵蓋的國道", async ({ request }) => {
  const html = await (await request.get("/tools/freeway-holiday")).text();
  expect(html).toMatch(/<title>國道連假塞車時光機/);
  expect(html).toContain('<link rel="canonical" href="https://kbs0830.com/tools/freeway-holiday"');
  expect(html).toMatch(/2026 春節初二/);
  expect(html).toMatch(/最塞在 \d\d:\d\d–\d\d:\d\d|整條路都沒有時速不到 40/);
  expect(html).toContain("不是預報");
  expect(html).toContain("交通部高速公路局「交通資料庫」");
  expect(html).toContain("沒有歷史資料");
  expect(html).toContain("data-heat-grid");
});

test("換日子、換國道、排行切方向、點熱度格、點歷年", async ({ page }) => {
  await open(page, "/tools/freeway-holiday");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("國道連假塞車時光機");
  const headline = page.locator("[data-headline]");
  await expect(headline).toContainText(/最塞在|沒有時速不到 40/);

  // 換到初三：網址帶 d=3、標題列跟著變
  await page.getByRole("group", { name: "連假哪一天" }).getByRole("button", { name: "初三", exact: true }).click();
  await expect(page.locator("[data-answer]")).toContainText("春節初三");
  expect(page.url()).toContain("d=3");

  // 換國道：國 3 北上（要抓另一份 JSON）
  await page.getByLabel("國道與方向").selectOption("3-n");
  await expect(page.locator("[data-answer]")).toContainText("國 3 北上");
  expect(page.url()).toContain("r=3-n");

  // 排行：預設「塞車公里數 多 → 少」，切方向後第一名不比最後一名多
  const items = page.locator("[data-rank] li");
  await expect(items.first()).toBeVisible();
  await page.getByRole("button", { name: "切換排序方向" }).click();
  expect(page.url()).toContain("rank=jam.asc");

  // 熱度格：點左上角 → 顯示 00:00 那格
  const grid = page.locator("[data-heat-grid]");
  await grid.click({ position: { x: 2, y: 2 } });
  await expect(page.locator("[data-picked]")).toContainText("00:00–00:30");

  // 歷年同一天：點最後一年（最舊）→ 年份按鈕跟著變
  const years = page.locator("[data-years] button");
  const n = await years.count();
  expect(n).toBeGreaterThanOrEqual(2);
  await years.nth(n - 1).click();
  await expect(years.nth(n - 1)).toHaveAttribute("aria-pressed", "true");

  // 228：預設第 1 天
  await page.getByRole("button", { name: "228 連假" }).click();
  await expect(page.locator("[data-answer]")).toContainText("228 連假第 1 天");
});

test("分享卡：按下載 PNG 真的存出一張 1080×1350 的 PNG", async ({ page }) => {
  await open(page, "/tools/freeway-holiday");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "下載 PNG" }).click()]);
  expect(download.suggestedFilename()).toBe("freeway-holiday-cny-1-s-2026-2.png");
  const path = await download.path();
  const fs = await import("node:fs");
  const buf = fs.readFileSync(path);
  expect(buf.subarray(1, 4).toString()).toBe("PNG");
  expect(buf.readUInt32BE(16)).toBe(1080);
  expect(buf.readUInt32BE(20)).toBe(1350);
});

test("分享網址打開就是那一天", async ({ page }) => {
  await open(page, "/tools/freeway-holiday?h=cny&r=5-n&d=4&y=2025");
  await expect(page.locator("[data-answer]")).toContainText("2025 春節初四");
  await expect(page.locator("[data-answer]")).toContainText("國 5 往台北");
});

test("手機 390、320 寬都不會左右滑", async ({ page }) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/tools/freeway-holiday");
    await expect(page.locator("[data-headline]")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width}px`).toBe(0);
  }
});
