import { expect, test, type Page } from "@playwright/test";
import { gotoReady } from "./helpers";

// 全站頁尾瘦身（2026-12-08，三家 AI 討論後使用者選方案 A）：
//   - 首頁即時資訊只剩「いま N 人／造訪數／正常運作」：高雄福岡時鐘＋天氣（跟連絡先航線重複）、Cloudflare 近 30 天訪客（跟自家造訪數差 17 倍）拿掉
//   - 手機：版權與「12-08 更新」同一列、沒有「· kbs0830」連結；第二列語言＋隱私權＋無障礙＋「更多 +」
//   - 每個連結都有 data-track="footer:*"（只存彙總次數；沒有它就查不到頁尾連結的點擊）
// 高度上限是防退步：改版前手機子頁 173px、首頁 266px（390px）。量 <footer> 的 getBoundingClientRect。
// 實測（正式站模擬）：390／375＝109px、360／320＝141px（「更多 +」放不進第二列，多一列；2026-12-10 連結改 44px 高後 153px）；首頁 390＝156px。

const footerHeight = (page: Page) => page.evaluate(() => Math.round(document.querySelector("footer")!.getBoundingClientRect().height));

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
}

test.describe("手機頁尾高度", () => {
  test.use({ hasTouch: true, serviceWorkers: "block" });
  const cases: { width: number; sub: number }[] = [
    { width: 390, sub: 125 },
    { width: 375, sub: 125 },
    { width: 360, sub: 160 }, // 2026-12-10 觸控範圍 44px：360／320 放不下的第三列從 32 變 44px，141 → 153
    { width: 320, sub: 160 },
  ];
  for (const { width, sub } of cases) {
    test(`${width}px：子頁頁尾 ≤ ${sub}px、首頁 ≤ ${width >= 375 ? 200 : 235}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await open(page, "/tools/jpy");
      expect(await footerHeight(page)).toBeLessThanOrEqual(sub);
      await gotoReady(page, "/");
      // 即時資訊（造訪數、正常運作）串流／fetch 進來後才完整；等一下再量，量到最壞的情況
      await page.waitForTimeout(1500);
      expect(await footerHeight(page)).toBeLessThanOrEqual(width >= 375 ? 200 : 235);
    });
  }

  test("390px：版權與更新同一列、沒有「· kbs0830」連結；語言、隱私權、無障礙、更多同一列", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "/tools/jpy");
    const footer = page.locator("footer");
    await expect(footer.getByRole("link", { name: "kbs0830", exact: true })).toBeHidden();
    const update = footer.getByRole("link", { name: /^\d\d-\d\d 更新$/ });
    await expect(update).toBeVisible();
    await expect(update).toHaveAttribute("href", "/changelog");
    const top = (loc: ReturnType<typeof footer.locator>) => loc.evaluate((el) => Math.round(el.getBoundingClientRect().top));
    const copyright = footer.getByText(/© 20\d\d PINGWEI LI/);
    expect(Math.abs((await top(copyright)) - (await top(update)))).toBeLessThan(12); // 同一列（兩者都是 44px 高的列，文字置中）
    const row = [footer.getByRole("link", { name: "English", exact: true }), footer.getByRole("link", { name: "日本語", exact: true }), footer.getByRole("link", { name: "隱私權" }), footer.getByRole("link", { name: "無障礙" }), footer.locator("summary")];
    const tops = await Promise.all(row.map((l) => top(l as never)));
    expect(new Set(tops).size).toBe(1); // 390px 放得進同一列
  });

  test("「更多」有 ＋ 提示，展開變 −，露出其餘 5 個說明頁", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "/tools/jpy");
    const summary = page.locator("footer summary");
    // summary 是 inline-flex，更多／＋是兩個 flex 項目，innerText 會中間斷行：用 \s* 接
    await expect(summary).toHaveText(/^更多\s*\+$/, { useInnerText: true });
    await summary.click();
    await expect(summary).toHaveText(/^更多\s*−$/, { useInnerText: true });
    for (const name of ["Cookie", "使用條款", "授權", "AI", "安全回報"]) await expect(page.locator("footer details").getByRole("link", { name, exact: true })).toBeVisible();
  });
});

test.describe("桌機頁尾", () => {
  test.use({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });

  test("子頁與首頁都是兩列（≤ 125px）；完整的「最後更新」與 kbs0830 連結還在；7 個說明頁直接列出", async ({ page }) => {
    await open(page, "/tools/jpy");
    const footer = page.locator("footer");
    expect(await footerHeight(page)).toBeLessThanOrEqual(125);
    await expect(footer.getByRole("link", { name: "kbs0830", exact: true })).toBeVisible();
    await expect(footer.getByRole("link", { name: /^最後更新 20\d\d-\d\d-\d\d \d\d:\d\d/ })).toBeVisible();
    for (const name of ["隱私權", "Cookie", "使用條款", "無障礙", "授權", "AI", "安全回報"]) await expect(footer.getByRole("link", { name, exact: true })).toBeVisible();
    await gotoReady(page, "/");
    await page.waitForTimeout(1500);
    expect(await footerHeight(page)).toBeLessThanOrEqual(125);
  });
});

for (const [path, locale, banned] of [
  ["/", "zh", /高雄|福岡|Cloudflare/],
  ["/en", "en", /Kaohsiung|Fukuoka|Cloudflare/],
  ["/ja", "ja", /高雄|福岡|Cloudflare/],
] as const) {
  test(`${locale} 首頁頁尾：沒有時鐘＋天氣、沒有 Cloudflare；有「いま N 人」`, async ({ page }) => {
    await gotoReady(page, path);
    await page.waitForTimeout(1500);
    const text = await page.locator("footer").innerText();
    expect(text).not.toMatch(banned);
    await expect(page.locator("footer")).toContainText(locale === "en" ? /online/ : "いま");
  });
}

test("頁尾每個連結都有 data-track=footer:*（含收進「更多」的、語言切換）", async ({ page }) => {
  await open(page, "/tools/jpy");
  const names = await page.locator("footer").evaluate((f) => [...f.querySelectorAll("a, summary")].map((e) => e.getAttribute("data-track")));
  expect(names.length).toBeGreaterThan(10);
  for (const n of names) expect(n).toMatch(/^footer:[a-z0-9-]{1,30}$/);
  expect(names).toEqual(expect.arrayContaining(["footer:home", "footer:updated", "footer:lang-en", "footer:lang-ja", "footer:policy-privacy", "footer:policy-accessibility", "footer:more"]));
  // 首頁多一個狀態連結（資料抓不到時整個不出現，所以不強求）
  await gotoReady(page, "/");
  const home = await page.locator("footer").evaluate((f) => [...f.querySelectorAll("a, summary")].map((e) => e.getAttribute("data-track")));
  for (const n of home) expect(n).toMatch(/^footer:[a-z0-9-]{1,30}$/);
});

test("點頁尾的「更多」→ 瀏覽器送出 [c, 路徑, footer:more]，只有彙總欄位", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const sent: (string | number)[][] = [];
  await page.route("**/api/events", async (route) => {
    sent.push(...(JSON.parse(route.request().postData() ?? "{}").e ?? []));
    await route.fulfill({ status: 204 });
  });
  await page.goto("/tools/jpy", { waitUntil: "load" });
  const summary = page.locator("footer summary");
  const hide = () =>
    page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
  const show = () =>
    page.evaluate(() => {
      delete (document as unknown as Record<string, unknown>).hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
  // 追蹤程式要等瀏覽器閒下來才載入：點到收得到為止（跟 usage-events.spec 同一個做法）
  await expect
    .poll(
      async () => {
        await summary.click();
        await hide();
        await show();
        return sent.some((e) => e[0] === "c");
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  expect(sent.find((e) => e[0] === "c")).toEqual(["c", "/tools/jpy", "footer:more"]);
});
