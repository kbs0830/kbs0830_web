import { expect, test } from "@playwright/test";
import { gotoReady } from "./helpers";

// About 的分頁（2026-11-05：歷程／技能／活動／足跡原本一路往下排，改成分頁讓首頁短一點）
test("About 分頁：預設顯示歷程，點擊／方向鍵可以切換，收起來的內容仍在 HTML 裡", async ({ page }) => {
  await gotoReady(page, "/");
  const tabs = page.locator("#about [role=tab]");
  await expect(tabs).toHaveCount(4);
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");

  // 沒選中的面板內容還是在 HTML 裡（搜尋引擎讀得到、Ctrl+F 找得到），只是先藏起來
  const skillsPanel = page.locator("#about [role=tabpanel]").nth(1);
  await expect(skillsPanel).toBeHidden();
  await expect(skillsPanel).toContainText("FastAPI");

  await page.getByRole("tab", { name: /Skills/ }).click();
  await expect(skillsPanel).toBeVisible();
  await expect(page.getByRole("tab", { name: /Skills/ })).toHaveAttribute("aria-selected", "true");

  // ARIA tabs：→ 換到下一頁，焦點跟著移過去
  await page.keyboard.press("ArrowRight");
  const activity = page.getByRole("tab", { name: /Activity/ });
  await expect(activity).toHaveAttribute("aria-selected", "true");
  await expect(activity).toBeFocused();
  await expect(skillsPanel).toBeHidden();
});

// 歷程項目點開後要收得回來（2026-12-02 使用者回報手機版收不回：原本靠 CSS :focus，再點一次焦點還在）
async function detailHeight(card: import("@playwright/test").Locator) {
  return card.locator(".overflow-hidden").first().evaluate((el) => el.getBoundingClientRect().height);
}

for (const [name, viewport, touch] of [
  ["手機 390px 觸控", { width: 390, height: 844 }, true],
  ["中寬 800px 滑鼠＋鍵盤", { width: 800, height: 900 }, false],
] as const) {
  test(`About 歷程（${name}）：點開、再點收起，aria-expanded 跟著變`, async ({ browser }) => {
    const context = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch });
    const page = await context.newPage();
    await gotoReady(page, "/");
    const card = page.locator("#about [role=button][aria-expanded]").first();
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveAttribute("aria-expanded", "false");
    await expect.poll(() => detailHeight(card)).toBe(0);

    const toggle = () => (touch ? card.tap() : card.click());
    await toggle();
    await expect(card).toHaveAttribute("aria-expanded", "true");
    await expect.poll(() => detailHeight(card)).toBeGreaterThan(10);

    await toggle();
    await expect(card).toHaveAttribute("aria-expanded", "false");
    if (!touch) await page.mouse.move(0, 0); // 滑鼠移開，不然 hover 會讓它繼續展開
    await expect.poll(() => detailHeight(card)).toBe(0);

    // 鍵盤：Enter 開、Space 關
    await card.focus();
    await page.keyboard.press("Enter");
    await expect(card).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Space");
    await expect(card).toHaveAttribute("aria-expanded", "false");
    await context.close();
  });
}

// Hero 名字的滑鼠解碼效果（HeroNameScramble）：Playwright 的 Desktop Chrome 有滑鼠、寬螢幕，會啟用
test("Hero 名字：滑鼠移上去先變亂碼，最後解回 PINGWEI LI", async ({ page }) => {
  await gotoReady(page, "/");
  const name = page.locator("h1");
  // hover 之前先監聽文字變化：亂碼只播約 0.4 秒，hover() 自己（等 enter-up 進場動畫停、trace 拍 DOM 快照）就可能超過，
  // 回來再 expect(not.toHaveText) 會看到已經解回來的字（2026-12-01 全套 E2E 跟另一支吃 GPU 的測試並行時，連兩次失敗）
  await name.evaluate((h) => {
    new MutationObserver(() => {
      if (h.textContent !== "PINGWEI LI") h.dataset.sawScramble = "";
    }).observe(h, { characterData: true, childList: true, subtree: true });
  });
  await name.hover();
  await expect(name).toHaveAttribute("data-saw-scramble", "");
  await expect(name).toHaveText("PINGWEI LI");
});

test("prefers-reduced-motion 時名字不解碼", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await gotoReady(page, "/");
  const name = page.locator("h1");
  await name.hover();
  await page.waitForTimeout(150);
  await expect(name).toHaveText("PINGWEI LI");
  await context.close();
});
