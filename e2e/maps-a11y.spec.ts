import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// 四張地圖頁的手機版面與鍵盤操作（2026-12-10，健檢 P1-5）：選舉地圖、自來水硬度地圖、高雄事故地圖、飛行紀錄海報。
// 1) 手機（320×568、390×844，淺色＋深色）第一屏要看得到地圖本體——改前水硬度、事故地圖的地圖頂端在 783／975px，整張在螢幕外
// 2) 鍵盤：Tab 不進每個色塊（地圖只有 1 個停靠點）、25 步內從頁首走到縣市選單、用鍵盤選一個縣市讀得到數據、對焦框看得到
// 3) 事故地圖手機的篩選抽屜、結論句與數字在地圖之後；桌機照舊
// 4) 海報的機場代碼不互相壓、不壓到點，下載檔固定字級
// 5) axe：WCAG A／AA 0 違規（四頁 × 手機淺色／深色）
// 子頁面沒有 data-hydrated，用 page.goto＋等地圖出現。

const MAPS = [
  { name: "選舉地圖", path: "/tools/election-map", map: ".elx-map svg" },
  { name: "水硬度地圖", path: "/tools/water-hardness", map: ".elx-map svg" },
  { name: "事故地圖", path: "/tools/kaohsiung-accidents", map: "figure svg" },
] as const;

const SIZES = [
  { w: 320, h: 568 },
  { w: 390, h: 844 },
] as const;

/** 目前畫面裡 svg 有幾 px 在視窗內 */
const visiblePx = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const el = [...document.querySelectorAll(s)].find((e) => e.getBoundingClientRect().height > 50);
    if (!el) return { vis: 0, h: 0 };
    const r = el.getBoundingClientRect();
    return { vis: Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)), h: r.height };
  }, sel);

for (const theme of ["light", "dark"] as const) {
  test.describe(`手機第一屏看得到地圖（${theme}）`, () => {
    for (const { w, h } of SIZES) {
      for (const m of MAPS) {
        test(`${m.name} ${w}×${h}`, async ({ page }) => {
          await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
          await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
          await page.setViewportSize({ width: w, height: h });
          await page.goto(m.path, { waitUntil: "networkidle" });
          await expect(page.locator(m.map).first()).toBeVisible();
          await page.waitForTimeout(400);
          const { vis, h: mapH } = await visiblePx(page, m.map);
          // 至少露出 150px（地圖本身比這矮就要整張露出），而且不橫向捲動
          expect(vis).toBeGreaterThanOrEqual(Math.min(150, mapH));
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
        });
      }
    }
  });
}

test.describe("鍵盤：地圖不是一堆 Tab 停靠點，25 步內走到縣市選單、選了就讀到數據", () => {
  /** 從頁首一路按 Tab，直到焦點落在符合 pred 的元素；回傳按了幾次，途中進過幾次地圖色塊 */
  async function tabUntil(page: Page, pred: string, limit = 40) {
    let inMap = 0;
    for (let i = 1; i <= limit; i++) {
      await page.keyboard.press("Tab");
      const r = await page.evaluate((p) => {
        const a = document.activeElement;
        return { hit: !!a?.matches(p), map: !!a?.closest(".elx-map") };
      }, pred);
      if (r.map) inMap++;
      if (r.hit) return { steps: i, inMap };
    }
    return { steps: Infinity, inMap };
  }

  test.use({ viewport: { width: 1280, height: 800 } });

  test("選舉地圖：選單在 25 步內；選縣市後面板寫出數據；地圖整張只有 1 個停靠點、有對焦框", async ({ page }) => {
    await page.goto("/tools/election-map", { waitUntil: "networkidle" });
    await expect(page.locator('.elx-map path[role="button"]').first()).toBeVisible();
    await expect(page.locator('.elx-map path[role="button"][tabindex="0"]')).toHaveCount(1);
    const { steps, inMap } = await tabUntil(page, 'select[aria-label="選擇縣市或鄉鎮"]');
    expect(steps).toBeLessThanOrEqual(25);
    expect(inMap).toBe(0); // 走到選單的路上沒有經過任何色塊
    // 只用鍵盤選高雄市：下拉選單上按方向鍵／輸入文字
    const sel = page.getByRole("combobox", { name: "選擇縣市或鄉鎮" });
    await sel.selectOption("高雄市");
    await expect(page.locator(".elx-panel h2")).toContainText("高雄市");
    await expect(page.locator(".elx-panel")).toContainText(/%|pt/);
    // 再 Tab 一次就進地圖（唯一的停靠點），對焦框畫出來
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest(".elx-map"))).toBe(true);
    await expect(page.locator(".elx-map path.elx-ring")).toHaveCount(1);
    const ring = await page.locator(".elx-map path.elx-ring").evaluate((el) => ({ sw: parseFloat(getComputedStyle(el).strokeWidth), stroke: getComputedStyle(el).stroke }));
    expect(ring.sw).toBeGreaterThanOrEqual(3);
    expect(ring.stroke).not.toBe("none");
  });

  test("水硬度地圖：縣市選單在 25 步內；鍵盤選縣市、鄉鎮後讀到數值；地圖 1 個停靠點、對焦框看得到", async ({ page }) => {
    await page.goto("/tools/water-hardness", { waitUntil: "networkidle" });
    await expect(page.locator('.elx-map path[role="button"]')).toHaveCount(22);
    await expect(page.locator('.elx-map path[role="button"][tabindex="0"]')).toHaveCount(1);
    const { steps, inMap } = await tabUntil(page, ".wh-selects select");
    expect(steps).toBeLessThanOrEqual(25);
    expect(inMap).toBe(0);
    await page.locator(".wh-selects select").nth(0).selectOption("新北市");
    await page.keyboard.press("Tab"); // 鄉鎮選單
    await page.locator(".wh-selects select").nth(1).selectOption({ label: "板橋區" });
    await expect(page.locator(".wh-result")).toContainText("73.3");
    // 從選單 Shift+Tab 回上一站不會掉進地圖；往後 Tab 的路上最多經過 1 個地圖停靠點
    const { inMap: through } = await tabUntil(page, ".wh-more button, .wh-sort button", 30);
    expect(through).toBeLessThanOrEqual(1);
    // 方向鍵在地圖裡移動，對焦框看得到（stroke 粗細、顏色）
    await page.locator('.elx-map path[role="button"][tabindex="0"]').first().focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.locator(".elx-map path.elx-ring")).toHaveCount(1);
    const ring = await page.locator(".elx-map path.elx-ring").evaluate((el) => ({ sw: parseFloat(getComputedStyle(el).strokeWidth), stroke: getComputedStyle(el).stroke }));
    expect(ring.sw).toBeGreaterThanOrEqual(3);
    expect(ring.stroke).not.toBe("none");
  });

  test("選取狀態不只靠顏色：選到的縣市有外框、aria-pressed、面板寫名字", async ({ page }) => {
    await page.goto("/tools/water-hardness", { waitUntil: "networkidle" });
    await page.locator('.elx-map path[aria-label^="高雄市"]').click();
    await expect(page.locator('.elx-map path[aria-label^="高雄市"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".elx-map path.elx-selring")).toHaveCount(1);
    await expect(page.locator(".wh-sheet h2, .wh-result h2").first()).toHaveText("高雄市");
    // 表格列也標出「目前選的」：文字外框（左側粗線）＋ aria-pressed
    await expect(page.locator(".wh-tbl tr.elx-on button")).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("高雄事故地圖：手機的篩選抽屜與閱讀順序", () => {
  test("手機（390×844）：預設收合成一列摘要＋「篩選」鈕；點開才有年份、嚴重度、地圖呈現與範圍；結論句與四個數字在地圖後面", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tools/kaohsiung-accidents", { waitUntil: "networkidle" });
    await expect(page.locator("figure svg rect").first()).toBeVisible();
    const bar = page.getByRole("button", { name: /篩選/ });
    await expect(bar).toBeVisible();
    await expect(bar).toHaveAttribute("aria-expanded", "false");
    await expect(bar).toContainText("熱度格");
    expect((await bar.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByRole("group", { name: "年份" })).toBeHidden();
    // 順序：篩選列 < 地圖 < 結論句 < 四個數字 < 熱點排行
    const tops = await page.evaluate(() => {
      const y = (el: Element | null) => el?.getBoundingClientRect().top ?? -1;
      const root = document.querySelector("[data-acc]")!;
      return {
        map: y(root.querySelector("figure svg")),
        sentence: y(root.querySelector("p.font-serif")),
        stats: y(root.querySelector("dl")),
        rank: y([...root.querySelectorAll("p")].find((p) => p.textContent?.startsWith("熱點排行")) ?? null),
      };
    });
    expect(tops.map).toBeLessThan(tops.sentence);
    expect(tops.sentence).toBeLessThan(tops.stats);
    expect(tops.stats).toBeLessThan(tops.rank);
    // 點開
    await bar.click();
    await expect(bar).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("group", { name: "年份" })).toBeVisible();
    await expect(page.getByRole("group", { name: "地圖呈現" })).toBeVisible();
    await page.getByRole("group", { name: "年份" }).getByRole("button", { name: "2025", exact: true }).click();
    await expect(bar).toContainText("2025");
    await page.getByRole("group", { name: "地圖呈現" }).getByRole("button", { name: "依行政區" }).click();
    await expect(bar).toContainText("依行政區");
  });

  test("桌機（1280）：沒有篩選鈕、篩選列全部展開，順序照舊（結論句 → 數字 → 地圖選項 → 地圖）", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/tools/kaohsiung-accidents", { waitUntil: "networkidle" });
    await expect(page.locator("figure svg rect").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^篩選/ })).toBeHidden();
    await expect(page.getByRole("group", { name: "年份" })).toBeVisible();
    await expect(page.getByRole("group", { name: "地圖呈現" })).toBeVisible();
    const tops = await page.evaluate(() => {
      const y = (el: Element | null) => el?.getBoundingClientRect().top ?? -1;
      const root = document.querySelector("[data-acc]")!;
      return { sentence: y(root.querySelector("p.font-serif")), stats: y(root.querySelector("dl")), opts: y(document.getElementById("acc-map-opts")), map: y(root.querySelector("figure svg")) };
    });
    expect(tops.sentence).toBeLessThan(tops.stats);
    expect(tops.stats).toBeLessThan(tops.opts);
    expect(tops.opts).toBeLessThan(tops.map);
  });
});

test.describe("飛行紀錄海報：機場代碼避讓", () => {
  // 台北松山與桃園、高雄、台中、台南、嘉義…擠在一小塊；加上東京、大阪讓地圖範圍夠大
  const ROUTES = "TPE-NRT\nTSA-HND\nTPE-KHH\nTSA-RMQ\nTPE-TNN\nTSA-CYI\nTPE-KIX\nKHH-TNN\nRMQ-CYI\nTPE-MZG\nTSA-KNH\nTPE-HUN";

  async function overlaps(page: Page) {
    return page.evaluate(() => {
      const svg = document.querySelector("svg[role=img]")!;
      const box = (e: Element) => e.getBoundingClientRect();
      const texts = [...svg.querySelectorAll("[data-labels=screen] text")].map(box);
      const dots = [...svg.querySelectorAll("circle")].map(box);
      const hit = (a: DOMRect, b: DOMRect, shrink = 0.5) => a.left + shrink < b.right && a.right - shrink > b.left && a.top + shrink < b.bottom && a.bottom - shrink > b.top;
      let tt = 0;
      let td = 0;
      for (let i = 0; i < texts.length; i++) {
        for (let j = i + 1; j < texts.length; j++) if (hit(texts[i], texts[j])) tt++;
        for (const d of dots) if (hit(texts[i], d)) td++;
      }
      return { labels: texts.length, dots: dots.length, tt, td };
    });
  }

  for (const vp of [
    { w: 1280, h: 800 },
    { w: 390, h: 844 },
    { w: 320, h: 568 },
  ]) {
    test(`${vp.w}px：標出來的代碼彼此不重疊、不壓到點，主要機場一定標、字級不小於約 10px`, async ({ page }) => {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await page.goto("/tools/flight-poster", { waitUntil: "networkidle" });
      await expect(page.getByRole("img", { name: /MY FLIGHTS/ })).toBeVisible({ timeout: 20_000 });
      await page.locator("#poster-routes").fill(ROUTES);
      await expect(page.getByRole("img", { name: /MY FLIGHTS/ })).toHaveAttribute("aria-label", /\d+ 個機場/);
      await page.waitForTimeout(300);
      const r = await overlaps(page);
      expect(r.labels).toBeGreaterThanOrEqual(3);
      expect(r.tt).toBe(0);
      expect(r.td).toBe(0);
      // TPE 飛最多段：一定有標
      await expect(page.locator("svg[role=img] [data-labels=screen] text", { hasText: "TPE" })).toHaveCount(1);
      // 螢幕上實際的字高（getBoundingClientRect 的高）換算成字級 ≥ 約 10px（CSS px）
      const fs = await page.evaluate(() => {
        const t = document.querySelector("svg[role=img] [data-labels=screen] text") as SVGTextElement;
        const svg = document.querySelector("svg[role=img]") as SVGSVGElement;
        return parseFloat(t.getAttribute("font-size")!) * (svg.getBoundingClientRect().width / 1200);
      });
      expect(fs).toBeGreaterThanOrEqual(9.5);
    });
  }

  test("下載的 SVG 是固定字級那一份：沒有螢幕預覽的標籤、也沒有 display=none", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tools/flight-poster", { waitUntil: "networkidle" });
    await page.locator("#poster-routes").fill(ROUTES);
    await expect(page.getByRole("img", { name: /MY FLIGHTS/ })).toHaveAttribute("aria-label", /\d+ 個機場/);
    await page.waitForTimeout(300);
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "下載 SVG" }).click()]);
    const fs = await import("node:fs/promises");
    const svg = await fs.readFile((await dl.path())!, "utf8");
    expect(svg).not.toContain('data-labels="screen"');
    expect(svg).toContain('data-labels="print"');
    expect(svg).not.toMatch(/data-labels="print"[^>]*display="none"/);
    expect(svg).toMatch(/font-size="15"[^>]*>TPE</);
  });
});

test.describe("axe：四張地圖頁（手機）WCAG A／AA 0 違規", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const m of [...MAPS, { name: "飛行紀錄海報", path: "/tools/flight-poster", map: "svg[role=img]" }]) {
      test(`${m.name} ${theme} 390×844`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
        await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(m.path, { waitUntil: "networkidle" });
        await expect(page.locator(m.map).first()).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        // 事故地圖：把篩選抽屜也展開再掃
        const bar = page.getByRole("button", { name: /^篩選/ });
        if (await bar.isVisible().catch(() => false)) await bar.click();
        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .exclude("canvas")
          .analyze();
        const msgs = result.violations.map((v) => `${v.id}（${v.impact}）× ${v.nodes.length}：${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
        expect(msgs).toEqual([]);
      });
    }
  }
});
