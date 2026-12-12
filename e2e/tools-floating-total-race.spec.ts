import { expect, test } from "@playwright/test";

// 手機底部合計條（買房持有成本、租屋）：結果區在畫面外時，載入後不操作就要顯示（2026-12-13 正式站實測停在 hide）。
// 條的顯示只能看「結果區現在的位置」，不能靠 IntersectionObserver 的一次通知：
// 這裡把 IntersectionObserver 換成只通知一次「舊狀態」的假貨（模擬字型／hydration 讓版面再長之前的那一次），之後版面再變都不會再通知。
test.use({ viewport: { width: 375, height: 812 } });

for (const [path, name] of [["/tools/japan-home-cost", "hc"], ["/tools/rent-cost", "rent"]] as const) {
  test(`${path}：IntersectionObserver 只給過一次過時通知，條仍然依結果區位置顯示`, async ({ page }) => {
    await page.addInitScript(() => {
      window.IntersectionObserver = class {
        constructor(cb: IntersectionObserverCallback) {
          setTimeout(() => cb([{ isIntersecting: false, boundingClientRect: { top: 0 } } as IntersectionObserverEntry], this as unknown as IntersectionObserver), 0);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() { return []; }
      } as unknown as typeof IntersectionObserver;
    });
    await page.goto(path);
    const bar = page.locator(`.${name}-bar`);
    await expect(bar).toHaveAttribute(`data-${name}-bar`, "show", { timeout: 10000 });
    await expect(bar).toHaveCSS("opacity", "1");
    // 捲到結果區：收起；捲回頂端：又出現
    await page.locator(name === "hc" ? "#hc-detail" : "#rent-detail").scrollIntoViewIfNeeded();
    await expect(bar).toHaveAttribute(`data-${name}-bar`, "hide");
    await page.evaluate(() => scrollTo(0, 0));
    await expect(bar).toHaveAttribute(`data-${name}-bar`, "show");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
