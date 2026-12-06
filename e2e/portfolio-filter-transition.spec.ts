import { expect, test, type Page } from "@playwright/test";
import { gotoIsland } from "./helpers";

// 2026-12-07 首頁改版第二批 #3：作品篩選搬到 /projects（首頁只放 4 件精選、沒有篩選列）；/projects 沒有 data-hydrated，用 gotoIsland 等篩選鈕被 React 接管
const gotoProjects = (page: Page) => gotoIsland(page, "/projects", ".filter-scroll button[aria-pressed]");

// 作品篩選換分類的局部 View Transition（ProjectFilter，2026-12-01 新技術第五輪 B3）：
// 只在卡片區 .filter-scope 呼叫 element.startViewTransition（Chrome 147 起），轉場期間卡片才有 view-transition-name。
// reduced-motion 時不轉場、直接切換。不支援的瀏覽器（Firefox、Safari）一樣直接切換——這裡只跑 Chromium，靠 JS 的功能偵測保證

/** 記下 .filter-scope 的 data-filtering 有沒有出現過、轉場動畫是不是掛在 scope 上（不是整頁） */
async function watchScope(page: Page) {
  await page.evaluate(() => {
    const scope = document.querySelector(".filter-scope")!;
    const w = window as unknown as { __filtering: number; __scoped: number; __documentVT: number };
    w.__filtering = 0;
    w.__scoped = 0;
    w.__documentVT = 0;
    new MutationObserver(() => {
      if (!scope.hasAttribute("data-filtering")) return;
      w.__filtering++;
      // 截圖、建好偽元素要幾幀（實測第 3 幀），轉場期間每幀取樣到 data-filtering 拿掉為止
      const sample = () => {
        for (const a of document.getAnimations()) {
          const effect = a.effect as KeyframeEffect | null;
          if (!effect?.pseudoElement?.startsWith("::view-transition")) continue;
          if (effect.target === scope) w.__scoped++;
          else w.__documentVT++;
        }
        if (scope.hasAttribute("data-filtering")) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    }).observe(scope, { attributes: true, attributeFilter: ["data-filtering"] });
  });
}

const chips = (page: Page) => page.locator(".filter-scroll button[aria-pressed]");
const shownCards = (page: Page) =>
  page.locator(".filter-scope [data-index]").evaluateAll((els) => els.filter((e) => e.firstElementChild?.checkVisibility()).length);

test("換分類：卡片區自己轉場（不凍住整頁），結束後拿掉名字、篩選結果正確", async ({ page }) => {
  await gotoProjects(page);
  test.skip(!(await page.evaluate(() => "startViewTransition" in Element.prototype)), "這版 Chromium 沒有 element.startViewTransition");
  await page.locator("#portfolio").scrollIntoViewIfNeeded();
  const before = await shownCards(page);
  await watchScope(page);

  const tag = chips(page).nth(1);
  await tag.click();
  await expect(tag).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => page.evaluate(() => (window as unknown as { __scoped: number }).__scoped)).toBeGreaterThan(0);
  expect(await page.evaluate(() => (window as unknown as { __documentVT: number }).__documentVT)).toBe(0);
  // 轉場結束：卡片的 view-transition-name 拿掉（data-filtering 移除）
  await expect(page.locator(".filter-scope")).not.toHaveAttribute("data-filtering");
  // 選了分類時收合會打開（全部顯示），張數不一定比較少；只確認有卡片
  expect(await shownCards(page)).toBeGreaterThan(0);
  // 平常卡片沒有 view-transition-name，整頁換頁轉場不會把卡片拆開截圖
  expect(await page.locator(".filter-scope [data-index] > *").first().evaluate((el) => getComputedStyle(el).viewTransitionName)).toBe("none");

  // 再點一次取消篩選，一樣轉場、卡片回來
  await tag.click();
  await expect(tag).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".filter-scope")).not.toHaveAttribute("data-filtering");
  expect(await shownCards(page)).toBe(before);
  expect(await page.evaluate(() => (window as unknown as { __filtering: number }).__filtering)).toBe(2);
});

test("prefers-reduced-motion：不轉場，直接切換", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await gotoProjects(page);
  await page.locator("#portfolio").scrollIntoViewIfNeeded();
  await watchScope(page);

  const tag = chips(page).nth(1);
  await tag.click();
  await expect(tag).toHaveAttribute("aria-pressed", "true");
  expect(await shownCards(page)).toBeGreaterThan(0);
  expect(await page.evaluate(() => (window as unknown as { __filtering: number }).__filtering)).toBe(0);
});
