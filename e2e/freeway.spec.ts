import { test, expect, type Page } from "@playwright/test";

// 國道即時路況 /tools/freeway（2026-12-06）：資料是 TDX 即時的（測試站真的會打 TDX，全站每 5 分鐘 1 次）。
// 子頁面沒有 data-hydrated（不用 gotoReady），用 networkidle 等 hydration。
// 抓得到＝有一句結論、排行、壅塞條、城市時間；抓不到＝「暫時拿不到」說明。兩種都要是正常畫面。

const open = (page: Page, path: string) => page.goto(path, { waitUntil: "networkidle" });

test("HTML 本身就有答案：標題、canonical、結論或說明、TDX 出處、FAQ", async ({ request }) => {
  const html = await (await request.get("/tools/freeway")).text();
  expect(html).toMatch(/<title>國道即時路況/);
  expect(html).toContain('<link rel="canonical" href="https://kbs0830.com/tools/freeway"');
  expect(html).toMatch(/現在國道(最塞的是|沒有壅塞路段)|暫時拿不到國道即時資料/);
  expect(html).toContain("交通部運輸資料流通服務平臺（TDX）");
  expect(html).toContain("國道現在哪裡塞車？");
});

test("排行可切慢→快／快→慢、壅塞條可點、連到國道客運", async ({ page }) => {
  await open(page, "/tools/freeway");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("國道即時路況");
  if (await page.getByText("暫時拿不到國道即時資料").count()) return;

  const items = page.locator("ol li");
  await expect(items.first()).toBeVisible();
  const speedOf = async (i: number) => Number(((await items.nth(i).locator("b").first().textContent()) ?? "").trim());
  const asc = [await speedOf(0), await speedOf(1)];
  expect(asc[0]).toBeLessThanOrEqual(asc[1]);
  await page.getByRole("button", { name: "切換排序方向" }).click();
  await expect(page.getByRole("button", { name: "切換排序方向" })).toBeVisible();
  const first = await speedOf(0);
  const last = await speedOf((await items.count()) - 1);
  expect(first).toBeGreaterThanOrEqual(last);
  expect(page.url()).toContain("rank=speed.desc");

  // 壅塞條：4 條（國 1、國 3 各南下北上），點一下改變下方說明、方向鍵可換段
  const bars = page.getByRole("slider");
  await expect(bars).toHaveCount(4);
  const bar = bars.first();
  const box = (await bar.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height / 2);
  const text1 = await bar.getAttribute("aria-valuetext");
  await bar.press("ArrowRight");
  expect(await bar.getAttribute("aria-valuetext")).not.toBe(text1);

  await expect(page.getByRole("link", { name: /國道客運路線、班次、票價/ })).toHaveAttribute("href", "/tools/intercity-bus");
});

test("手機 390、320 寬都不會左右滑", async ({ page }) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    // 同一頁連開兩次時，測試站上首頁的 RSC 預取（/?_rsc=）會一直掛著，networkidle 等不到（2026-12-07 總機實測；正式站同樣兩次各 6.2／1.5 秒就 idle）。
    // 這支只量版面寬度，用 load＋等內容出現就夠
    await page.goto("/tools/freeway");
    // 串流沒結束前載入中外殼和內容外殼兩個 <main> 同時在 DOM：等剩一個再看內容
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator("main")).toContainText(/現在國道|暫時拿不到/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width}px`).toBe(0);
  }
});
