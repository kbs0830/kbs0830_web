import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { fixTaiwanTime } from "./helpers";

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

// 2026-12-11 三家 AI 討論 C6～C10：總覽頂端「要你處理」、報表段落目錄＋收合、流量頁的熱門頁面改連到報表、手機分頁列「更多」
test("訪客參觀：總覽有「要你處理」、報表有段落目錄與收合、流量連到報表", async ({ page }) => {
  await page.goto("/demo/admin");
  await expect(page.getByRole("heading", { name: /要你處理/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Claude 有問題的待辦/ })).toHaveAttribute("href", "/demo/admin/todo");
  await page.goto("/demo/admin/reports");
  const toc = page.getByRole("navigation", { name: "報表段落" });
  await toc.getByRole("link", { name: "搜尋" }).click();
  await expect(page).toHaveURL(/#rep-gsc$/);
  // 次要明細預設收起來，點開才看得到
  // 「更多明細」那一個（清單自己的「其餘 N 筆」也是 <details>，要排除）
  const more = page.locator("#rep-visitors details").filter({ has: page.locator("summary", { hasText: "更多明細" }) }).first();
  await expect(more.getByText("國家（瀏覽）")).toBeHidden();
  await more.locator("summary").click();
  await expect(more.getByText("國家（瀏覽）")).toBeVisible();
  await page.goto("/demo/admin/traffic");
  await expect(page.getByRole("link", { name: "看報表 →" })).toHaveAttribute("href", "/demo/admin/reports#rep-visitors");
});

test("訪客參觀：手機分頁列固定 4 個＋更多，目前分頁一定看得到", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo/admin/pi");
  const nav = page.getByRole("navigation", { name: "站長後台" });
  // 樹莓派在「更多」裡：按鈕直接寫「樹莓派」（寄信 12/14 併進報表）
  const btn = nav.getByRole("button", { name: /樹莓派/ });
  await expect(btn).toBeInViewport({ ratio: 1 });
  await btn.click();
  const link = nav.getByRole("link", { name: /報表/ });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/demo\/admin\/reports$/);
  await expect(nav.getByRole("button", { name: /報表/ })).toBeInViewport({ ratio: 1 });
});

// 2026-12-14 後台整理（使用者：「派工人整理後台!」）：總覽「要你處理」底下是常用頁，最底下照分組列其他頁；
// 手機分頁列在 360px（A21s）切到「更多」裡的頁時不能撐出螢幕（原本 4 顆＋「雷達 CSV ▾」超出 30px）
test("訪客參觀：總覽有常用頁入口與分組的其他頁面，360px 分頁列不超出螢幕", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/demo/admin");
  const quick = page.getByRole("navigation", { name: "常用頁面" });
  // 訪客參觀沒有工人（private）：待辦、流量、維運
  await expect(quick.getByRole("link")).toHaveCount(3);
  await expect(quick.getByRole("link").first()).toHaveAttribute("href", "/demo/admin/todo");
  await expect(quick.getByRole("link", { name: /流量/ })).toHaveAttribute("href", "/demo/admin/traffic");
  const dir = page.getByRole("heading", { name: /其他頁面/ });
  await expect(dir).toBeAttached();
  for (const g of ["機器", "數據"]) await expect(page.getByRole("heading", { name: g, exact: true })).toBeAttached();
  for (const path of ["/demo/admin", "/demo/admin/pi", "/demo/admin/reports"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
    await expect(page.getByRole("navigation", { name: "站長後台" }).getByRole("button")).toBeInViewport({ ratio: 1 });
  }
});

// 2026-12-14 使用者「照建議」：寄信頁併進報表最後一段，舊網址轉過去；分頁列沒有寄信
test("訪客參觀：寄信併進報表的「寄信」段，舊網址 /demo/admin/mail 轉過去", async ({ page }) => {
  await page.goto("/demo/admin/mail");
  await expect(page).toHaveURL(/\/demo\/admin\/reports#rep-mail$/);
  const mail = page.locator("#rep-mail");
  await expect(mail.getByRole("heading", { name: /寄信/ })).toBeVisible();
  await expect(mail.getByText("下一封週報")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "報表段落" }).getByRole("link", { name: "寄信" })).toHaveAttribute("href", "#rep-mail");
  await expect(page.getByRole("navigation", { name: "站長後台" }).getByRole("link", { name: "寄信" })).toHaveCount(0);
});

test("訪客參觀：報表、維運、待辦沒有嚴重無障礙問題（淺色＋深色）", async ({ page }) => {
  await fixTaiwanTime(page, "14:00"); // 看板要白天才有數字格（22:00～06:00 只留暗時鐘，見 helpers.ts）
  await page.emulateMedia({ reducedMotion: "reduce" });
  const problems: string[] = [];
  for (const path of ["/demo/admin", "/demo/admin/reports", "/demo/admin/traffic", "/demo/admin/ops", "/demo/admin/todo", "/demo/admin/wall", "/demo/admin/wall/warn"]) {
    await page.goto(path);
    for (const theme of ["light", "dark"] as const) {
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      // 切主題後顏色要幾百毫秒才換完（transition、React 重畫），axe 剛好量到換到一半就會誤報深色 color-contrast（2026-12-02 trace 關掉、機器快了之後
      // /demo/admin/todo 深色穩定出現 × 13，trace 開著時被拖慢所以掃不到）。所以掃到嚴重問題時等 300 毫秒重掃，最多 10 次：真的對比不足會一直在、照樣擋下來
      let found: string[] = [];
      for (let attempt = 0; attempt < 10; attempt++) {
        const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        found = result.violations
          .filter((v) => v.impact === "serious" || v.impact === "critical")
          .map((v) => `${path}（${theme}）${v.id} × ${v.nodes.length}：${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
        if (found.length === 0) break;
        await page.waitForTimeout(300);
      }
      problems.push(...found);
    }
  }
  expect(problems).toEqual([]);
});

// 維運看板範例（TODO T1）：平常「一切正常」、出事「2 件需要注意」；兩種都要有時鐘、日期、數字格、告警區
test("訪客參觀：維運看板範例有總狀態、數字格、告警區", async ({ page }) => {
  await fixTaiwanTime(page, "14:00"); // 看板要白天才有數字格（22:00～06:00 只留暗時鐘，見 helpers.ts）
  await page.goto("/demo/admin/wall");
  await expect(page.getByText("一切正常")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("上次部署")).toBeVisible();
  await expect(page.getByText("最近的告警 · ALERTS")).toBeVisible();
  await page.goto("/demo/admin/wall/warn");
  await expect(page.getByText("2 件需要注意")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("失敗")).toBeVisible();
});
