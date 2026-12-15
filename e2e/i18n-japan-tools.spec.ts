import { expect, test, type Page } from "@playwright/test";
import { zhOnlyChar } from "../src/shared/i18n/zh-only-chars";
import { gotoIsland } from "./helpers";

// 大工具的外語版（2026-12-15，待辦「大工具日英文版」）：/ja/tools/japan-stays、/en/tools/japan-compare、/ja/tools/japan-compare。
// hreflang 互指、<html lang>、英文頁沒有漢字、日文頁沒有繁中獨有字，已經由 i18n.spec.ts／i18n-ja.spec.ts 的逐頁迴圈擋住；
// 這裡看畫面接得對：預設答案、互動（換城市／日期）、地圖、日文版寫清楚是台灣旅客的資料、中文版連結。
// 工具頁沒有 data-hydrated：互動用 toPass 等 hydration（照 japan-compare.spec 的寫法）。

const summary = (page: Page) => page.getByTestId("jc-summary");

async function clickUntil(page: Page, name: string | RegExp, expectText: string | RegExp) {
  await expect(async () => {
    await page.getByRole("button", { name, exact: typeof name === "string" }).first().click();
    await expect(summary(page)).toContainText(expectText, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

test("/en/tools/japan-compare：預設答案是英文、換城市結果會變、沒有漢字", async ({ page }) => {
  await page.goto("/en/tools/japan-compare");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Lunar New Year");
  await expect(summary(page)).toContainText("2/4–2/10 (7 days) · compared on February climate normals");
  await expect(summary(page)).toContainText("Fukuoka 3.4–10.2°C");
  await expect(summary(page)).toContainText("Sapporo -6.2–0.4°C");
  await expect(summary(page)).toContainText("Sapporo is the coldest");
  await expect(page.getByTestId("jc-crowd")).toContainText("Go");
  await expect(page.getByText("not a forecast").first()).toBeVisible();
  // 換城市：把札幌拿掉、加東京
  await clickUntil(page, "Tokyo", "Tokyo");
  await expect(summary(page)).toContainText("Tokyo");
  // 穿著與特色是英文
  await expect(page.getByText(/Heavy winter gear|Coat or heavy jacket|Light jacket and long sleeves/).first()).toBeVisible();
  const han = await page.locator("main").evaluate((el) => {
    const out: string[] = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const p = n.parentElement;
      if (!p || p.closest("script, style, [lang='ja'], [lang='zh-Hant']")) continue;
      if (/\p{Script=Han}/u.test(n.nodeValue ?? "")) out.push((n.nodeValue ?? "").trim().slice(0, 40));
    }
    return out;
  });
  expect(han).toEqual([]);
});

test("/ja/tools/japan-compare：日本語の答え、都市を切り替えると結果が変わる、日本語の比較カード", async ({ page }) => {
  await page.goto("/ja/tools/japan-compare");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("日本のどの都市");
  await expect(summary(page)).toContainText("2/4〜2/10（7日間）・2月の平年値で比較");
  await expect(summary(page)).toContainText("福岡 3.4〜10.2°C");
  await expect(summary(page)).toContainText("札幌がいちばん寒いです");
  await expect(page.getByTestId("jc-crowd")).toContainText("おすすめ");
  await clickUntil(page, "東京", "東京");
  const card = page.locator("#jc-card");
  await expect(card).toContainText("日本のどの都市に行く？");
  const text = await page.getByRole("main").innerText();
  expect(zhOnlyChar(text)).toBeNull();
  // 円レート比較は日本語版へ
  await expect(page.getByRole("link", { name: "台湾の銀行 日本円レート比較" }).first()).toHaveAttribute("href", "/ja/tools/jpy");
});

test("/ja/tools/japan-compare：クエリで日付と都市を共有できる", async ({ page }) => {
  await page.goto("/ja/tools/japan-compare?d=2027-02-27&n=3&c=naha,kyoto");
  await expect(summary(page)).toContainText("2/27〜3/1（3日間）");
  await expect(summary(page)).toContainText("沖縄");
  await expect(summary(page)).toContainText("京都");
});

test("/ja/tools/japan-stays：台湾からの旅行者の数字だとわかる、地図・ランキング・日本語の県名", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoIsland(page, "/ja/tools/japan-stays", '.jm-geo path[data-code="40"]');
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("台湾からの旅行者");
  const top = page.getByRole("list", { name: /台湾からの旅行者の延べ宿泊者数が多かった5都道府県/ });
  await expect(top.locator("li")).toHaveCount(5);
  await expect(top).toContainText("東京都");
  // 初期選択は福岡県（日本語の県名、中国語の「福岡縣」ではない）
  await expect(page.locator("#stays-detail-title")).toContainText("福岡県");
  // 別の県をクリックすると詳細が変わる
  await page.locator('.jm-geo path[data-code="01"]').click();
  await expect(page.locator("#stays-detail-title")).toContainText("北海道");
  await expect(page.getByText("前年同月").first()).toBeVisible();
  const main = await page.getByRole("main").innerText();
  expect(zhOnlyChar(main)).toBeNull();
  expect(main).toContain("台湾からの旅行者");
  expect(main).toContain("人泊");
});

test("/ja/tools/japan-stays：スマホ幅（390px）でタイル地図が出て、横にはみ出さない", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoIsland(page, "/ja/tools/japan-stays", '.jm-tiles button[data-code="13"]');
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(0);
});
