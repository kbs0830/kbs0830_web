import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { gotoIsland } from "./helpers";

// 台灣寄日本包裹運費比較（2026-12-12）：/tools/tw-jp-parcel。
// 金額怎麼算在 src/features/tw-jp-parcel/lib/compare.test.ts 驗；這裡看畫面：第一屏有白話結論、重量／預算／天數變了結果即時變、
// 排名可切換、點開一條看含什麼與官方出處、民營快遞只寫需詢價、手機 390 不溢出、axe（淺色、深色）。
const verdict = (page: Page) => page.getByTestId("tp-verdict");
const ready = (page: Page) => gotoIsland(page, "/tools/tw-jp-parcel", '[data-testid="tp-presets"] button');
const order = (page: Page) => page.getByTestId("tp-bars").locator("> li").evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));

test("預設 1 公斤：第一屏就是白話結論，e 小包最便宜、EMS 最快", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/tw-jp-parcel");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("台灣寄日本包裹運費");
  await expect(verdict(page)).toContainText("NT$ 280");
  await expect(verdict(page)).toContainText("NT$ 530");
  await expect(verdict(page)).toBeInViewport();
  await expect(page.getByTestId("tp-bar-epacket")).toHaveAttribute("data-best", "true");
  await expect(page.getByTestId("tp-bar-ems")).toHaveAttribute("data-fast", "true");
  await expect(page.getByTestId("tp-bar-air")).toContainText("NT$ 480");
  await expect(page.getByTestId("tp-bar-sea")).toContainText("NT$ 400");
});

test("按 +、點 5 公斤：e 小包不能寄、水陸最便宜", async ({ page }) => {
  await ready(page);
  await page.getByRole("button", { name: "重量加 0.5 公斤" }).click();
  await expect(page.getByTestId("tp-kg")).toHaveText("1.5 公斤");
  await page.getByTestId("tp-presets").getByRole("button", { name: "5 公斤", exact: true }).click();
  await expect(page.getByTestId("tp-bar-epacket")).toContainText("不能寄");
  await expect(page.getByTestId("tp-bar-sea")).toHaveAttribute("data-best", "true");
  await expect(page.getByTestId("tp-bar-sea")).toContainText("NT$ 680");
  await expect(page.getByTestId("tp-bar-ems")).toContainText("NT$ 1,130");
  expect((await order(page)).at(-1)).toBe("tp-bar-epacket"); // 不能寄的永遠排最後
});

test("預算與天數：條件變了結論就變", async ({ page }) => {
  await ready(page);
  await page.getByTestId("tp-presets").getByRole("button", { name: "5 公斤", exact: true }).click();
  await page.getByTestId("tp-days").getByRole("button", { name: "3 天內" }).click();
  await expect(verdict(page)).toContainText("EMS 國際快捷");
  await page.getByTestId("tp-budget").fill("500");
  await expect(verdict(page)).toContainText("沒有任何方式");
  await page.getByTestId("tp-days").getByRole("button", { name: "不限" }).click();
  await page.getByTestId("tp-budget").fill("1000");
  await expect(verdict(page)).toContainText("國際水陸");
});

test("外箱尺寸：材積重量讓計費重量變重", async ({ page }) => {
  await ready(page);
  await page.getByTestId("tp-presets").getByRole("button", { name: "2 公斤", exact: true }).click();
  await page.getByText("有外箱尺寸？").click();
  await page.getByTestId("tp-dim-lengthCm").fill("50");
  await page.getByTestId("tp-dim-widthCm").fill("40");
  await page.getByTestId("tp-dim-heightCm").fill("40");
  // 50×40×40÷6000 = 13.3 → 計費 13.5 公斤：官網 EMS 13.5 公斤 = 2,250
  await expect(page.getByTestId("tp-bar-ems")).toContainText("NT$ 2,250");
  await expect(page.getByTestId("tp-bar-epacket")).toContainText("不能寄");
  // 結論用計費重量，不能還只寫 2 公斤
  await expect(verdict(page)).toContainText("以材積重 13.5 公斤計費（實重 2 公斤）");
});

test("第一屏有資費出處與查證日", async ({ page }) => {
  await ready(page);
  await expect(page.getByTestId("tp-source")).toContainText("中華郵政");
  await expect(page.getByTestId("tp-source")).toContainText(/20\d\d-\d\d-\d\d/);
});

test("排序可切換、點一條看含什麼與官方出處", async ({ page }) => {
  await ready(page);
  expect(await order(page)).toEqual(["tp-bar-epacket", "tp-bar-sea", "tp-bar-air", "tp-bar-ems"]);
  await page.getByRole("button", { name: /切換排序方向/ }).click();
  expect(await order(page)).toEqual(["tp-bar-ems", "tp-bar-air", "tp-bar-sea", "tp-bar-epacket"]);

  await page.getByTestId("tp-bar-ems").getByRole("button").click();
  const detail = page.getByTestId("tp-detail-ems");
  await expect(detail).toContainText("2 至 3 天");
  await expect(detail.getByRole("link").first()).toHaveAttribute("href", /post\.gov\.tw/);
  await page.getByTestId("tp-bar-sea").getByRole("button").click();
  await expect(detail).toBeHidden();
  await expect(page.getByTestId("tp-detail-sea")).toContainText("開船日");
});

test("民營快遞只寫需詢價；關稅區塊連到日本稅關官網", async ({ page }) => {
  await ready(page);
  await expect(page.getByTestId("tp-private")).toContainText("不列也不猜");
  await page.getByTestId("tp-customs").locator("summary").click();
  await expect(page.getByTestId("tp-customs")).toContainText("1 萬日圓以下");
  await expect(page.getByTestId("tp-customs").locator('a[href^="https://www.customs.go.jp/"]').first()).toBeVisible();
});

test("頁尾：問答預設收合", async ({ page }) => {
  await page.goto("/tools/tw-jp-parcel");
  await expect(page.locator("details.group\\/faq[open]")).toHaveCount(0);
  await expect(page.locator("details[data-tool-footer][open]")).toHaveCount(0);
});

test("手機 390：不溢出、按鈕夠大、axe 沒有違規（淺色、深色）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const dark of [false, true]) {
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
    await ready(page);
    if (dark) await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await page.getByTestId("tp-bar-ems").getByRole("button").click();
    await page.getByTestId("tp-customs").locator("summary").click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    for (const b of await page.getByTestId("tp-presets").getByRole("button").all()) {
      const box = await b.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(43);
    }
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), `dark=${dark}`).toEqual([]);
  }
});
