import { expect, test } from "@playwright/test";
import { gotoReady } from "./helpers";

// 手機作品卡的鍵盤順序要跟畫面一致（TODO Q8，2026-11-29）：手機把精選排最前面，Tab 跟讀屏照 DOM 走，所以水合後 DOM 順序也要換成畫面順序（WCAG 2.4.3）。
// 每張卡的 data-rank 就是手機上的排名：DOM 裡出現的順序必須是 0、1、2…。桌機不換（照原本資料順序）。
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test("手機：每組作品卡在 DOM 裡的順序＝畫面排名", async ({ page }) => {
  await gotoReady(page, "/");
  await page.locator("#portfolio").scrollIntoViewIfNeeded();
  await expect
    .poll(async () => {
      const groups = await page.locator("[data-filter-group]").evaluateAll((els) =>
        els.map((g) => [...g.querySelectorAll("[data-rank]")].map((c) => Number(c.getAttribute("data-rank")))),
      );
      return groups.every((ranks) => ranks.every((r, i) => r === i));
    })
    .toBe(true);
});
