import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { fixTaiwanTime } from "./helpers";

// 看板頁沒有首頁的 KeyboardShortcuts（不會設 data-hydrated），不能用 gotoReady：改等時鐘從「--:--」變成數字（掛載完才畫）。

// 家裡的維運看板（TODO T1，2026-11-30）：本機請求等於站長，打開要看到時鐘、數字格、告警區、全螢幕鈕；不進搜尋（noindex）。
test("/admin/wall 有時鐘、維運數字格、告警區、全螢幕鈕，而且 noindex", async ({ page }) => {
  await fixTaiwanTime(page, "14:00"); // 白天（22:00～06:00 只留時鐘，見 helpers.ts）
  await page.goto("/admin/wall");
  await expect(page.getByText("14:00", { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("今天訪客")).toBeVisible();
  await expect(page.getByText("最近的告警 · ALERTS")).toBeVisible();
  await expect(page.getByRole("button", { name: "全螢幕" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

// 深夜（台灣 22:00～06:00）防烙印：整面只剩一個時鐘，數字格、總狀態、日期、告警區都不畫（出事的範例頁也一樣）
// 時鐘暗歸暗，對比要過大字 AA 的 3:1（2026-12-01：原本 1.74:1，白天跑的 a11y 測試掃不到這個畫面）
test("看板深夜只留時鐘：沒有數字格、總狀態、告警區，時鐘對比夠", async ({ page }) => {
  await fixTaiwanTime(page, "23:00");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const problems: string[] = [];
  for (const path of ["/admin/wall", "/demo/admin/wall/warn"]) {
    await page.goto(path);
    await expect(page.getByText("23:00", { exact: true }), path).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("dl"), path).toHaveCount(0);
    await expect(page.getByText(/今天訪客|上次部署|自家雷達/), path).toHaveCount(0);
    await expect(page.getByText(/一切正常|件需要注意|資料沒有更新/), path).toHaveCount(0);
    await expect(page.getByText("最近的告警 · ALERTS"), path).toHaveCount(0);
    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    problems.push(
      ...result.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${path} ${v.id} × ${v.nodes.length}：${v.nodes[0]?.failureSummary?.split("\n").at(-1)?.trim() ?? ""}`),
    );
  }
  expect(problems).toEqual([]);
});
