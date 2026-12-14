import { expect, test, type Page } from "@playwright/test";
import { gotoIsland } from "./helpers";
import { KLOOK, klookUrl } from "../src/shared/site/klook";

// Klook 聯盟連結（2026-12-13）：JR Pass、福岡交通票券、日本入境（中英）、我的旅程。規格 content/drafts/_research/klook-affiliate-spec-2026-12-13.md。
// 連結填在 src/shared/site/klook.ts（2026-12-13 已填入 19 條）：這份測試照設定檔現況判斷——
//   空（例：sapporo-furano）→ 不出現聯盟連結區塊（不留空白、不放假連結）；
//   有填 → 條件成立（結論划算）才出現、rel 是 sponsored nofollow noopener、新分頁、旁邊有「聯盟連結」；條件不成立一律不出現。
// 條件的邏輯在各功能的 lib/klook.test.ts（單元測試，用測試連結三種情況全測）；這裡確認畫面真的照做、手機 390 不擠壓主結果。

const aff = (page: Page) => page.getByTestId("affiliate");

async function expectAffiliate(page: Page, url: string | null, label: string | RegExp) {
  if (!url) {
    await expect(aff(page)).toHaveCount(0);
    return;
  }
  const box = aff(page).first();
  await expect(box).toBeVisible();
  const a = box.getByRole("link");
  await expect(a).toHaveAttribute("href", url);
  await expect(a).toHaveAttribute("target", "_blank");
  await expect(a).toHaveAttribute("rel", "sponsored nofollow noopener");
  await expect(a).toContainText(label);
  await expect(box).toContainText(/聯盟連結|Affiliate link/);
  await expect(box).toContainText(/可以在 Klook 買|Buy on Klook/);
  expect((await a.boundingBox())!.height).toBeGreaterThanOrEqual(44);
}

test("JR Pass：單買最便宜時一律沒有；地區券／全國券划算且設定檔有填才出現", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoIsland(page, "/tools/jr-pass", '[data-testid="jp-presets"] button');
  await expect(page.getByTestId("jp-verdict")).toContainText("不建議買全國 JR Pass");
  await expect(aff(page)).toHaveCount(0); // 不划算：就算設定檔有填也不出現
  await page.getByRole("button", { name: /博多出發：長崎、熊本、由布院/ }).click();
  await expect(page.getByTestId("jp-verdict")).toContainText("北九州券（5 日）最划算");
  await expectAffiliate(page, klookUrl(KLOOK.jrPass["kyushu-north"]), /北九州券（5 日）/);
  // 主結果不被擠壓：結論還在第一屏、整頁不橫向溢出
  await expect(page.getByTestId("jp-verdict")).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("福岡交通票券：單買／觸碰封頂時沒有；建議買地下鐵 1 日乘車券且設定檔有填才出現", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoIsland(page, "/tools/fukuoka-transit-pass", '[data-testid="ft-presets"] button');
  await expect(page.getByTestId("ft-verdict")).toContainText("觸碰支付最划算");
  await expect(aff(page)).toHaveCount(0);
  await page.getByTestId("ft-touch").uncheck();
  await expect(page.getByTestId("ft-verdict")).toContainText("「地下鐵 1 日乘車券」");
  await expectAffiliate(page, klookUrl(KLOOK.fukuoka.subwayDay), "地下鐵 1 日乘車券");
  // 連結在結論下面（結論不被推走）；整頁不橫向溢出
  if (klookUrl(KLOOK.fukuoka.subwayDay)) {
    const [v, a] = await Promise.all([page.getByTestId("ft-verdict").boundingBox(), aff(page).first().boundingBox()]);
    expect(a!.y).toBeGreaterThan(v!.y + v!.height);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("日本入境（中文、英文）：清單最後一行 eSIM；設定檔空就沒有；英文頁沒有漢字", async ({ page }) => {
  await page.goto("/tools/japan-entry");
  await expectAffiliate(page, klookUrl(KLOOK.esim), "日本 eSIM");
  await page.goto("/en/tools/japan-entry");
  await expectAffiliate(page, klookUrl(KLOOK.esim), "Japan eSIM");
  if (klookUrl(KLOOK.esim)) await expect(aff(page)).not.toContainText(/[㐀-鿿]/);
});

test("我的旅程：範例行程沒有；自己的行程有 eSIM，景點只放行程城市", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/my-trip");
  await expect(page.getByTestId("trip-summary").first()).toContainText("範例：");
  await expect(aff(page)).toHaveCount(0);

  await page.goto("/tools/my-trip?from=2027-05-01&to=2027-05-05&c=tokyo");
  await expect(page.getByTestId("trip-prep").first()).toBeVisible();
  const esim = klookUrl(KLOOK.esim);
  const tokyo = klookUrl(KLOOK.attractions.tokyo);
  if (esim) await expect(aff(page).first().getByRole("link").first()).toHaveAttribute("href", esim);
  if (tokyo) await expect(page.getByRole("link", { name: /東京景點門票・體驗/ })).toHaveAttribute("rel", "sponsored nofollow noopener");
  // 行程裡沒有的城市不出現它的景點連結
  await expect(page.getByRole("link", { name: /福岡景點門票/ })).toHaveCount(0);
  await expect(page.getByTestId("trip-klook")).toHaveCount(esim || tokyo ? 1 : 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("隱私權聲明（中英）有「聯盟連結」一節，寫明可能獲得分潤、不影響價格", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.locator("#affiliate")).toContainText("聯盟連結");
  await expect(page.locator("#affiliate")).toContainText("不影響你的價格");
  await page.goto("/en/privacy");
  await expect(page.locator("#affiliate")).toContainText("Affiliate links");
  await expect(page.locator("#affiliate")).toContainText("at no change to your price");
});
