import { expect, test, type Page } from "@playwright/test";
import { gotoReady } from "./helpers";

// 錯開延遲改由 CSS sibling-index() 算（globals.css .stagger，2026-12-01 新技術第五輪 B2）：
// RevealHeading 的每個字、/flights 航線圖的弧線不再帶 inline style。不支援 sibling-index() 的瀏覽器（Safari 26.2 以前、Firefox 154 以前）
// 走 @supports not 裡的 :nth-child 清單——Chromium 測不到那條路，所以把清單抽出來無條件套一次，確認算出來的值跟 sibling-index() 一樣

const delays = (page: Page, selector: string, prop: "transitionDelay" | "animationDelay") =>
  page.locator(selector).evaluateAll((els, p) => els.map((el) => getComputedStyle(el)[p]), prop);

test("RevealHeading：每個字沒有 inline style，延遲照順序每字 +20ms", async ({ page }) => {
  await gotoReady(page, "/");
  const spans = page.locator("#portfolio [data-reveal-chars] > span");
  expect(await spans.count()).toBeGreaterThan(3);
  expect(await spans.evaluateAll((els) => els.filter((el) => el.hasAttribute("style")).length)).toBe(0);
  const d = await delays(page, "#portfolio [data-reveal-chars] > span", "transitionDelay");
  expect(d.slice(0, 4)).toEqual(["0s", "0.02s", "0.04s", "0.06s"]);
});

test("/flights 航線圖：弧線沒有 inline style，延遲每條 +60ms", async ({ page }) => {
  await page.goto("/flights"); // 子頁面沒有 data-hydrated；航線圖是 server 畫的，不用等水合
  const paths = page.locator("svg.stagger > path.route-draw");
  await expect(paths.first()).toBeAttached();
  expect(await paths.count()).toBeGreaterThan(3);
  expect(await paths.evaluateAll((els) => els.filter((el) => el.hasAttribute("style")).length)).toBe(0);
  const d = await delays(page, "svg.stagger > path.route-draw", "animationDelay");
  expect(d.slice(0, 4)).toEqual(["0s", "0.06s", "0.12s", "0.18s"]);
});

test("不支援 sibling-index() 時的 :nth-child 清單，算出來跟 sibling-index() 一樣（超過 40 個停在 39）", async ({ page }) => {
  await gotoReady(page, "/");
  const result = await page.evaluate(() => {
    // 找出 @supports not (… sibling-index()) 裡的規則
    let fallback = "";
    for (const sheet of document.styleSheets) {
      let rules: CSSRuleList;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      const walk = (list: CSSRuleList) => {
        for (const r of list) {
          if (r instanceof CSSSupportsRule && /not\s*\(.*sibling-index\(\)/.test(r.conditionText)) {
            fallback += [...r.cssRules].map((x) => x.cssText).join("\n");
          } else if ("cssRules" in r) walk((r as CSSGroupingRule).cssRules);
        }
      };
      walk(rules);
    }
    // 測試用的容器：50 個子元素，只套 fallback 清單（不套 sibling-index 那條）
    const box = document.createElement("div");
    box.className = "stagger-fallback-test";
    for (let i = 0; i < 50; i++) box.append(document.createElement("span"));
    document.body.append(box);
    const style = document.createElement("style");
    style.textContent = fallback.replaceAll(".stagger", ".stagger-fallback-test");
    document.head.append(style);
    const values = [...box.children].map((el) => getComputedStyle(el).getPropertyValue("--i").trim() || "0");
    box.remove();
    style.remove();
    return { ruleCount: fallback.split("\n").filter(Boolean).length, values };
  });
  expect(result.ruleCount).toBeGreaterThan(30);
  const expected = Array.from({ length: 50 }, (_, i) => String(Math.min(i, 39)));
  expect(result.values).toEqual(expected);
});

test("終端機彩蛋：支援 caret-shape 的瀏覽器是方塊游標", async ({ page }) => {
  await gotoReady(page, "/");
  test.skip(!(await page.evaluate(() => CSS.supports("caret-shape", "block"))), "這版 Chromium 沒有 caret-shape");
  await page.keyboard.press("`");
  const input = page.locator('input[aria-label="終端機指令輸入"]');
  await expect(input).toBeFocused();
  expect(await input.evaluate((el) => getComputedStyle(el).getPropertyValue("caret-shape"))).toBe("block");
});
