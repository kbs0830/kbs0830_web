import { expect, test, type Page } from "@playwright/test";
import { gotoIsland, gotoReady } from "./helpers";

// 2026-12-10 Meta AI 第二版健檢（手機 ~443px 實測）共用層四項：
//   P1-8  橫向捲動列「還能滑」的提示（.filter-scroll 右緣淡出，滑到底消失）
//   P1-13 回到頂部浮動鈕不再常駐蓋住右側操作欄（往上捲才出現、停下來淡出）
//   P1-14 文章表格／程式碼：橫捲提示、複製鈕不壓行尾、識別字不在單字中間斷行
//   P2-11#10 /about 切換分頁後，分頁列不被置頂列遮

test.use({ viewport: { width: 390, height: 844 } });

/** .filter-scroll 的左右淡出寬度（globals.css 的 --fade-l／--fade-r，捲動驅動動畫，單位 px） */
const fade = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => {
    const cs = getComputedStyle(el);
    return { l: parseFloat(cs.getPropertyValue("--fade-l")) || 0, r: parseFloat(cs.getPropertyValue("--fade-r")) || 0, can: el.scrollWidth > el.clientWidth + 1 };
  });

/** 淡出跟著捲動走：還沒滑時右邊有（還能滑）、左邊沒有；滑到底右邊消失 */
async function expectFadeFollowsScroll(page: Page, selector: string) {
  await expect.poll(() => fade(page, selector).then((f) => f.can)).toBe(true);
  await expect.poll(() => fade(page, selector).then((f) => f.r)).toBeGreaterThan(20);
  expect((await fade(page, selector)).l).toBe(0);
  await page.locator(selector).first().evaluate((el) => (el.scrollLeft = el.scrollWidth));
  await expect.poll(() => fade(page, selector).then((f) => f.r)).toBe(0);
  expect((await fade(page, selector)).l).toBeGreaterThan(10);
}

test.describe("P1-8 橫捲列的「還能滑」提示", () => {
  test("JR Pass 常見行程：右緣淡出，滑到底消失", async ({ page }) => {
    await gotoIsland(page, "/tools/jr-pass", '[data-testid="jp-presets"] button');
    await expectFadeFollowsScroll(page, '[data-testid="jp-presets"]');
  });

  test("/tools 分類 chips、/projects 篩選列：同一套淡出", async ({ page }) => {
    await gotoReady(page, "/tools");
    await expectFadeFollowsScroll(page, "nav[data-tools-extra].filter-scroll");
    await gotoIsland(page, "/projects", ".filter-scroll button");
    await expectFadeFollowsScroll(page, ".filter-scroll");
  });
});

test.describe("P1-14 文章表格與程式碼", () => {
  const post = "/blog/deploy-oom-windows-commit-not-ram";

  test("表格：行內 code 不在單字中間斷行，欄放不下就整張表橫捲並有淡出提示", async ({ page }) => {
    await page.setViewportSize({ width: 443, height: 844 }); // Meta 實測寬度
    await gotoReady(page, post);
    const broken = await page.evaluate(() =>
      [...document.querySelectorAll("td code, th code")].filter((c) => c.getClientRects().length > 1 && !/\s/.test(c.textContent?.trim() ?? "")).map((c) => c.textContent),
    );
    expect(broken).toEqual([]);
    const table = page.locator("table").first().locator("xpath=..");
    await expect(table).toHaveClass(/filter-scroll/);
    const { can } = await table.evaluate((el) => ({ can: el.scrollWidth > el.clientWidth + 1 }));
    expect(can).toBe(true); // 識別字不斷字之後，443 放不下
    await table.evaluate((el) => (el.scrollLeft = 0));
    await expect.poll(() => table.evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue("--fade-r")))).toBeGreaterThan(20);
    await table.evaluate((el) => (el.scrollLeft = el.scrollWidth));
    await expect.poll(() => table.evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue("--fade-r")))).toBe(0);
  });

  test("程式碼：橫捲＋淡出提示、不斷字，手機的「複製」鈕在程式碼上方、不壓任何一行字", async ({ page }) => {
    await page.setViewportSize({ width: 443, height: 844 });
    await gotoReady(page, post);
    const pres = page.locator("pre");
    const n = await pres.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const pre = pres.nth(i);
      await pre.scrollIntoViewIfNeeded();
      const r = await pre.evaluate((el) => {
        const btn = el.parentElement!.querySelector("button")!;
        const b = btn.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(el);
        const text = [...range.getClientRects()];
        const overlap = text.some((t) => t.width > 0 && t.left < b.right && t.right > b.left && t.top < b.bottom && t.bottom > b.top);
        const cs = getComputedStyle(el);
        return { overlap, ws: cs.whiteSpace, ox: cs.overflowX, filter: el.classList.contains("filter-scroll"), wb: cs.wordBreak, ow: cs.overflowWrap };
      });
      expect(r.overlap, `第 ${i + 1} 個程式碼區塊：複製鈕壓到文字`).toBe(false);
      expect(r.ws).toBe("pre");
      expect(r.ox).toBe("auto");
      expect(r.filter).toBe(true);
      expect(r.wb).toBe("normal");
    }
    // 有橫向溢出的那幾個：淡出跟著捲動
    const overflowIdx = await pres.evaluateAll((els) => els.map((e, i) => (e.scrollWidth > e.clientWidth + 1 ? i : -1)).filter((i) => i >= 0));
    expect(overflowIdx.length).toBeGreaterThan(0);
    const pre = pres.nth(overflowIdx[0]);
    await pre.evaluate((el) => (el.scrollLeft = 0));
    await expect.poll(() => pre.evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue("--fade-r")))).toBeGreaterThan(20);
    await pre.evaluate((el) => (el.scrollLeft = el.scrollWidth));
    await expect.poll(() => pre.evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue("--fade-r")))).toBe(0);
  });

  test("複製鈕照樣能複製（按鈕還是 div 的直接子元素）", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await gotoReady(page, post);
    const btn = page.locator("pre").first().locator("xpath=..").getByRole("button");
    await btn.click();
    await expect(btn).toContainText("已複製");
  });
});

test.describe("P1-13 回到頂部鈕不蓋住操作", () => {
  const BTN = "#back-to-top";
  /** 把目標元素的中心捲到按鈕中心的高度（按鈕：視窗底往上 32～76px） */
  const alignToButton = (page: Page, sel: string) =>
    page.evaluate((s) => {
      const el = document.querySelector(s)!;
      const r = el.getBoundingClientRect();
      scrollBy({ top: r.top + r.height / 2 - (innerHeight - 54), behavior: "instant" });
    }, sel);
  const topmostIsTarget = (page: Page, sel: string) =>
    page.evaluate((s) => {
      const el = document.querySelector(s)!;
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!hit && (hit === el || el.contains(hit));
    }, sel);
  const awake = (page: Page) => page.locator(BTN).evaluate((el) => el.parentElement!.hasAttribute("data-awake"));

  test("JR Pass 區段的「＋」、/tools 的收藏星星：停下來後點得到自己（浮動鈕沒蓋住）", async ({ page }) => {
    await gotoIsland(page, "/tools/jr-pass", '[data-testid="jp-presets"] button');
    const plus = '[data-testid^="jp-area-"] button[aria-label$="多一次"]';
    await page.evaluate(() => scrollTo({ top: 3000, behavior: "instant" }));
    await page.evaluate(() => scrollBy({ top: -300, behavior: "instant" })); // 往上捲：浮動鈕出現
    await page.waitForTimeout(100);
    await alignToButton(page, plus);
    await expect.poll(() => awake(page), { timeout: 4000 }).toBe(false); // 停下來約 2.2 秒後收起
    expect(await topmostIsTarget(page, plus)).toBe(true);

    await gotoReady(page, "/tools");
    const star = "button[aria-label^='收藏']";
    await page.evaluate(() => scrollTo({ top: 2500, behavior: "instant" }));
    await page.evaluate(() => scrollBy({ top: -200, behavior: "instant" }));
    await alignToButton(page, star);
    await expect.poll(() => awake(page), { timeout: 4000 }).toBe(false);
    expect(await topmostIsTarget(page, star)).toBe(true);
  });

  test("往上捲才出現、往下捲立刻收起；點了回頂端", async ({ page }) => {
    await gotoReady(page, "/tools");
    await page.evaluate(() => scrollTo({ top: 2500, behavior: "instant" }));
    await page.waitForTimeout(150);
    expect(await awake(page), "只往下捲：不出現").toBe(false);
    await page.evaluate(() => scrollBy({ top: -400, behavior: "instant" }));
    await expect.poll(() => awake(page)).toBe(true);
    await expect(page.locator(BTN)).toBeVisible();
    const box = await page.locator(BTN).boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await page.evaluate(() => scrollBy({ top: 300, behavior: "instant" }));
    await expect.poll(() => awake(page)).toBe(false);
    await page.evaluate(() => scrollBy({ top: -100, behavior: "instant" }));
    await expect.poll(() => awake(page)).toBe(true);
    await page.locator(BTN).click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });

  test("鍵盤 Tab 對焦到鈕上就顯示（收起時 pointer-events:none，但沒有被拿掉）", async ({ page }) => {
    await gotoReady(page, "/tools");
    await page.evaluate(() => scrollTo({ top: 2500, behavior: "instant" }));
    await page.locator(BTN).focus();
    await expect(page.locator(BTN)).toBeFocused();
    await expect.poll(() => page.locator(BTN).evaluate((el) => getComputedStyle(el.parentElement!).opacity)).toBe("1");
  });
});

test.describe("P2-11#10 /about 切換分頁", () => {
  test("分頁列半截在置頂列底下時切換分頁：分頁列被捲回置頂列正下方", async ({ page }) => {
    await gotoIsland(page, "/about", "#about [role=tab]");
    const geo = () =>
      page.evaluate(() => ({
        tab: document.querySelector(".tab-list")!.getBoundingClientRect().top,
        nav: document.querySelector(".nav-fade")!.getBoundingClientRect().bottom,
      }));
    // 把分頁列捲到上緣在置頂列底下 20px（露出下半截還點得到）
    await page.evaluate(() => {
      const t = document.querySelector(".tab-list")!;
      scrollTo({ top: t.getBoundingClientRect().top + scrollY - 36, behavior: "instant" });
    });
    await page.waitForTimeout(200);
    const before = await geo();
    expect(before.tab).toBeLessThan(before.nav);
    await page.locator('#about [role=tab][data-key="skills"]').click({ position: { x: 20, y: 30 } });
    await expect.poll(async () => (await geo()).tab, { timeout: 3000 }).toBeGreaterThanOrEqual(before.nav);
  });

  test("分頁列本來就在畫面中段：切換分頁不會讓頁面跳動（沒被遮就不動）", async ({ page }) => {
    await gotoIsland(page, "/about", "#about [role=tab]");
    await page.evaluate(() => {
      const t = document.querySelector(".tab-list")!;
      scrollTo({ top: t.getBoundingClientRect().top + scrollY - 200, behavior: "instant" });
    });
    await page.waitForTimeout(200);
    const y = await page.evaluate(() => scrollY);
    await page.locator('#about [role=tab][data-key="timeline"]').click();
    await page.waitForTimeout(600);
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(2);
  });
});
