import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
// 這些頁面是純伺服器輸出、沒有互動，不用等 hydration（子頁面沒有 data-hydrated 標記），所以用 page.goto

// 日本櫻花開花時間總覽（2026-12-02，流量第二輪③）：/tools/sakura、/en/tools/sakura、/ja/tools/sakura。
// 數字來自氣象廳平年值（features/sakura/lib/sakura.ts，有單元測試）；這裡看畫面：13 城一列、由早到晚、手機不溢出、英文頁沒漢字、天氣頁有連結、axe。

const PAGES = [
  { path: "/tools/sakura", lang: "zh-Hant", first: "那霸（寒緋櫻）", tokyo: "東京", h1: /日本櫻花開花時間/ },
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

// 2026-12-09：中文頁補「你預計哪天去」日期檢查（SakuraDateCheck，client 元件；資料與判斷在 features/koyo/lib/）。工具頁沒有 data-hydrated，用 toPass 等 hydration
test("中文頁日期檢查：東京 4/2 ＝ 滿開後 2 天；換城市、換日期結論即時變；夏天說不在櫻花季", async ({ page }) => {
  await page.goto("/tools/sakura");
  const box = page.getByTestId("sakura-date");
  await expect(box).toBeVisible();
  await expect(box.getByTestId("sd-result")).toContainText("選一個日期");
  await expect(async () => {
    await box.getByRole("button", { name: "3 月下旬（3/25）", exact: true }).click();
    await expect(box.getByTestId("sd-result")).toContainText("你去的時候：東京的櫻花", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(box.getByTestId("sd-result")).toContainText("開花後 1 天，約 2 分開（估計）");
  await box.getByTestId("sd-date").fill("2027-04-02");
  await expect(box.getByTestId("sd-result")).toHaveText("你去的時候：東京的櫻花，滿開後 2 天，約 8 分～滿開（估計），還在最好看的時候，約 3 天後開始落花");
  await box.getByTestId("sd-city").selectOption("sapporo");
  await expect(box.getByTestId("sd-result")).toContainText("札幌的櫻花，還沒開花，離平年開花日還有 29 天");
  await box.getByTestId("sd-date").fill("2027-07-20");
  await expect(box.getByTestId("sd-result")).toContainText("不在札幌的");
  // 列表本身不受影響：還是 13 城
  await expect(page.locator("main section[aria-label] > ul > li")).toHaveCount(13);
});

test("中文頁日期檢查：手機 390 不溢出、axe 沒有違規", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/sakura");
  await page.getByTestId("sd-date").fill("2027-04-02");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});

// 2026-12-10 結論先行包：第一屏先給「今天福岡的櫻花」＋平年一句話，預測公布狀態、日期檢查、列表都在後面。時間用 page.clock 定住（頁面在瀏覽器才讀今天）
test("中文頁第一屏：今天（花季外／花季中）福岡的櫻花一句話，下面接平年一句話，都在 844px 以內", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2026-12-10T12:00:00+08:00"));
  await page.goto("/tools/sakura");
  const today = page.getByTestId("sakura-today");
  await expect(today).toContainText("今天（12/10）還不是賞櫻季");
  await expect(today).toContainText("福岡平年 3/22 開花、3/31 滿開");
  const lead = page.getByText("平年最早開的是");
  await expect(lead).toBeVisible();
  const box = await lead.boundingBox();
  expect(box!.y + box!.height).toBeLessThan(844);
  // 順序：結論在「預測還沒公布」「你預計哪天去」之前
  const y = async (loc: ReturnType<typeof page.locator>) => (await loc.first().boundingBox())!.y;
  expect(await y(today)).toBeLessThan(await y(page.locator("#sakura-forecast")));
  expect(await y(lead)).toBeLessThan(await y(page.getByTestId("sakura-date")));

  await page.clock.setFixedTime(new Date("2027-04-02T12:00:00+08:00"));
  await page.reload();
  await expect(page.getByTestId("sakura-today")).toHaveText("今天（4/2）福岡的櫻花：滿開後 2 天，約 8 分～滿開（估計），還在最好看的時候，約 3 天後開始落花");
});

test("英文、日文頁：平年一句話搬到最上面（沒有「今天」那句，不會冒出中文）", async ({ page }) => {
  for (const [path, text] of [["/en/tools/sakura", "In a normal year"], ["/ja/tools/sakura", "平年では"]] as const) {
    await page.goto(path);
    await expect(page.getByTestId("sakura-today")).toHaveCount(0);
    const lead = page.getByText(text).first();
    await expect(lead).toBeVisible();
    const forecast = page.locator("#sakura-forecast");
    expect((await lead.boundingBox())!.y).toBeLessThan((await forecast.boundingBox())!.y);
  }
});

// 2026-12-10（Meta AI 第二版實測）：還沒選日期時日期檢查不能只有「先選日期」，要先給平年判定當預設答案
test("中文頁日期檢查：還沒選日期就有平年判定（東京 3/24 開花、3/31 滿開、建議 3/28～4/4），換城市跟著換", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/sakura");
  const box = page.getByTestId("sakura-date");
  await expect(box.getByTestId("sd-result")).toBeVisible();
  await expect(box.getByTestId("sd-result")).toContainText("東京的櫻花平年 3/24 開花、3/31 滿開，建議安排 3/28～4/4");
  await expect(async () => {
    await box.getByTestId("sd-city").selectOption("sapporo");
    await expect(box.getByTestId("sd-result")).toContainText("札幌的櫻花平年 5/1 開花、5/6 滿開", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  // 頁面上「預測還沒公布、只是平年值」那句還在
  await expect(page.locator("#sakura-forecast")).toContainText("2027 櫻花預測 · JMC 第 1 回（12/17 公布）");
});

// 2026-12-17 套上 JMC 第 1 回預測：福岡 3/22（與平年值相同）、東京 3/19、京都 3/24 在第一屏，滿開欄標平年值
test("中文頁第一屏有 JMC 第 1 回預測：福岡 3/22、東京 3/19、京都 3/24，滿開標平年值、手機不橫滑", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/sakura");
  const panel = page.getByTestId("sakura-jmc");
  const items = panel.locator("ul").first().locator("li");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText("福岡");
  await expect(items.nth(0)).toContainText("3/22");
  await expect(items.nth(0)).toContainText("JMC 第 1 回預測（12/17）");
  await expect(items.nth(0)).toContainText("滿開 平年值 3/31");
  await expect(items.nth(1)).toContainText("3/19");
  await expect(items.nth(2)).toContainText("3/24");
  await expect(panel).toContainText("不是預測");
  expect((await panel.boundingBox())!.y).toBeLessThan(844);
  await expect(page.getByTestId("sakura-jmc-row")).toHaveCount(8);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
