import { test, expect, type Page } from "@playwright/test";
import { gotoReady } from "./helpers";

// 全站快速跳轉（QuickJump，2026-11-23）＋子頁面的頁尾頁面索引（SiteFooter）
const dialog = (page: Page) => page.locator("dialog.quick-jump");
const input = (page: Page) => page.getByRole("textbox", { name: "搜尋頁面、作品、文章" });

test("首頁按 Ctrl+K 打開，搜尋文章、Enter 跳過去，跳完自動關閉", async ({ page }) => {
  await gotoReady(page, "/");
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused();

  // 2026-12-02：排程工作 XML 工具的說明也有「72 小時」，改搜文章標題裡獨有的「準時掛掉」
  await page.keyboard.type("準時掛掉");
  const hit = dialog(page).getByRole("link", { name: /準時掛掉/ });
  await expect(hit).toBeVisible(); // 作品、文章清單是打開時才下載的
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/blog\/task-scheduler-72-hours$/);
  await expect(dialog(page)).not.toBeVisible();
});

// 2026-12-10：文章改問伺服器（/api/search/text，SQLite FTS5 全文），頁面、作品、工具名稱還是瀏覽器即時比對
test("文章區用伺服器全文搜尋（內文才有的字也找得到）；頁面結果不用等", async ({ page }) => {
  await gotoReady(page, "/");
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused();
  // schtasks 只出現在文章內文與 CSP 工具問答裡，以前的標題比對搜不到
  await page.keyboard.type("schtasks");
  await expect(dialog(page).getByRole("region", { name: /文章/ }).getByRole("link", { name: /準時掛掉/ })).toBeVisible();
});

test("文章搜尋失敗不擋頁面結果", async ({ page }) => {
  await page.route("**/api/search/text**", (route) => route.abort());
  await page.route("**/posts-lite.json", (route) => route.abort());
  await gotoReady(page, "/");
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused(); // 對話框畫完下一格才 showModal()（Modal paintFirst）；Playwright 打中文走 insertText、沒有 keydown，要等焦點
  await page.keyboard.type("福岡");
  await expect(dialog(page).getByRole("link", { name: /福岡穿搭/ })).toBeVisible();
  await expect(dialog(page).getByRole("region", { name: /文章/ })).toHaveCount(0);
});

// 2026-12-10 提速：文章的標題清單（/posts-lite.json）打開時下載，打字當下就比對；全文還沒回來（或失敗）時文章區已經有標題命中
test("文章區先列即時層的標題命中，不用等全文", async ({ page }) => {
  await page.route("**/api/search/text**", () => {}); // 永遠不回應
  await gotoReady(page, "/");
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused(); // 對話框畫完下一格才 showModal()（Modal paintFirst）；Playwright 打中文走 insertText、沒有 keydown，要等焦點
  await page.keyboard.type("準時掛掉");
  await expect(dialog(page).getByRole("region", { name: /文章/ }).getByRole("link", { name: /準時掛掉/ })).toBeVisible();
});

test("子頁面右上角「搜尋」也能打開；↑↓ 換選項；跳到首頁區塊", async ({ page }) => {
  await page.goto("/now");
  // 子頁面沒有 data-hydrated 標記：按到 hydration 完成、彈窗真的打開為止
  await expect(async () => {
    await page.getByRole("button", { name: /搜尋/ }).click();
    await expect(dialog(page)).toBeVisible({ timeout: 1000 });
  }).toPass();

  await input(page).fill("連絡先");
  await expect(dialog(page).getByRole("link")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/#contact$/);
  await expect(page.locator("#contact")).toBeInViewport();
});

test("Esc 關閉；終端機開著時 Ctrl+K 不會疊上去", async ({ page }) => {
  await gotoReady(page, "/");
  await page.keyboard.press("Control+k");
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).not.toBeVisible();

  await page.keyboard.press("`");
  await expect(page.locator('input[aria-label="終端機指令輸入"]')).toBeFocused();
  await page.keyboard.press("Control+k");
  await expect(dialog(page)).not.toBeVisible();
});

// 2026-11-29：頁尾的頁面索引拿掉了（全站目錄只在右上角選單），原本沒有站內入口的頁改從選單進
test("子頁面頁尾不再列頁面；右上角選單連得到原本沒有站內入口的頁", async ({ page }) => {
  await page.goto("/flights");
  await expect(page.getByRole("navigation", { name: "網站頁面" })).toHaveCount(0);
  const menu = page.getByRole("button", { name: "選單" });
  await expect(async () => {
    if ((await menu.getAttribute("aria-expanded")) !== "true") await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true", { timeout: 500 });
  }).toPass();
  for (const name of ["近況", "開発環境", "旅行地球", "本站構造", "更新紀錄"]) {
    await expect(page.getByRole("link", { name: new RegExp(`^${name}`) }).first()).toBeVisible();
  }
  await page.getByRole("link", { name: /^開発環境/ }).first().click();
  await expect(page).toHaveURL(/\/uses$/);
});

// 2026-12-01（新技術第五輪 B1）：搜尋鈕是 <button command="show-modal" commandfor="quick-jump">，瀏覽器自己打開對話框，不用等 JS。
// A21s 這種慢手機上一進頁面就按也打得開；水合後 <Modal> 要把 React 的狀態跟上（不然第一次 effect 會把它關掉）
test.describe("JS 還沒載完就按搜尋", () => {
  const isNextJs = (url: URL) => url.pathname.startsWith("/_next/static/") && url.pathname.endsWith(".js");

  test("JS 完全不跑：搜尋鈕照樣打開對話框，Esc 關閉", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/now");
    await page.getByRole("button", { name: /搜尋/ }).click();
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).not.toBeVisible();
    await context.close();
  });

  test("JS 慢：水合前按就打開，水合後輸入框出現、拿到焦點，可以搜尋；關掉再按也正常", async ({ page }) => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    await page.route(isNextJs, async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto("/now", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /搜尋/ }).click();
    await expect(dialog(page)).toBeVisible();
    await expect(input(page)).toHaveCount(0); // 還沒水合：只有框，輸入框是 React 畫的

    release();
    await expect(input(page)).toBeFocused(); // 水合後沒有被關掉，狀態跟上了
    await input(page).fill("連絡先");
    await expect(dialog(page).getByRole("link")).toHaveCount(1);

    await page.keyboard.press("Escape");
    await expect(dialog(page)).not.toBeVisible();
    await page.getByRole("button", { name: /搜尋/ }).click(); // 水合後：command 事件 → onOpen
    await expect(input(page)).toBeFocused();
    await expect(input(page)).toHaveValue(""); // 重新打開會清空
  });

  test("不支援 command 的瀏覽器（模擬）：退回 onClick 送事件打開", async ({ page }) => {
    await page.addInitScript(() => {
      // 模擬 Safari 26.2 以前：沒有 command 屬性、按鈕上的 command 也不起作用
      delete (HTMLButtonElement.prototype as { command?: string }).command;
      const strip = () => document.querySelectorAll("button[command]").forEach((b) => b.removeAttribute("command"));
      new MutationObserver(strip).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["command"] });
    });
    await page.goto("/now");
    await expect(async () => {
      await page.getByRole("button", { name: /搜尋/ }).click();
      await expect(dialog(page)).toBeVisible({ timeout: 1000 });
    }).toPass();
    expect(await page.locator("button[command]").count()).toBe(0);
    await expect(input(page)).toBeFocused();
  });
});

// 2026-12-10 健檢 P1-15：標題命中排在說明／標籤的弱命中前面；月份頁排在弱命中最後
test("Ctrl+K 搜「櫻花」：第一位是櫻花工具，前段沒有月份頁", async ({ page }) => {
  await gotoReady(page, "/");
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused(); // 對話框畫完下一格才 showModal()（Modal paintFirst）；Playwright 打中文走 insertText、沒有 keydown，要等焦點
  await page.keyboard.type("櫻花");
  const pages = dialog(page).getByRole("region", { name: /頁面/ });
  await expect(pages.getByRole("link").first()).toHaveAttribute("href", "/tools/sakura");
  const hrefs = await pages.getByRole("link").evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""));
  // 月份頁排在所有非月份結果後面（2026-12-11：/tools 整理後非月份的命中只剩 2 個，不寫死名次）
  const firstMonth = hrefs.findIndex((h) => h.includes("/japan-month/"));
  expect(firstMonth).toBeGreaterThan(0);
  expect(hrefs.slice(firstMonth).every((h) => h.includes("/japan-month/"))).toBe(true);
});

test("Ctrl+K：「JR Pass」「換匯」仍找得到正確工具", async ({ page }) => {
  await gotoReady(page, "/");
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused(); // 對話框畫完下一格才 showModal()（Modal paintFirst）；Playwright 打中文走 insertText、沒有 keydown，要等焦點
  await page.keyboard.type("JR Pass");
  await expect(dialog(page).getByRole("link").first()).toHaveAttribute("href", "/tools/jr-pass");
  await input(page).fill("換匯");
  await expect(dialog(page).locator('a[href="/tools/jpy"]')).toBeVisible();
});

// 2026-12-13（S-13／S-14／S-17）：同義詞、Enter 提示跟實際第一筆一致、空結果的下一步
test("「日本指南」第一筆是日本旅行分組；右下角 Enter 提示寫的就是它，按 Enter 真的去那裡", async ({ page }) => {
  await gotoReady(page, "/");
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused();
  await page.keyboard.type("日本指南");
  const firstLink = dialog(page).locator("a[data-index='0']");
  await expect(firstLink).toHaveAttribute("href", /\/tools#g-jp-trip$/);
  const title = (await firstLink.locator("span").first().textContent())!.trim();
  await expect(dialog(page).getByTestId("quick-jump-enter")).toContainText(title);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tools#g-jp-trip$/);
});

test("同義詞：「文章」第一筆是記事（/blog）、提示一致", async ({ page }) => {
  await gotoReady(page, "/");
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused();
  await page.keyboard.type("文章");
  const firstLink = dialog(page).locator("a[data-index='0']");
  await expect(firstLink).toHaveAttribute("href", "/blog");
  await expect(dialog(page).getByTestId("quick-jump-enter")).toContainText("記事");
});

test("查無結果：一句「找不到」＋熱門小工具，不留死路", async ({ page }) => {
  await gotoReady(page, "/");
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused();
  await page.keyboard.type("zzzqqxx");
  const empty = dialog(page).getByTestId("quick-jump-empty");
  await expect(empty).toContainText("找不到「zzzqqxx」", { timeout: 15_000 });
  await expect(empty.getByRole("link")).toHaveCount(3);
});

test("查無結果有同義詞建議時，點建議就換成那個字", async ({ page }) => {
  await page.route(/\/api\/search(\/text)?\?/, (route) => route.fulfill({ json: { q: "", results: [], tookMs: 0 } })); // 全文與語意搜尋都回空（語意搜尋沒回來時空結果畫面會先等它）
  await gotoReady(page, "/");
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused();
  await page.keyboard.type("垃圾zzq");
  const empty = dialog(page).getByTestId("quick-jump-empty");
  await expect(empty).toBeVisible({ timeout: 15_000 });
  const btn = empty.getByRole("button", { name: "ごみzzq", exact: true });
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(input(page)).toHaveValue("ごみzzq");
});
