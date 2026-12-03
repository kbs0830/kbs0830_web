import { test, expect } from "@playwright/test";

// /tools 總覽改版（2026-12-01）：分組標題、常用、鍵盤搜尋、手機一個畫面看得到的工具數與點擊範圍。
// 子頁面沒有 data-hydrated（只有首頁有），互動前用 toPass 等 hydration。

test("分組有標題、每組有工具；常用有 6 個", async ({ page }) => {
  await page.goto("/tools");
  const list = page.locator("[data-tools-list]");
  for (const name of ["日圓・購物", "日本旅行・生活", "飛機・航班", "網站・架站", "開發小工具", "台灣開放資料"]) {
    const section = list.getByRole("region", { name: new RegExp(name) });
    await expect(section.getByRole("heading", { level: 2 })).toBeVisible();
    // 飛機・航班、台灣開放資料各只剩一個總覽入口（2026-12-03 小工具整併第二輪），其他組仍有多個
    expect(await section.getByRole("listitem").count()).toBeGreaterThanOrEqual(/飛機|開放資料/.test(name) ? 1 : 2);
  }
  await expect(page.getByRole("region", { name: /常用/ }).getByRole("link")).toHaveCount(6);
});

test("鍵盤：Tab 到搜尋框打字即時篩選、Esc 清掉、Enter 開第一個", async ({ page }) => {
  await page.goto("/tools");
  const box = page.getByRole("searchbox", { name: /找工具/ });
  await expect(box).toHaveAccessibleDescription(/Enter/);
  await expect(async () => {
    await box.focus();
    await page.keyboard.type("退稅");
    await expect(page.getByRole("status")).toHaveText("找到 1 個", { timeout: 1000 });
  }).toPass();
  // 常用、分類跳轉、其他組都藏起來，只剩退稅那列
  await expect(page.getByRole("region", { name: /常用/ })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "工具分類" })).toBeHidden();
  await expect(page.getByRole("main").getByRole("link", { name: "日本消費稅・退稅", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: /飛機・航班/ })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(box).toHaveValue("");
  await expect(page.getByRole("region", { name: /飛機・航班/ })).toBeVisible();
  await page.keyboard.type("metar"); // 成員頁收在「機場與航班」裡，搜得到的是總覽（desc 帶了 METAR）
  // 等篩選結果出來再按 Enter（2026-12-02 整套 E2E、CPU 100% 時，字還沒進 state 就按 Enter，停在 /tools）
  await expect(page.getByRole("status")).toHaveText("找到 1 個");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tools\/air-tools$/, { timeout: 15_000 });
});

test("分類跳轉：點了捲到那一組", async ({ page }) => {
  await page.goto("/tools");
  await page.getByRole("navigation", { name: "工具分類" }).getByRole("link", { name: /台灣開放資料/ }).click();
  await expect(page).toHaveURL(/#g-data$/);
  await expect(page.getByRole("heading", { name: /台灣開放資料/ })).toBeInViewport();
});

test("手機 390px：第一個畫面就看得到工具（≥ 8 個），可點的地方都 ≥ 44px、沒有橫向捲動", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools");
  const r = await page.evaluate(() => {
    const links = [...document.querySelectorAll<HTMLAnchorElement>("main a[href^='/tools/']")].filter((a) => a.checkVisibility());
    const inView = links.filter((a) => a.getBoundingClientRect().bottom <= innerHeight).length;
    // 整列連結靠 ::after 撐滿 li，量 li；常用的方塊量連結本身；星號量按鈕
    const targets = [
      ...[...document.querySelectorAll("[data-tools-list] [data-tool]")].map((el) => el.getBoundingClientRect()),
      ...[...document.querySelectorAll("main ol a")].map((el) => el.getBoundingClientRect()),
      ...[...document.querySelectorAll("[data-tools-list] button")].map((el) => el.getBoundingClientRect()),
      ...[...document.querySelectorAll("nav[aria-label='工具分類'] a")].map((el) => el.getBoundingClientRect()),
    ];
    return {
      inView,
      small: targets.filter((b) => b.height < 44 || b.width < 44).length,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(r.inView).toBeGreaterThanOrEqual(8);
  expect(r.small).toBe(0);
  expect(r.overflow).toBeLessThanOrEqual(0);
});
