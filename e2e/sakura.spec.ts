import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
// 這些頁面是純伺服器輸出、沒有互動，不用等 hydration（子頁面沒有 data-hydrated 標記），所以用 page.goto

// 日本櫻花開花時間總覽（2026-12-02，流量第二輪③）：/tools/sakura、/en/tools/sakura、/ja/tools/sakura。
// 數字來自氣象廳平年值（lib/travel/sakura.ts，有單元測試）；這裡看畫面：13 城一列、由早到晚、手機不溢出、英文頁沒漢字、天氣頁有連結、axe。

const PAGES = [
  { path: "/tools/sakura", lang: "zh-Hant", first: "沖繩", tokyo: "東京", h1: /日本櫻花開花時間/ },
  { path: "/en/tools/sakura", lang: "en", first: "Okinawa", tokyo: "Tokyo", h1: /Japan Cherry Blossom Dates/ },
  { path: "/ja/tools/sakura", lang: "ja", first: "沖縄", tokyo: "東京", h1: /桜の開花・満開/ },
];

for (const p of PAGES) {
  test(`${p.path}：13 城一列、沖繩最早、東京 3/24 開花`, async ({ page }) => {
    await page.goto(p.path);
    await expect(page.locator("html")).toHaveAttribute("lang", p.lang);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.h1);
    const cities = page.locator("main section[aria-label] > ul > li");
    await expect(cities).toHaveCount(13);
    await expect(cities.first().getByRole("heading", { level: 3 })).toHaveText(p.first);
    const tokyo = cities.filter({ has: page.getByRole("heading", { level: 3, name: p.tokyo, exact: true }) });
    await expect(tokyo).toContainText(p.lang === "en" ? "Mar 24" : p.lang === "ja" ? "3月24日" : "3/24");
    // FAQPage JSON-LD 跟官方預測連結
    expect(await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.some((e) => (e.textContent ?? "").includes('"FAQPage"')))).toBe(true);
    await expect(page.locator('a[href="https://tenki.jp/sakura/expectation/"]')).toBeVisible();
  });
}

test("英文頁看得到的文字沒有漢字", async ({ page }) => {
  await page.goto("/en/tools/sakura");
  const han = await page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest("script, style, [lang='ja'], [lang='zh-Hant'], [hidden]")) continue;
      if (/\p{Script=Han}|[぀-ヿ]/u.test(n.nodeValue ?? "")) out.push((n.nodeValue ?? "").trim().slice(0, 40));
    }
    return out;
  });
  expect(han).toEqual([]);
});

test("3、4 月天氣頁有連到櫻花頁（中英日），沖繩 1 月、札幌 5 月也有", async ({ page }) => {
  for (const [path, label] of [["/tools/osaka-weather/3", "13 個城市的櫻花開花時間"], ["/tools/fukuoka-weather/4", "13 個城市的櫻花開花時間"], ["/tools/okinawa-weather/1", "13 個城市的櫻花開花時間"], ["/tools/sapporo-weather/5", "13 個城市的櫻花開花時間"], ["/en/tools/tokyo-weather/3", "All 13 cities: cherry blossom dates"], ["/ja/tools/kyoto-weather/4", "13都市の桜の開花日はこちら"]]) {
    await page.goto(path);
    await expect(page.getByRole("link", { name: label }), path).toBeVisible();
  }
  await page.goto("/tools/osaka-weather/8");
  await expect(page.getByRole("link", { name: "13 個城市的櫻花開花時間" })).toHaveCount(0);
});

test.describe("手機 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const p of PAGES) {
    test(`${p.path}：不橫向溢出、每城的開花／滿開日期同一排`, async ({ page }) => {
      await page.goto(p.path);
      const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(sw).toBeLessThanOrEqual(cw);
      const first = page.locator("main section[aria-label] > ul > li").first();
      const dts = first.locator("dt");
      const a = await dts.nth(0).boundingBox();
      const b = await dts.nth(1).boundingBox();
      expect(Math.abs((a?.y ?? 0) - (b?.y ?? 99))).toBeLessThan(4);
    });
  }
});

for (const p of PAGES) {
  for (const theme of ["light", "dark"] as const) {
    test(`a11y ${theme}：${p.path}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(p.path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.waitForLoadState("networkidle");
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("canvas").analyze();
      const problems = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}：${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      expect(problems).toEqual([]);
    });
  }
}
