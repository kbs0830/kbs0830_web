import { test, expect } from "@playwright/test";
import { gotoReady } from "./helpers";

test("NavBar 從透明變成半透明背景（捲動 0～60px 慢慢出現，TODO F7）", async ({ page }) => {
  await gotoReady(page, "/");
  // 底色、模糊、細線畫在 header::before：用它的 opacity 看（0＝透明，1＝全出現）。
  // 支援 animation-timeline: scroll() 的瀏覽器純 CSS 跟著捲動；不支援的退回 JS（捲過 60px 加 .is-solid）
  const opacity = () => page.evaluate(() => Number(getComputedStyle(document.querySelector("header.nav-fade")!, "::before").opacity));

  // gotoReady 已經等過 hydration，scroll 監聽一定掛好了
  await expect.poll(opacity).toBe(0);

  await page.evaluate(() => window.scrollTo(0, 400));
  await expect.poll(opacity).toBeGreaterThan(0.9);
});

test("NavBar 桌機版連結可以錨點跳轉到對應 section", async ({ page }) => {
  await gotoReady(page, "/");
  // 手機版抽屜選單的連結永遠在 DOM 裡（只是 height:0 收合），桌機視窗下用 .first()
  // 精準抓桌機版那份（JSX 順序上桌機 <ul> 排在抽屜前面）。
  await page.locator("header a", { hasText: "連絡先" }).first().click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(page.locator("#contact")).toBeInViewport();
});

test.describe("手機選單（TODO F4）", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("有常用頁面；Esc、點外面、捲動都會收起", async ({ page }) => {
    await gotoReady(page, "/");
    const menuButton = page.getByRole("button", { name: "選單" });

    await menuButton.click();
    await expect(menuButton).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("header").getByRole("link", { name: /^記事/ }).first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
    await expect(menuButton).toBeFocused();

    await menuButton.click();
    // 點選單外面：左下角的頁邊留白（x=5 不在任何連結上）。原本點 (200, 700)＝Hero 中間，
    // 2026-12-08 Hero 變矮後那裡是作品卡片，點下去會換頁
    await page.mouse.click(5, 830);
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");

    await menuButton.click();
    await page.evaluate(() => window.scrollBy(0, 300));
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  });
});

test.describe("手機版：重點顯示、其他收進右上角選單（2026-11-24）", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  // 2026-12-08 首頁大改版第二輪：手機的旗艦是雷達站（使用者：「手機版呃我覺得旗艦放雷達」），下面 3 列（本站、選舉地圖、機器人）；完整作品在 /projects
  test("首頁作品：手機旗艦是雷達站＋3 列精簡作品列，「看全部」連到 /projects，那頁全部攤開", async ({ page }) => {
    await gotoReady(page, "/");
    const flagship = page.locator("#portfolio a[data-track^='home-flagship-']:visible");
    await expect(flagship).toHaveCount(1);
    await expect(flagship).toHaveAttribute("aria-label", /FR24|雷達/);
    const rows = page.locator("#portfolio a[data-track^='home-work-']:visible");
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toContainText("個人網站");
    for (const r of await rows.all()) expect((await r.boundingBox())!.height, "整列可點、≥ 64px").toBeGreaterThanOrEqual(64);
    await expect(page.getByRole("button", { name: /顯示全部/ })).toHaveCount(0);

    await page.locator("#portfolio").getByRole("link", { name: /看全部 \d+ 件作品/ }).click();
    await expect(page).toHaveURL(/\/projects$/);
    const all = page.locator("#portfolio a[aria-label^='查看']:visible");
    expect(await all.count()).toBeGreaterThan(10); // 沒有收合：個人專案＋課程專題都在
    await expect(page.getByRole("button", { name: /顯示全部/ })).toHaveCount(0);
  });

  test("手機頁尾不列頁面；首頁選單裡有全站目錄", async ({ page }) => {
    await gotoReady(page, "/");
    await expect(page.getByRole("navigation", { name: "網站頁面" })).toBeHidden();
    await page.getByRole("button", { name: "選單" }).click();
    await expect(page.locator("header").getByRole("link", { name: "機場時刻表" })).toBeVisible();
    await expect(page.locator("header").getByRole("link", { name: "小工具" })).toBeVisible();
  });

  test("子頁面右上角也有選單，點連結會換頁", async ({ page }) => {
    // 子頁面沒有 data-hydrated：點到選單真的打開為止
    await page.goto("/blog");
    const menu = page.getByRole("button", { name: "選單" });
    await expect(async () => {
      if ((await menu.getAttribute("aria-expanded")) !== "true") await menu.click();
      await expect(menu).toHaveAttribute("aria-expanded", "true", { timeout: 500 });
    }).toPass();
    await page.getByRole("link", { name: "飛行紀錄" }).click();
    await expect(page).toHaveURL(/\/flights$/);
  });
});

test.describe("手機版不能比螢幕寬（2026-11-24：360px 實測被撐到 401px，選單按鈕被擠出畫面）", () => {
  test.use({ viewport: { width: 360, height: 640 } });
  for (const path of ["/", "/blog/task-scheduler-72-hours", "/projects/foodlens-advisor", "/tools/ai-crawlers", "/flights", "/admin/reports?p=week"]) {
    test(`${path} 沒有左右捲動`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    });
  }
});

test.describe("桌機右上角選單（2026-11-29：「電腦版右上角做一個像手機版的列表，功能很多都很難找」）", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("首頁：打開看得到全站目錄跟分組的小工具，Esc 收起", async ({ page }) => {
    await gotoReady(page, "/");
    const menu = page.locator("header").getByRole("button", { name: "選單" });
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    const header = page.locator("header");
    await expect(header.getByRole("link", { name: /^機體図鑑/ })).toBeVisible();
    // 2026-12-03 包 B：小工具跟 /tools 同一套 6 組，總覽入口拆掉、成員直接列；「旅 · Travel」欄改名「旅行紀錄」
    // 選單裡手機版（收合的小工具）跟桌機版各一份，只看畫面上那份
    await expect(header.locator("p:visible", { hasText: "旅行紀錄 · Travel log" })).toHaveCount(1);
    await expect(header.locator("p:visible", { hasText: /^飛機與機場$/ })).toHaveCount(1);
    await expect(header.getByRole("link", { name: "METAR・Squawk 解讀", exact: true })).toBeVisible();
    await expect(header.getByRole("link", { name: "機場與航班", exact: true })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toBeFocused();
  });

  test("子頁面：選單裡的小工具點了會換頁", async ({ page }) => {
    await page.goto("/now");
    const menu = page.getByRole("button", { name: "選單" });
    const link = page.getByRole("link", { name: "台灣選舉地圖", exact: true });
    // 子頁面沒有 data-hydrated：等 React 接手這顆按鈕（hydration 後 DOM 節點會掛 __reactProps$…）才點。
    // 2026-11-30：原本是「沒打開就再點一次」的迴圈，整套 E2E 一起跑（機器忙）時 5 次失敗 3 次——hydration 前點的那下
    // 會被 React 接手後補放，迴圈又點一次，選單開了又關，連結變 inert 點不到（Playwright log：element is inert）
    await page.waitForFunction(() => {
      const b = document.querySelector('button[aria-label="選單"]');
      return !!b && Object.keys(b).some((k) => k.startsWith("__reactProps"));
    });
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    // 展開動畫（Collapse）還沒播完時連結被裁在框裡，Playwright 會先捲頁面去找它 → 捲超過 40px 選單就收起（menu-dismiss 的規則）。
    // 機器忙時動畫掉幀、拖得更久，所以只有整套一起跑才會撞到：等連結整個進到畫面再點
    // 2026-12-13 工具升格到 51 個、依旅程階段分 7 組後，720px 高的視窗裡選舉地圖在選單面板（max-h＋overflow-y-auto）的可捲範圍下面：
    // 先在面板裡捲到它（捲到面板中間：貼底的話面板下緣離視窗底只差幾 px，會被裁掉一點；頁面本身不用捲，選單不會因為捲動收起）
    // 2026-12-14：scrollIntoView 在展開動畫中途呼叫時，外層 overflow-hidden 的框還沒長到面板高度，瀏覽器改去捲頁面 → 超過 40px 選單收起、連結變 inert。
    // CPU ×4 降速可穩定重現（動畫拖長）。改成：先等外框長到跟面板一樣高（動畫真的播完），再直接設面板自己的 scrollTop，完全不碰頁面捲動
    await link.evaluate(async (el: HTMLElement) => {
      const panel = el.closest<HTMLElement>(".overflow-y-auto")!;
      const frame = panel.parentElement!;
      while (frame.clientHeight < panel.offsetHeight - 1 || panel.offsetHeight === 0) await new Promise((r) => requestAnimationFrame(r));
      const top = el.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop;
      panel.scrollTop = top - (panel.clientHeight - el.offsetHeight) / 2;
    });
    await expect(link).toBeInViewport({ ratio: 1 });
    await link.click();
    await expect(page).toHaveURL(/\/tools\/election-map$/);
  });
});

// 2026-12-07 C5：手機頂端列直接露出語言切換（繁 / JP / EN）。頂端列很擠（logo＋語言＋搜尋＋主題＋選單），
// 第一批加上去時「登入」被擠成兩行、320px 的選單鈕被推出畫面——所以量每個元素的位置，不只看有沒有橫向捲動（header 是 fixed，超出去不算進 scrollWidth）。
// 第二批 #2：登入移進選單（頂端列沒有登入膠囊了），這裡改成確認頂端列「沒有」登入、選單裡有
test.describe("手機頂端列：語言切換不擠壓其他元素", () => {
  for (const width of [390, 375, 360]) {
    for (const path of ["/", "/en", "/ja"]) {
      test(`${width}px ${path}：三個語言碼都看得到、目前語言是強調色、頂端列沒有登入、選單鈕在畫面內`, async ({ browser }) => {
        const context = await browser.newContext({ viewport: { width, height: 700 }, isMobile: true, hasTouch: true });
        const page = await context.newPage();
        await gotoReady(page, path);
        const bar = page.locator("header nav > div.sm\\:hidden");
        const codes = bar.locator("span.inline-flex").first();
        await expect(codes).toBeVisible();
        await expect(codes).toContainText("繁");
        await expect(codes).toContainText("JP");
        await expect(codes).toContainText("EN");
        const current = path === "/en" ? "EN" : path === "/ja" ? "JP" : "繁";
        await expect(codes.locator("[aria-current] > [aria-hidden]")).toHaveText(current);
        await expect(codes.locator("[aria-current] > .sr-only")).toContainText(current); // 讀屏念得到的名稱含短碼＋全名
        const m = await page.evaluate(() => {
          const nav = document.querySelector("header nav")!;
          const logo = nav.querySelector("a")!.getBoundingClientRect();
          const bar = nav.querySelector("div.sm\\:hidden")!;
          const kids = [...bar.children].map((e) => e.getBoundingClientRect());
          const menu = kids.at(-1)!;
          // 可點範圍：三個語言碼至少 24px 寬
          const links = [...bar.querySelectorAll("[aria-current], a[hreflang]")].map((e) => {
            const r = e.getBoundingClientRect();
            const before = getComputedStyle(e, "::before");
            return { left: r.left + parseFloat(before.left), right: r.right - parseFloat(before.right) }; // ::before 的可點範圍（left／right 是往外擴的負值）
          });
          return { logoRight: logo.right, firstLeft: kids[0].left, menuRight: menu.right, vw: innerWidth, hasLogin: [...document.querySelectorAll('header nav a[href="/login"]')].some((a) => a.checkVisibility()), hit: links.map((l) => l.right - l.left), gaps: links.slice(1).map((l, i) => l.left - links[i].right), sw: document.documentElement.scrollWidth };
        });
        expect(m.firstLeft - m.logoRight, "logo 跟語言碼之間至少留 4px").toBeGreaterThanOrEqual(4);
        // 選單鈕的框是 44px、左右各有 6px 負 margin：版面上的右緣 = rect.right - 6，不能超出左右各 24px 的內距（360px 時曾經超出 16px）
        expect(m.menuRight - 6, "選單鈕沒有超出頁面內距").toBeLessThanOrEqual(m.vw - 24 + 1);
        expect(m.hasLogin, "頂端列沒有看得到的登入連結（移進選單）").toBe(false);
        for (const h of m.hit) expect(h, "語言碼可點寬度 ≥ 24px").toBeGreaterThanOrEqual(24);
        expect(m.gaps, "三個語言碼有 2 個間隔").toHaveLength(2);
        for (const g of m.gaps) expect(g, "相鄰語言碼的可點範圍不重疊（「/」上不疊在一起）").toBeGreaterThanOrEqual(0);
        expect(m.sw).toBeLessThanOrEqual(width);
        await context.close();
      });
    }
  }

  test("320px：放不下就不擠，頂端列沒有語言切換、選單鈕還在畫面內，選單裡仍切得到語言", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    await gotoReady(page, "/");
    const m = await page.evaluate(() => {
      const bar = document.querySelector("header nav div.sm\\:hidden")!;
      const kids = [...bar.children];
      return { menuRight: kids.at(-1)!.getBoundingClientRect().right, langShown: getComputedStyle(kids[0]).display !== "none" };
    });
    expect(m.langShown).toBe(false);
    expect(m.menuRight - 6).toBeLessThanOrEqual(320 - 24 + 1);
    await page.getByRole("button", { name: "選單" }).click();
    await expect(page.locator("header").getByRole("link", { name: "English", exact: true })).toBeVisible();
    await context.close();
  });

  test("點頂端列的 EN 切到英文首頁", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    await gotoReady(page, "/");
    await page.locator("header nav div.sm\\:hidden").getByRole("link", { name: /English/ }).tap();
    await expect(page).toHaveURL(/\/en$/);
    await context.close();
  });
});
