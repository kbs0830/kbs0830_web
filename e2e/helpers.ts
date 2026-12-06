import { expect, type Page } from "@playwright/test";

// 前往頁面並等 React hydration 完成（KeyboardShortcuts 掛好監聽後會在 <html> 加
// data-hydrated）。goto 的 load 事件不代表 hydration 完成，太早按鍵/點擊會直接被丟掉——
// 開 Playwright trace 時頁面變慢，這個時間差就會穩定重現。
export async function gotoReady(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "");
}

// 沒有 KeyboardShortcuts 的頁面（/projects、/about 等，沒有 data-hydrated）：goto 之後等「某個互動元素」被 React 接管。
// React 水合完會在 DOM 元素上掛 __reactProps$…（事件處理器就在裡面），沒掛上之前點擊會被丟掉（2026-12-07 首頁改版第二批新增）
export async function gotoIsland(page: Page, path: string, selector: string) {
  await page.goto(path);
  await page.waitForFunction((sel) => {
    const el = document.querySelector(sel);
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps$"));
  }, selector);
}

// 把瀏覽器的時鐘固定在台灣時間某一刻（只固定 Date，setInterval 照走），要在 goto 之前呼叫。
// 維運看板（WallBoard）22:00～06:00 台灣時間只留一個很暗的時鐘（防烙印）：不固定的話，晚上跑測試會找不到數字格、
// axe 也會抓到那個刻意調暗的時鐘（2026-11-30 晚上全套 E2E 固定 3 個紅）。只影響瀏覽器，伺服器照真的時間 SSR：
// /admin/wall 兩邊日夜不同時會有一個 React #418（hydration 不符）的 pageerror，React 改在瀏覽器端重畫，畫面以瀏覽器的時間為準
// （2026-12-01 把測試 server 的時鐘撥到 23:00 實測過：白天、深夜兩種測試都會過）。
export async function fixTaiwanTime(page: Page, hhmm: `${number}:${number}`) {
  await page.clock.setFixedTime(new Date(`2026-11-30T${hhmm}:00+08:00`));
}
