import { expect, test, type Page } from "@playwright/test";
import { gotoIsland } from "./helpers";

// 這幾頁沒有 data-hydrated（gotoReady 只等得到首頁），用 gotoIsland 等一個互動元素被 React 接管
const gotoTools = (page: Page) => gotoIsland(page, "/tools", "button[aria-label^='收藏']");
const gotoPost = (page: Page, path: string) => gotoIsland(page, path, "pre + button");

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
    await gotoTools(page);
    await expectFadeFollowsScroll(page, "nav[data-tools-extra].filter-scroll");
    await gotoIsland(page, "/projects", ".filter-scroll button");
    await expectFadeFollowsScroll(page, ".filter-scroll");
  });
});

test.describe("P1-14 文章表格與程式碼", () => {
  const post = "/blog/deploy-oom-windows-commit-not-ram";

  test("表格：行內 code 不在單字中間斷行，欄放不下就整張表橫捲並有淡出提示", async ({ page }) => {
    await page.setViewportSize({ width: 443, height: 844 }); // Meta 實測寬度
    await gotoPost(page, post);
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
    await gotoPost(page, post);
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
    await gotoPost(page, post);
    const btn = page.locator("pre").first().locator("xpath=..").getByRole("button");
    await btn.click();
    await expect(btn).toContainText("已複製");
  });
});

test.describe("P1-13 回到頂部鈕不蓋住操作", () => {
  const BTN = "#back-to-top";
  /**
   * 目標：頁面下半段（離頁首 ≥ 1.5 個螢幕）最後一個符合的元素——不能挑第一個：第一個星星／＋在頁首附近，
   * 捲到按鈕那個高度時頁面根本捲不到「過一個螢幕」，浮動鈕本來就沒出現，測試會空過（2026-12-10 寫的時候踩到）。
   * 回傳 data-probe 標記，後面用屬性選擇器找回同一個元素
   */
  const mark = (page: Page, sel: string) =>
    page.evaluate((s) => {
      const els = [...document.querySelectorAll(s)].filter((e) => e.getBoundingClientRect().top + scrollY >= innerHeight * 1.5);
      document.querySelectorAll("[data-probe]").forEach((e) => e.removeAttribute("data-probe"));
      const el = els.at(-1);
      el?.setAttribute("data-probe", "");
      return !!el;
    }, sel);
  /** 把目標元素的中心捲到按鈕中心的高度（按鈕：視窗底往上 32～76px） */
  const alignToButton = async (page: Page) => {
    // 最後一次捲動要是「往上」：先捲過頭 150px，再往上捲回來，浮動鈕才會醒著（往下捲會立刻收起）
    await page.evaluate(() => {
      const r = document.querySelector("[data-probe]")!.getBoundingClientRect();
      scrollBy({ top: r.top + r.height / 2 - (innerHeight - 54) + 150, behavior: "instant" });
    });
    // scroll 事件是下一幀才發、同一幀內的兩次捲動會合成一次（淨位移向下就被當成往下捲）：兩次之間等兩幀
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.evaluate(() => scrollBy({ top: -150, behavior: "instant" }));
  };
  const topmostIsTarget = (page: Page) =>
    page.evaluate(() => {
      const el = document.querySelector("[data-probe]")!;
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { self: !!hit && (hit === el || el.contains(hit)), hit: hit?.id || hit?.tagName, y: Math.round(scrollY), vh: innerHeight };
    });
  const awake = (page: Page) => page.locator(BTN).evaluate((el) => el.parentElement!.hasAttribute("data-awake"));

  test("JR Pass 區段的「＋」、/tools 的收藏星星：停下來後點得到自己（浮動鈕沒蓋住），而且捲動中浮動鈕真的會出現", async ({ page }) => {
    await gotoIsland(page, "/tools/jr-pass", '[data-testid="jp-presets"] button');
    const plus = '[data-testid^="jp-area-"] button[aria-label$="多一次"]';
    expect(await mark(page, plus), "找得到頁面下半段的「＋」").toBe(true);
    await page.evaluate(() => scrollTo({ top: 3000, behavior: "instant" }));
    await page.evaluate(() => scrollBy({ top: -100, behavior: "instant" })); // 往上捲：浮動鈕出現
    await alignToButton(page);
    await expect.poll(() => awake(page)).toBe(true);
    const during = await topmostIsTarget(page);
    expect(during.self, "捲動中（浮動鈕醒著）按鈕會蓋住「＋」——這是設計，證明測試點選對了").toBe(false);
    expect(during.y).toBeGreaterThan(during.vh); // 頁面確實捲過一個螢幕，浮動鈕可以出現
    await expect.poll(() => awake(page), { timeout: 5000 }).toBe(false); // 停下來約 2.2 秒後收起
    await expect.poll(async () => (await topmostIsTarget(page)).self).toBe(true);

    await gotoTools(page);
    const star = "button[aria-label^='收藏']";
    expect(await mark(page, star), "找得到頁面下半段的星星").toBe(true);
    await page.evaluate(() => scrollTo({ top: 3000, behavior: "instant" }));
    await page.evaluate(() => scrollBy({ top: -100, behavior: "instant" }));
    await alignToButton(page);
    await expect.poll(() => awake(page)).toBe(true);
    expect((await topmostIsTarget(page)).self).toBe(false);
    await expect.poll(() => awake(page), { timeout: 5000 }).toBe(false);
    await expect.poll(async () => (await topmostIsTarget(page)).self).toBe(true);
  });

  test("往上捲才出現、往下捲立刻收起；點了回頂端", async ({ page }) => {
    await gotoTools(page);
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
    await gotoTools(page);
    await page.evaluate(() => scrollTo({ top: 2500, behavior: "instant" }));
    await page.locator(BTN).focus();
    await expect(page.locator(BTN)).toBeFocused();
    await expect.poll(() => page.locator(BTN).evaluate((el) => getComputedStyle(el.parentElement!).opacity)).toBe("1");
  });
});

test.describe("P2-11#10 /about 切換分頁（驗證紀錄：誤判，沒改程式，這裡留成防退步的測試）", () => {
  // 實測（正式站 390／443／1280）：分頁列從沒被置頂列（.nav-fade，高 56px）遮到——頁面最多捲到分頁列上緣離視窗頂 78px（最高的分頁）；
  // 換分頁時頁面變矮、瀏覽器把捲動夾回頁尾，分頁列只會往下掉、不會鑽到置頂列底下。Meta 看到的「標題被半遮」是夾回頁尾之後
  // 上方「現況」卡片的標題貼在置頂列下面被切，那是頁面變矮的正常結果。所以不加 scrollIntoView，只守住「分頁列永遠在置頂列下面」
  for (const from of ["timeline", "skills", "activity", "footprint"]) {
    test(`在「${from}」分頁捲到最底再切到其他分頁：分頁列上緣都在置頂列下方`, async ({ page }) => {
      await gotoIsland(page, `/about#${from}`, "#about [role=tab]");
      const geo = () =>
        page.evaluate(() => ({
          tab: document.querySelector(".tab-list")!.getBoundingClientRect().top,
          nav: document.querySelector(".nav-fade")!.getBoundingClientRect().bottom,
        }));
      for (const key of ["timeline", "skills", "activity", "footprint"]) {
        await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
        await page.locator(`#about [role=tab][data-key="${key}"]`).click();
        await page.waitForTimeout(250);
        const g = await geo();
        expect(g.tab, `切到 ${key}`).toBeGreaterThanOrEqual(g.nav);
      }
    });
  }
});
