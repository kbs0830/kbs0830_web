import { test, expect } from "@playwright/test";
import { gotoReady } from "./helpers";

// 作品卡片 → 詳細頁走的是 <ViewTransition> 換頁（見 projects/[slug]/template.tsx）。
// 動畫本身不好測，這裡確認的是「換頁後內容真的可見」——舊版 framer 的 opacity:0
// 起始狀態如果殘留、或 view transition 卡住，標題會停在看不見的狀態。
test("點作品卡片進詳細頁，標題可見且可以返回", async ({ page }) => {
  await gotoReady(page, "/");
  // 首頁作品清單的連結名稱＝畫面上的文字（已拿掉 aria-label）；限定在清單裡，避免跟精選卡片撞名
  const card = page.locator('[data-track^="home-work-"]').filter({ hasText: "台灣選舉地圖" }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();

  // dev server 第一次編譯這個路由（加上 React Compiler）可能超過預設 5 秒
  await expect(page).toHaveURL(/\/projects\/election-map$/, { timeout: 20_000 });
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toBeVisible();
  await expect(heading).toHaveCSS("opacity", "1");

  await page.goBack();
  await expect(page).toHaveURL(/\/$|\/#/);
});

// 作品頁不等 gotoReady 的 data-hydrated（照 blog spec 的寫法：page.goto＋會自動重試的斷言）；目錄、<details> 都是純 HTML，不用等 hydration
// 2026-12-01 case study 改版：摘要卡 → 目錄 → 背景與問題 → 做法 → 結果 → 相關文章 → 上一個／下一個作品
test("作品頁是 case study 版型：摘要卡、四段標題、目錄、相關文章、上下一個作品", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/projects/fr24-receiver");

  const summary = page.locator("dl[data-project-summary]");
  await expect(summary).toBeVisible();
  await expect(summary).toContainText("期間");
  await expect(summary).toContainText("成果");

  await expect(page.locator("h2#background")).toBeVisible();
  const order = await page.locator("h2[id]").evaluateAll((els) => els.map((e) => e.id));
  expect(order.slice(0, 3)).toEqual(["background", "approach", "results"]);

  // 桌機右欄目錄：點了會跳到那一段
  const toc = page.getByRole("navigation", { name: "本頁目錄" });
  await expect(toc).toBeVisible();
  await toc.getByRole("link", { name: "結果" }).click();
  await expect(page).toHaveURL(/#results$/);
  await expect(page.locator("h2#results")).toBeInViewport();

  await expect(page.locator("#related-posts")).toBeVisible();
  await expect(page.locator('a[href="/blog/diy-adsb-receiver-raspberry-pi-rtl-sdr"]').last()).toBeVisible();
  const more = page.getByRole("navigation", { name: "其他作品" });
  await expect(more.getByRole("link", { name: /上一個/ })).toBeVisible();
  await expect(more.getByRole("link", { name: /下一個/ })).toBeVisible();
});

test("短的作品頁沒有目錄；手機的目錄預設收起", async ({ page }) => {
  await page.goto("/projects/sql-analysis");
  await expect(page.locator("dl[data-project-summary]")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "本頁目錄" })).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/projects/kbs0830-web");
  // 收起時裡面的 nav 不在無障礙樹上，getByRole 找不到，用 CSS :has() 找
  const details = page.locator('details:has(nav[aria-label="本頁目錄"])');
  await expect(details).toBeVisible();
  await expect(details).not.toHaveAttribute("open", "");
  await details.locator("summary").click();
  await expect(details.getByRole("link", { name: "做法" })).toBeVisible();
});
