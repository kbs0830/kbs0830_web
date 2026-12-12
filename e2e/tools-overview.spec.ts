import { test, expect } from "@playwright/test";

// /tools 總覽改版（2026-12-01）：分組標題、常用、鍵盤搜尋、手機一個畫面看得到的工具數與點擊範圍。
// 2026-12-03 全站 UI/UX 健檢包 B：一套分類 6 組（選單、/tools、工具頁尾同一份）、三個總覽入口拆掉（成員直接列、點一下就到）、
// 最常用 3 個、新增英文總覽 /en/tools（之前 307 到 /en#home-tools）。
// 子頁面沒有 data-hydrated（只有首頁有），互動前用 toPass 等 hydration。

// 2026-12-08（U11）：季節頁另成「季節與活動」一組；2026-12-13 改依旅程階段分組（季節頁回到「出發前・挑日子」），共 7 組、順序＝旅程順序
const GROUPS = ["出發前・挑日子", "出發前・錢與行李", "飛機與機場", "在日本・福岡生活", "台灣・交通", "台灣・資料地圖", "架站・寫程式"];

test("7 組照旅程順序、有標題、每組 ≥ 4 個工具；最常用 3 個；入口頁不再當一個工具列", async ({ page }) => {
  await page.goto("/tools");
  const list = page.locator("[data-tools-list]");
  await expect(list.locator("section[data-group]")).toHaveCount(GROUPS.length);
  // textContent 不用 innerText：第一屏外的組有 content-visibility:auto（.cv-group），沒畫出來時 innerText 是空的
  const headings = await list.locator("section[data-group] h2").allTextContents();
  expect(headings.map((h) => GROUPS.findIndex((g) => h.includes(g)))).toEqual(GROUPS.map((_, i) => i));
  for (const name of GROUPS) {
    const section = list.getByRole("region", { name: new RegExp(name) });
    await expect(section.getByRole("heading", { level: 2 })).toBeVisible();
    expect(await section.locator("[data-tool]").count(), name).toBeGreaterThanOrEqual(4);
  }
  await expect(page.getByRole("region", { name: /最常用/ }).locator("[data-tool]")).toHaveCount(3);
  // 拆回來的成員直接在清單裡，點一下就到；主題頁 2026-12-10 拆掉了（舊網址轉到對應那組的錨點，e2e/tools-merge.spec.ts），清單上不再有任何連結指過去
  for (const m of ["/tools/sakura", "/tools/metar", "/tools/water-hardness", "/airports/khh"]) await expect(list.locator(`[data-tool="${m}"]`), m).toHaveCount(1);
  for (const hub of ["/tools/air-tools", "/tools/japan-guide", "/tools/open-data"]) {
    await expect(list.locator(`[data-tool="${hub}"]`), hub).toHaveCount(0);
    await expect(list.locator(`a[href="${hub}"]`), hub).toHaveCount(0);
  }
});

test("「新」最多 6 個（7 天內上線、取最近的，features/tool-catalog/lib/tools-overview.ts 的 NEW_DAYS／NEW_MAX）", async ({ page }) => {
  await page.goto("/tools");
  const rows = page.locator("[data-tools-list] [data-tool]");
  const badged = await rows.filter({ has: page.locator("span", { hasText: /^新$/ }) }).count();
  expect(badged).toBeLessThanOrEqual(6);
});

test("鍵盤：Tab 到搜尋框打字即時篩選、Esc 清掉、Enter 開第一個", async ({ page }) => {
  await page.goto("/tools");
  const box = page.getByRole("searchbox", { name: /找工具/ });
  await expect(box).toHaveAccessibleDescription(/Enter/);
  await expect(async () => {
    await box.fill(""); // toPass 重試時先清空，不然字會一直疊上去（2026-12-12）
    await box.focus();
    await page.keyboard.type("退稅");
    await expect(page.getByRole("status")).toHaveText(/找到 1 個，/, { timeout: 1000 });
  }).toPass();
  // 最常用、分類跳轉、其他組都藏起來，只剩退稅那列
  await expect(page.getByRole("region", { name: /最常用/ })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "工具分類" })).toBeHidden();
  await expect(page.getByRole("main").getByRole("link", { name: "日本消費稅・退稅", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: /飛機與機場/ })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(box).toHaveValue("");
  await expect(page.getByRole("region", { name: /飛機與機場/ })).toBeVisible();
  await page.keyboard.type("metar"); // 2026-12-03 包 B：METAR 直接是一列（以前搜到的是「機場與航班」總覽）
  // 等篩選結果出來再按 Enter（2026-12-02 整套 E2E、CPU 100% 時，字還沒進 state 就按 Enter，停在 /tools）
  await expect(page.getByRole("status")).toHaveText(/找到 1 個，/);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tools\/metar$/, { timeout: 15_000 });
});

// 2026-12-12：搜「地震」「連假」時「我的日本旅程」（長說明提到）排在真正的工具前面，Enter 開錯。現在命中的列照相關度排：名稱 > 一句話 > 長說明
for (const [q, href] of [["地震", "/tools/japan-earthquake"], ["連假", "/tools/jp-holidays"]] as const) {
  test(`搜「${q}」：畫面第一列是 ${href}，Enter 開的就是它`, async ({ page }) => {
    await page.goto("/tools");
    const box = page.getByRole("searchbox", { name: /找工具/ });
    await expect(async () => {
      await box.fill("");
      await box.focus();
      await page.keyboard.type(q);
      await expect(page.getByRole("status")).toHaveText(new RegExp(`搜尋「${q}」：找到 [2-9]`), { timeout: 1000 });
    }).toPass();
    const firstRow = await page.evaluate(() => {
      const rows = [...document.querySelectorAll<HTMLElement>("[data-tools-list] [data-tool]")].filter((r) => r.checkVisibility());
      rows.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left);
      return rows[0]?.dataset.tool;
    });
    expect(firstRow).toBe(href);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`${href}$`), { timeout: 15_000 });
  });
}

test("分類跳轉：點了捲到那一組", async ({ page }) => {
  await page.goto("/tools");
  await page.getByRole("navigation", { name: "工具分類" }).getByRole("link", { name: /台灣・資料地圖/ }).click();
  await expect(page).toHaveURL(/#g-data$/);
  await expect(page.getByRole("heading", { name: /台灣・資料地圖/ })).toBeInViewport();
});

test("手機 390px：第一個畫面就看得到工具（≥ 3 個），可點的地方都 ≥ 44px、分類列有淡出提示、沒有橫向捲動", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools");
  const r = await page.evaluate(() => {
    const links = [...document.querySelectorAll<HTMLAnchorElement>("main [data-tool] a")].filter((a) => a.checkVisibility());
    const inView = links.filter((a) => a.getBoundingClientRect().bottom <= innerHeight).length;
    // 整列連結靠 ::after 撐滿 li，量 li；星號量按鈕；分類膠囊、主題整理連結量本身
    const targets = [
      ...[...document.querySelectorAll("main [data-tool]")].map((el) => el.getBoundingClientRect()),
      ...[...document.querySelectorAll("main [data-tool] button")].map((el) => el.getBoundingClientRect()),
      ...[...document.querySelectorAll("nav[aria-label='工具分類'] a")].map((el) => el.getBoundingClientRect()),
      ...[...document.querySelectorAll("[data-tools-list] section > p a")].map((el) => el.getBoundingClientRect()),
    ].filter((b) => b.width > 0);
    const nav = document.querySelector("nav[aria-label='工具分類']")!;
    return {
      inView,
      small: targets.filter((b) => b.height < 44 || b.width < 44).length,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      navScrolls: nav.scrollWidth > nav.clientWidth,
      fade: nav.classList.contains("filter-scroll"),
    };
  });
  expect(r.inView).toBeGreaterThanOrEqual(3);
  expect(r.small).toBe(0);
  expect(r.overflow).toBeLessThanOrEqual(0);
  // 6 顆膠囊在 390 寬放不下，要有右側淡出（包 A 的共用 class）
  expect(r.navScrolls).toBe(true);
  expect(r.fade).toBe(true);
});
test.describe("英文總覽 /en/tools", () => {
  test("200 不轉址、標題、分組、沒有漢字、連到英文工具頁、hreflang 三語互指", async ({ page, request }) => {
    const res = await request.get("/en/tools", { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    await page.goto("/en/tools");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tools");
    const list = page.locator("[data-tools-list]");
    for (const name of ["Before you go: when", "Before you go: money & packing", "Flights & airports", "Taiwan: getting around", "Web & dev"]) await expect(list.getByRole("heading", { name }), name).toBeVisible();
    expect(await page.getByRole("main").innerText()).not.toMatch(/[぀-ヿ㐀-鿿]/);
    await expect(list.locator('a[href="/en/tools/jpy"]')).toBeVisible();
    // 英文總覽只列有英文頁的工具：選舉地圖還沒翻，不能出現在清單裡
    await expect(list.locator('[data-tool="/tools/election-map"]')).toHaveCount(0);
    const alt = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((ls) => Object.fromEntries(ls.map((l) => [l.getAttribute("hreflang"), new URL(l.getAttribute("href")!).pathname])));
    expect(alt).toMatchObject({ "zh-Hant": "/tools", en: "/en/tools", ja: "/ja/tools" });
  });

  test("英文搜尋：打字篩選、Enter 開英文頁", async ({ page }) => {
    await page.goto("/en/tools");
    const box = page.getByRole("searchbox", { name: /Find a tool/ });
    await expect(async () => {
      await box.fill("");
      await box.focus();
      await page.keyboard.type("tatami");
      await expect(page.getByRole("status")).toHaveText(/: 1 found,/, { timeout: 1000 });
    }).toPass();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/en\/tools\/area$/, { timeout: 15_000 });
  });

  test("英文首頁頁首的 Tools 連到 /en/tools；英文工具頁的返回連結也是", async ({ page }) => {
    await page.goto("/en");
    await expect(page.locator("header a[href='/en/tools']").first()).toBeAttached();
    await page.goto("/en/tools/jpy");
    await expect(page.locator("a[href='/en/tools']").first()).toBeAttached();
  });
});
