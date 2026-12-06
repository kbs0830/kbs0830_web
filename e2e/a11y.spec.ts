import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// 無障礙自動檢查（axe-core，2026-11-09）：WCAG 2.x A／AA 規則，只擋 serious／critical
// （對比度不足、圖片沒 alt、表單沒 label、按鈕沒名字…）。minor／moderate 印出來看就好，不擋。
// 2026-07 的 Lighthouse 對比度問題（部落格有一篇）就是這類，之前靠手動跑才發現。
//
// 開「減少動態效果」：捲動淡入、進場動畫一開始是 opacity 0，axe 會把還沒淡入的字當成對比不足。
// /en（2026-12-01 雙語版）：首頁的作品篩選按鈕有 transition-colors，a11y-sitemap 那種「載入後才切深色」的掃法會量到淺色的灰（中文首頁一樣），所以放這裡用載入前就設好主題的方式掃
// E2E_A11Y_SMOKE=1（node scripts/test-server.js e2e --changed 只是被「固定 smoke」帶進來時設，見 scripts/lib/e2e-map.json）：只掃首頁跟一篇文章，其餘 17 頁、手機版留給整套
const SMOKE = !!process.env.E2E_A11Y_SMOKE;
const ALL_PAGES = ["/", "/en", "/projects", "/about", "/blog", "/blog/task-scheduler-72-hours", "/projects/foodlens-advisor", "/projects/yen-rate-analyzer", "/projects/aqi-classification", "/resume", "/ask/private", "/stats", "/flights", "/hotels", "/radar", "/airports", "/changelog", "/status", "/colophon", "/developers", "/travel"];
const PAGES = SMOKE ? ALL_PAGES.filter((p) => p === "/" || p === "/blog/task-scheduler-72-hours") : ALL_PAGES;

for (const path of PAGES) {
  for (const theme of ["light", "dark"] as const) {
    test(`a11y ${theme}：${path}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.waitForLoadState("networkidle");

      const scan = async (label: string) => {
        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          // 3D 背景是裝飾用的 canvas，GitHub 熱力圖是第三方 SVG（顏色不是我們決定的）
          .exclude("canvas")
          .exclude('img[src*="ghchart.rshah.org"]')
          .analyze();
        return result.violations
          .filter((v) => v.impact === "serious" || v.impact === "critical")
          .map((v) => `${label} ${v.id}（${v.impact}）× ${v.nodes.length}：${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      };

      const problems = await scan(path);
      // 首頁 About 的分頁：沒選到的面板是 hidden，axe 不會檢查，要一個一個切過去
      // 整套一起跑時偶爾在 hydration 前就點、或面板還在切換就掃（11/09 CI 跑出一次不穩），所以等 hydration、等切好再掃
      if (path === "/") {
        await expect(page.locator("html")).toHaveAttribute("data-hydrated", "");
        const tabs = page.getByRole("tab");
        for (let i = 1; i < (await tabs.count()); i++) {
          await tabs.nth(i).click();
          await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
          // 等切換的轉場播完再掃（以前固定等 300 毫秒）；無限循環的動畫（直播紅點、流星這類）finished 永遠不會 resolve，要排除
          await page.evaluate(() =>
            Promise.race([new Promise((r) => setTimeout(r, 1500)), Promise.all(
              document
                .getAnimations()
                // 只等跟著時間走的有限動畫：捲動驅動（ScrollTimeline）跟暫停中的動畫 finished 也不會 resolve
                .filter((a) => a.timeline === document.timeline && a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity)
                .map((a) => a.finished.catch(() => {})),
            )]).then(
              () => undefined,
              () => undefined,
            ),
          );
          problems.push(...(await scan(`/ 分頁 ${i + 1}`)));
        }
      }
      expect(problems).toEqual([]);
    });
  }
}

// 手機尺寸（2026-11-24）：手機才出現的東西（封面底部兩顆按鈕、精簡作品卡片、選單裡的全站目錄）桌機掃描看不到
test.describe("a11y 手機", () => {
  test.skip(SMOKE, "smoke 模式不掃手機版");
  test.use({ viewport: { width: 390, height: 844 } });
  for (const theme of ["light", "dark"] as const) {
    test(`a11y 手機 ${theme}：/`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto("/");
      await expect(page.locator("html")).toHaveAttribute("data-hydrated", "");
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: "選單" }).click();
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .exclude("canvas")
        .exclude('img[src*="ghchart.rshah.org"]')
        .analyze();
      const problems = result.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${v.id}（${v.impact}）× ${v.nodes.length}：${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      expect(problems).toEqual([]);
    });
    // 文章（2026-11-30）：手機寬度下長的程式碼區塊會左右捲，要能用鍵盤對焦（scrollable-region-focusable），桌機放得下所以桌機掃不到
    test(`a11y 手機 ${theme}：文章程式碼區塊`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto("/blog/task-scheduler-72-hours");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.waitForLoadState("networkidle");
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("canvas").analyze();
      const problems = result.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${v.id}（${v.impact}）× ${v.nodes.length}：${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      expect(problems).toEqual([]);
    });
  }
});
