import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// 後台的訪客參觀（/demo/admin，TODO G4）要跟真的後台一起更新（2026-11-29）：報表用同一份畫面（ReportsBody）配範例資料，
// 維運有部署秒數／回應時間／伺服器錯誤，待辦有「Claude 有問題」的樣子。這裡確認這些都在、而且沒有無障礙問題（不在 sitemap，所以 a11y-sitemap 掃不到）。
test("訪客參觀：報表有各區塊、維運有新圖表、待辦有 Claude 問的樣子", async ({ page }) => {
  await page.goto("/demo/admin/reports");
  await expect(page.getByText("範例資料（一週）")).toBeVisible();
  for (const h of ["真人訪客", "流量", "維運", "Google 搜尋", "Google 收錄狀態", "文章回饋", "網站更新"]) {
    await expect(page.getByRole("heading", { name: new RegExp(h) }).first()).toBeVisible();
  }
  await page.goto("/demo/admin/ops");
  for (const h of ["部署花的時間", "頁面回應時間", "最近的伺服器錯誤"]) await expect(page.getByRole("heading", { name: new RegExp(h) }).first()).toBeVisible();
  await page.goto("/demo/admin/todo");
  await expect(page.getByText("Claude 有問題").first()).toBeVisible();
});

test("訪客參觀：報表、維運、待辦沒有嚴重無障礙問題（淺色＋深色）", async ({ page }) => {
  // 看板 22:00～06:00（台灣）只留一個很暗的時鐘（防烙印），深夜跑測試會找不到數字格、axe 也會抓到那個刻意調暗的時鐘：時鐘固定在白天（2026-11-30）
  await page.clock.setFixedTime(new Date("2026-11-30T14:00:00+08:00"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  const problems: string[] = [];
  for (const path of ["/demo/admin/reports", "/demo/admin/ops", "/demo/admin/todo", "/demo/admin/wall", "/demo/admin/wall/warn"]) {
    await page.goto(path);
    for (const theme of ["light", "dark"] as const) {
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      problems.push(
        ...result.violations
          .filter((v) => v.impact === "serious" || v.impact === "critical")
          .map((v) => `${path}（${theme}）${v.id} × ${v.nodes.length}：${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`),
      );
    }
  }
  expect(problems).toEqual([]);
});

// 維運看板範例（TODO T1）：平常「一切正常」、出事「2 件需要注意」；兩種都要有時鐘、日期、數字格、告警區
test("訪客參觀：維運看板範例有總狀態、數字格、告警區", async ({ page }) => {
  // 看板 22:00～06:00（台灣）只留一個很暗的時鐘（防烙印），深夜跑測試會找不到數字格、axe 也會抓到那個刻意調暗的時鐘：時鐘固定在白天（2026-11-30）
  await page.clock.setFixedTime(new Date("2026-11-30T14:00:00+08:00"));
  await page.goto("/demo/admin/wall");
  await expect(page.getByText("一切正常")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("上次部署")).toBeVisible();
  await expect(page.getByText("最近的告警 · ALERTS")).toBeVisible();
  await page.goto("/demo/admin/wall/warn");
  await expect(page.getByText("2 件需要注意")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("失敗")).toBeVisible();
});
