import { test, expect, type Page } from "@playwright/test";

// 匿名使用數據（2026-12-04）：UsageTracker 在瀏覽器閒下來之後載入，捲動／點 data-track／離開頁面時用 sendBeacon 送到 /api/events。
// 這裡攔下 /api/events（不讓請求打到伺服器；本機沒有 cf-ipcountry，伺服器本來也不記），只看「瀏覽器送了什麼」跟「有沒有寫 cookie」。
// 伺服器端的白名單、大小、頻率限制在 src/app/api/events/route.test.ts。
type Ev = (string | number)[];

async function collect(page: Page) {
  const batches: { e: Ev[] }[] = [];
  await page.route("**/api/events", async (route) => {
    batches.push(JSON.parse(route.request().postData() ?? "{}"));
    await route.fulfill({ status: 204 });
  });
  return { all: () => batches.flatMap((b) => b.e), batches };
}

// data-hydrated 只有首頁有（KeyboardShortcuts 掛在首頁），其他頁用 load 就夠：追蹤程式本身會在每一輪 poll 裡等
const open = (page: Page, path: string) => page.goto(path, { waitUntil: "load" });

// 模擬「分頁變成背景」：追蹤程式這時把還沒送的整批送出（真的切分頁的行為，不用等 pagehide）
const hideTab = (page: Page) =>
  page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
const showTab = (page: Page) =>
  page.evaluate(() => {
    delete (document as unknown as Record<string, unknown>).hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });

test("開頁、捲到底、點 data-track 的星號 → 送出正確格式的批次，而且沒寫任何 cookie", async ({ page, context }) => {
  const sent = await collect(page);
  await open(page, "/blog/tailwind-v4-bracket-var");

  // 追蹤程式要等瀏覽器閒下來才載入：捲動直到收到捲動事件（沒載入前的捲動會被當成沒發生，所以每輪都從頂端重捲一次）
  await expect
    .poll(
      async () => {
        await page.evaluate(() => {
          scrollTo(0, 0);
          scrollTo(0, document.documentElement.scrollHeight);
        });
        await page.waitForTimeout(150);
        await hideTab(page);
        await showTab(page);
        return sent.all().some((e) => e[0] === "s");
      },
      { timeout: 15_000 },
    )
    .toBe(true);

  // 追蹤程式一載入就會依目前位置記一次（頂端大約 25%）：確定載入後再捲到底、離開，這樣 50／75／100 都會在
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  await hideTab(page);
  await showTab(page);
  const events = sent.all();
  // 捲到底：25／50／75／100 每個門檻各一次（每次瀏覽只算一次）
  const steps = events.filter((e) => e[0] === "s").map((e) => e[2]);
  expect(steps.toSorted((a, b) => Number(a) - Number(b))).toEqual([25, 50, 75, 100]);
  for (const e of events.filter((e) => e[0] === "s")) expect(e[1]).toBe("/blog/tailwind-v4-bracket-var");
  // 離開（變成背景）時送出停留時間：只有區間 0～4，沒有精確秒數
  const dwell = events.find((e) => e[0] === "d");
  expect(dwell).toBeTruthy();
  expect([0, 1, 2, 3, 4]).toContain(dwell![2]);

  // 點有 data-track 的元素：工具總覽的收藏星號
  await open(page, "/tools");
  const star = page.locator('[data-track="tool-fav"]').first();
  await expect(star).toBeVisible();
  await expect
    .poll(
      async () => {
        await star.click();
        await hideTab(page);
        await showTab(page);
        return sent.all().some((e) => e[0] === "c");
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  expect(sent.all().find((e) => e[0] === "c")).toEqual(["c", "/tools", "tool-fav"]);

  // 每一批：{ e: [...] }、不超過 20 筆、事件型別都在白名單、沒有任何像識別碼的欄位
  for (const b of sent.batches) {
    expect(Object.keys(b)).toEqual(["e"]);
    expect(b.e.length).toBeLessThanOrEqual(20);
    for (const ev of b.e) {
      expect(["s", "c", "x", "d", "r"]).toContain(ev[0]);
      expect(String(ev[1])).toMatch(/^\/[a-z0-9/-]*$/);
    }
  }

  // 沒有 cookie（頁面程式沒寫、伺服器沒設）
  expect(await page.evaluate(() => document.cookie)).toBe("");
  expect(await context.cookies()).toEqual([]);
});

test("站長標了「不計入」（kbs-not-me）的瀏覽器完全不送", async ({ page }) => {
  const sent = await collect(page);
  await page.addInitScript(() => localStorage.setItem("kbs-not-me", "1"));
  await open(page, "/blog/tailwind-v4-bracket-var");
  await page.evaluate(() => new Promise((r) => requestIdleCallback(() => r(1), { timeout: 5000 })));
  await page.waitForTimeout(500);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  await hideTab(page);
  await page.waitForTimeout(300);
  expect(sent.all()).toEqual([]);
});

test("瀏覽器端程式錯誤：路徑、訊息、檔名、瀏覽器家族；訊息裡網址的 ? 參數去掉", async ({ page }) => {
  const sent = await collect(page);
  await open(page, "/now");
  await expect
    .poll(
      async () => {
        await page.evaluate(() => {
          // 丟在 setTimeout 裡：變成真的 window error（不是 evaluate 自己接住的例外）
          setTimeout(() => {
            throw new Error("boom https://kbs0830.com/api/x?token=secret-123");
          });
        });
        await page.waitForTimeout(100);
        await hideTab(page);
        await showTab(page);
        return sent.all().some((e) => e[0] === "x");
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  const err = sent.all().find((e) => e[0] === "x")!;
  expect(err[1]).toBe("/now");
  expect(String(err[2])).toContain("boom https://kbs0830.com/api/x");
  expect(JSON.stringify(err)).not.toContain("secret-123");
  expect(["c", "s", "f", "o"]).toContain(err[4]);
});

test("後台不送使用數據", async ({ page }) => {
  const sent = await collect(page);
  await page.goto("/admin/traffic");
  await page.evaluate(() => new Promise((r) => requestIdleCallback(() => r(1), { timeout: 5000 })));
  await page.waitForTimeout(500);
  await hideTab(page);
  await page.waitForTimeout(300);
  expect(sent.all()).toEqual([]);
});

// /admin/usage（桌機本機免登入）：測試 server 用空的暫存 data，所以只驗框架、區間切換、空狀態；有資料時的排序在 UsageView 的畫面截圖手動確認
test("/admin/usage：五個區塊、近 7／30 天切換", async ({ page }) => {
  await page.goto("/admin/usage");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("使用數據");
  for (const title of ["各頁捲動漏斗", "最常被按的互動", "程式錯誤", "各頁停留時間", "交通熱門起訖"]) {
    await expect(page.getByRole("heading", { level: 2, name: new RegExp(title) })).toBeVisible();
  }
  const d7 = page.getByRole("button", { name: "近 7 天" });
  const d30 = page.getByRole("button", { name: "近 30 天" });
  await expect(d7).toHaveAttribute("aria-pressed", "true");
  await d30.click();
  await expect(d30).toHaveAttribute("aria-pressed", "true");
  await expect(d7).toHaveAttribute("aria-pressed", "false");
  // 沒資料：每個區塊寫「還沒有…」；有資料（手動塞過假資料的測試 server）：清單可以高到低／低到高切換
  const sort = page.getByRole("button", { name: /^↓ 高到低$/ }).first();
  if (await sort.count()) {
    await sort.click();
    await expect(page.getByRole("button", { name: /^↑ 低到高$/ }).first()).toBeVisible();
  } else {
    await expect(page.getByText("這段時間還沒有互動資料。")).toBeVisible();
  }
});
