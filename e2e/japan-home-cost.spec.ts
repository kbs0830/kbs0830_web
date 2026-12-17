import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { gotoIsland } from "./helpers";

// 日本買房・持有成本試算（2026-12-10）：/tools/japan-home-cost、/en/tools/japan-home-cost。
// 金額怎麼算在 src/features/japan-home-cost/lib/calc.test.ts 驗（這裡的數字都跟那邊的「工具預設值」對得上）；
// 這裡看畫面：預設值第一屏有結論、改輸入結果即時變且寫進網址、情境切換、圖說存在、出處與查證日、英文頁沒有漢字、手機不溢出、axe（淺色、深色）。
// 特例的期限跟「今天」有關，瀏覽器時鐘固定在 2026-12-10（伺服器照真時間，但計算全在瀏覽器）。
// 工具頁沒有 data-hydrated，用 gotoIsland 等「改回預設值」按鈕（hc-reset）被 React 接管
const RESET = { zh: "改回預設值", en: "Reset to defaults" };
async function open(page: Page, path: string) {
  await page.clock.setFixedTime(new Date("2026-12-10T12:00:00+08:00"));
  await gotoIsland(page, path, '[data-testid="hc-reset"]');
}
const headline = (page: Page) => page.getByTestId("hc-headline");

test("預設（1,500 萬日圓、35㎡、2015 年中古、不自住）：第一屏就有結論、堆疊長條、明細", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/tools/japan-home-cost");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("日本買房・持有成本試算");
  await expect(headline(page)).toHaveText("交屋前除了房價，還要準備約 ¥760,000（房價的 5.07%）；之後每年約 ¥330,636（每月約 ¥27,553）。");
  await expect(page.getByTestId("stack-bar")).toHaveCount(2);
  const list = page.getByTestId("hc-once-list");
  await expect(list.getByRole("button", { name: /仲介手續費/ })).toContainText("¥561,000");
  await expect(list.getByRole("button", { name: /不動產取得稅・建物/ })).toContainText("估算");
  // 點一項：說明出現、長條其他段變淡
  await list.getByRole("button", { name: /登錄免許稅・建物/ }).click();
  await expect(list.getByRole("button", { name: /登錄免許稅・建物/ })).toHaveAttribute("aria-expanded", "true");
  await expect(list).toContainText("移轉 2%");
  await expect(page.locator('[data-seg="broker"]')).toHaveCSS("opacity", "0.25");
});

test("改輸入：800 萬以下用低價特例、自住＋55㎡ 取得稅控除到 0；網址帶著改過的欄位", async ({ page }) => {
  await open(page, "/tools/japan-home-cost");
  await page.getByLabel("成交價（日圓）").fill("8000000");
  const list = page.getByTestId("hc-once-list");
  await expect(list.getByRole("button", { name: /仲介手續費/ })).toContainText("¥330,000");
  await expect(page.getByText("800 萬日圓以下用「低廉な空家等」特例")).toBeVisible();
  await expect(page).toHaveURL(/p=8000000/);

  await page.getByLabel("專有面積（㎡）").fill("55");
  await page.getByRole("checkbox", { name: /自己住進去/ }).check();
  await expect(list.getByRole("button", { name: /不動產取得稅・建物/ })).toContainText("¥0");
  await expect(page).toHaveURL(/self=1/);
  await expect(page).toHaveURL(/a=55/);
});

test("10 年折線：三個情境都畫、切到 2 倍總額變、網址 sc=double；分享網址打開一樣", async ({ page }) => {
  await open(page, "/tools/japan-home-cost");
  const chart = page.getByTestId("ten-year-chart");
  await expect(chart.locator("path[data-scenario]")).toHaveCount(3);
  await expect(page.getByTestId("hc-ten-total")).toHaveText("10 年合計約 ¥3,517,440（溫和（+30%））");
  await page.getByRole("button", { name: "2 倍" }).click();
  await expect(page.getByRole("button", { name: "2 倍" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("hc-ten-total")).toContainText("¥4,009,860");
  await expect(page).toHaveURL(/sc=double/);
  await page.getByLabel(/看第幾年/).fill("3");
  await expect(page.getByText(/累計 ¥\d/)).toContainText("¥");
  await open(page, "/tools/japan-home-cost?sc=flat");
  await expect(page.getByTestId("hc-ten-total")).toContainText("¥3,306,360");
});

test("換算每晚成本：預設 30 晚比飯店貴、改晚數或飯店價結論與圖都變、網址帶參數（中文 390）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/tools/japan-home-cost");
  const verdict = page.getByTestId("hc-night-verdict");
  await expect(page.getByTestId("hc-night-per")).toContainText("¥11,021");
  await expect(verdict).toHaveText("一年住 30 晚，每晚等效 ¥11,021，比飯店（¥10,000）貴 ¥1,021；住超過 33 晚才比飯店划算。");
  await expect(page.getByTestId("nightly-break")).toContainText("住超過 33 晚");
  await expect(page.getByText("假設值，請改成你的")).toBeVisible();
  // 改晚數（輸入）→ 結論變省
  await page.getByLabel("一年住幾晚", { exact: true }).fill("60");
  await expect(verdict).toHaveText("一年住 60 晚，每晚等效 ¥5,511，比飯店（¥10,000）省 ¥4,489；住超過 33 晚就比飯店划算。");
  await expect(page).toHaveURL(/nt=60/);
  // 滑桿也會動
  await page.getByTestId("hc-nights-slider").fill("100");
  await expect(verdict).toContainText("一年住 100 晚");
  // 改飯店價 → 交叉點移動
  await page.getByLabel("飯店一晚價格（日圓）").fill("5000");
  await expect(page.getByTestId("nightly-break")).toContainText("住超過 66 晚");
  await expect(page).toHaveURL(/hp=5000/);
  // 飯店價清空、0 晚：不出 NaN／Infinity
  await page.getByLabel("飯店一晚價格（日圓）").fill("");
  await expect(verdict).toHaveText("填入飯店一晚價格，就能比較哪個划算。");
  await page.getByLabel("飯店一晚價格（日圓）").fill("10000");
  await page.getByLabel("一年住幾晚", { exact: true }).fill("0");
  await expect(page.getByTestId("hc-night-per")).toHaveText("—");
  await expect(verdict).toContainText("一晚都不住");
  await expect(page.locator("main")).not.toContainText(/NaN|Infinity/);
  await page.getByLabel("一年住幾晚", { exact: true }).fill("45");
  await page.getByTestId("nightly-chart").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/nightly-390.png" });
});

test("出處與查證日、即將到期的特例、免責聲明、FAQPage、canonical", async ({ page }) => {
  await page.goto("/tools/japan-home-cost");
  const src = page.getByTestId("hc-sources");
  await expect(src).toContainText("查證日 2026-12-10");
  await expect(src).toContainText("2027-03-31");
  for (const host of ["pref.fukuoka.lg.jp", "laws.e-gov.go.jp", "mlit.go.jp", "city.fukuoka.lg.jp", "law.moj.gov.tw"]) {
    await expect(src.locator(`a[href*="${host}"]`).first(), host).toBeAttached();
  }
  await expect(page.getByTestId("hc-disclaimer")).toContainText("不是投資或稅務建議");
  expect(await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.some((e) => (e.textContent ?? "").includes('"FAQPage"')))).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/japan-home-cost$/);
});

test("英文頁：同樣的數字、看得到的文字沒有漢字", async ({ page }) => {
  await open(page, "/en/tools/japan-home-cost");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(headline(page)).toHaveText("On top of the price you need about ¥760,000 at closing (5.07% of the price), then about ¥330,636 a year (¥27,553 a month).");
  await expect(page.getByRole("button", { name: RESET.en })).toBeVisible();
  // 進階欄位打開，裡面的字也要檢查
  await page.getByText("Advanced: assessed values, fees, wiring").click();
  const leftovers = await page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest("script, style, [lang='ja'], [lang='zh-Hant'], [hidden], dialog:not([open])")) continue;
      if (!el.checkVisibility() && !el.closest(".sr-only")) continue;
      if (/\p{Script=Han}/u.test(n.nodeValue ?? "")) out.push((n.nodeValue ?? "").trim().slice(0, 40));
    }
    return out;
  });
  expect(leftovers).toEqual([]);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/tools\/japan-home-cost$/);
});

test("手機 390：不溢出、勾選與按鈕夠大、axe 沒有違規（中英、淺色深色、進階打開）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const dark of [false, true]) {
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
    for (const path of ["/tools/japan-home-cost", "/en/tools/japan-home-cost?p=8000000&self=1&a=55&sc=double"]) {
      await open(page, path);
      if (dark) await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
      await page.getByText(path.startsWith("/en") ? "Advanced: assessed values, fees, wiring" : "進階：評價額、管理費、匯款").click();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
      const box = await page.getByRole("button", { name: path.startsWith("/en") ? RESET.en : RESET.zh }).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      // 底部合計條滑入動畫（300ms）還沒完成時透明度不是 1，axe 會用混色算對比而誤報
      await expect(page.locator(".hc-bar")).toHaveCSS("opacity", "1");
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), `${path} dark=${dark}`).toEqual([]);
    }
  }
});

test("手機：成交價有千分位（打字不跳游標）、底部合計條跟著變、明細那列點一下真的展開", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/tools/japan-home-cost");
  const price = page.getByLabel("成交價（日圓）");
  await expect(price).toHaveValue("15,000,000");
  // 游標在最前面插入一個 1：數字變 115,000,000，網址存純數字
  await price.focus();
  await price.evaluate((el: HTMLInputElement) => el.setSelectionRange(0, 0));
  await page.keyboard.type("1");
  await expect(price).toHaveValue("115,000,000");
  expect(await price.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(1);
  await expect(page).toHaveURL(/p=115000000/);
  // 合計條：結論還在畫面下方 → 條在、數字跟輸入走
  const bar = page.locator(".hc-bar");
  const total = page.getByTestId("hc-bar-total");
  await expect(bar).toHaveAttribute("data-hc-bar", "show");
  const before = await total.textContent();
  await price.fill("8000000");
  await expect(total).not.toHaveText(before ?? "");
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await bar.getByRole("button").click();
  await expect(bar).toHaveAttribute("data-hc-bar", "hide");
  await expect(page.getByTestId("hc-headline")).toBeInViewport();
  // 明細列：點一下展開、再點收起
  const row = page.getByTestId("hc-once-list").getByRole("button", { name: /印紙稅/ });
  await row.click();
  await expect(row).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("hc-once-list")).toContainText("自己那份契約書");
  await row.click();
  await expect(row).toHaveAttribute("aria-expanded", "false");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("第一屏有稅率查證日與來源（390 寬）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/japan-home-cost");
  const el = page.getByText("稅率查證日：2026-12-10").first();
  await expect(el).toBeVisible();
  expect(await el.evaluate((n) => n.getBoundingClientRect().bottom)).toBeLessThanOrEqual(844);
});

test("賣出時要考慮的項目：預設收合、點開有 6 項與官方連結、不含 % 數字、免責；英文頁沒有漢字、390 不溢出", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [path, zh] of [["/tools/japan-home-cost", true], ["/en/tools/japan-home-cost", false]] as const) {
    await open(page, path);
    const box = page.getByTestId("hc-selling");
    const toggle = page.getByTestId("hc-selling-toggle");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(box.locator("li")).toHaveCount(6);
    for (const a of await box.locator("a").all()) await expect(a).toHaveAttribute("href", /^https:\/\/(www\.nta\.go\.jp|www\.mlit\.go\.jp|houmukyoku\.moj\.go\.jp)\//);
    await expect(box).not.toContainText("%");
    await expect(page.getByTestId("hc-selling-disclaimer")).toContainText(zh ? "稅理士" : "tax accountant");
    await expect(box).toContainText("2026-12-17");
    if (!zh) await expect(box).not.toContainText(/\p{Script=Han}/u);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
