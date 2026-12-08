import { expect, test, type Page } from "@playwright/test";
import { gotoReady, gotoIsland } from "./helpers";

// 首頁改版第二批（2026-12-07）：精選作品、精簡自介、縮短的聯絡區，頁面比以前短很多。這支擋「之後又被撐長」。
// 量法：content-visibility:auto 的區塊沒畫過時高度只是估計，所以先整頁捲過一遍、回到頂端再量（跟 scripts 量測同一個做法）

async function scrollThrough(page: Page) {
  await page.evaluate(async () => {
    const step = Math.round(innerHeight * 0.6);
    for (let y = 0; y < document.documentElement.scrollHeight + step; y += step) {
      scrollTo({ top: y, behavior: "instant" });
      await new Promise((r) => setTimeout(r, 80));
    }
    scrollTo({ top: 0, behavior: "instant" });
    await new Promise((r) => setTimeout(r, 300));
  });
}

const heights = (page: Page) =>
  page.evaluate(() => {
    const h = (sel: string) => Math.round(document.querySelector(sel)?.getBoundingClientRect().height ?? -1);
    return { top: h("#top"), portfolio: h("#portfolio"), tools: h("#tools"), about: h("#about"), contact: h("#contact"), doc: document.documentElement.scrollHeight };
  });

test.describe("桌機 1440×900", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("Hero 約 800–850px、第一屏底部露出精選作品的標題；各區塊高度在目標範圍內", async ({ page }) => {
    await gotoReady(page, "/");
    // 第一屏：下一區（精選作品）的小標在畫面裡
    // 量區塊頂端（小標在 Reveal 裡，進場動畫期間會往下偏 20px，量它不準）：區塊頂端 + 上方留白 64px 的小標，要在 900 以內
    const sectionTop = await page.locator("#portfolio").evaluate((el) => el.getBoundingClientRect().top);
    expect(sectionTop + 64, "精選作品的小標露在第一屏").toBeLessThan(900);
    await scrollThrough(page);
    const m = await heights(page);
    expect(m.top).toBeGreaterThanOrEqual(780);
    expect(m.top).toBeLessThanOrEqual(860);
    expect(m.portfolio, "作品（旗艦＋3 列）").toBeLessThanOrEqual(1150);
    expect(m.about, "精簡自介").toBeLessThanOrEqual(950);
    expect(m.contact, "聯絡區（原本一整屏 900）").toBeLessThanOrEqual(600);
    expect(m.doc, "整頁（原本 7,437）").toBeLessThanOrEqual(4800);
  });

  // 2026-12-08 首頁大改版第二輪：桌機 Hero 靠左、按鈕下面一行即時證據列（稼働中・上次部署／雷達今天幾架／作品・工具・文章數）
  test("Hero 靠左、即時證據列：數字從資料算、串流完沒有「—」、一行高；h1 不變", async ({ page }) => {
    await gotoReady(page, "/");
    await expect(page.locator("h1")).toHaveText("PINGWEI LI");
    // 靠左：h1 左緣跟導覽列 logo 對齊（同一條格線）
    const h1x = (await page.locator("h1").boundingBox())!.x;
    const logoX = (await page.locator("header nav > a").first().boundingBox())!.x;
    expect(Math.abs(h1x - logoX), "h1 跟 logo 左緣對齊").toBeLessThan(4);
    const strip = page.locator("#top [role=group][aria-label='即時狀態']");
    await expect(strip).toBeVisible();
    await expect(strip).toContainText("稼働中");
    await expect(strip).not.toContainText("—"); // Suspense 的 fallback 已經換成真的資料
    const text = (await strip.textContent()) ?? "";
    const tools = Number(/(\d+) 工具/.exec(text)?.[1]);
    expect(tools).toBeGreaterThan(20);
    expect(text).toMatch(/\d+ 作品/);
    expect(text).toMatch(/\d+ 篇/);
    // 數字跟「全部 N 個 →」（03 Tools 標題旁）是同一份資料
    await expect(page.locator("#tools").getByRole("link", { name: `全部 ${tools} 個 →` })).toBeVisible();
    // 每一格都是連結、有 data-track
    for (const t of ["hero-proof-status", "hero-proof-radar", "hero-proof-projects", "hero-proof-tools", "hero-proof-blog"]) await expect(strip.locator(`a[data-track='${t}']`)).toHaveCount(1);
    // 固定一行（h-6＋上內距 20px＋細線），不會因為數字長短換行
    expect((await strip.boundingBox())!.height).toBeLessThanOrEqual(46);
    // 舊的熱門工具列已經拿掉
    await expect(page.locator("#top a[data-track^='hero-tool']")).toHaveCount(0);

    await page.goto("/en");
    const en = page.locator("#top [role=group][aria-label='Live proof']");
    await expect(en).toContainText(/\d+ projects/);
    await expect(en).toContainText(/\d+ tools/);
    await expect(en).toContainText(/\d+ notes/);
    await page.goto("/ja");
    await expect(page.locator("#top [role=group][aria-label='稼働状況']")).toContainText(/\d+ ツール/);
  });

  test("作品：桌機旗艦是本站（封面＋改前→改後數字）、下面 3 列（雷達、選舉地圖、機器人）；「看全部」連到 /projects", async ({ page }) => {
    await gotoReady(page, "/");
    const flagship = page.locator("#portfolio a[data-track^='home-flagship-']:visible");
    await expect(flagship).toHaveCount(1);
    await expect(flagship).toHaveAttribute("data-track", "home-flagship-kbs0830-web");
    const card = flagship.locator("..");
    await expect(card.locator("img")).toBeVisible();
    await expect(card).toContainText("→");
    await expect(card).toContainText(/秒/);
    const rows = page.locator("#portfolio a[data-track^='home-work-']:visible");
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toHaveAttribute("data-track", "home-work-fr24-receiver");
    // 作品列的縮圖不是空的（2026-12-08 修：舊版機器人那張示意圖縮在直式框中間、上下一大片空白）
    for (const r of await rows.all()) {
      const box = (await r.locator("span[aria-hidden]").first().boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(48);
      expect(Math.abs(box.width - box.height)).toBeLessThan(1);
    }
    await expect(page.locator("#portfolio").getByRole("link", { name: /看全部 \d+ 件作品/ })).toHaveAttribute("href", "/projects");
    await page.goto("/en");
    await expect(page.locator("#portfolio a[data-track^='home-work-']:visible")).toHaveCount(3);
    await expect(page.locator("#portfolio").getByRole("link", { name: /All \d+ projects/ })).toHaveAttribute("href", "/en/projects");
  });
});

test.describe("手機 390×844", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  // 2026-12-08 第二輪：手機 Hero 收緊（沒有最小高度、拿掉天氣那一行、不放證據列），第一屏底部看得到 01 WORK 跟作品標題；整頁目標 3.5～4 屏
  test("第一屏底部露出 01 WORK 跟作品標題；沒有證據列、天氣列；整頁 ≤ 4 屏；沒有橫向捲動", async ({ page }) => {
    await gotoReady(page, "/");
    const headingTop = await page.locator("#portfolio h2").evaluate((el) => el.getBoundingClientRect().top);
    expect(headingTop + 30, "作品區的大標題露在第一屏").toBeLessThan(844);
    await expect(page.locator("#top [role=group][aria-label='即時狀態']")).toBeHidden();
    await expect(page.locator("#top p[title*='高雄現在的天空']")).toBeHidden();
    await scrollThrough(page);
    const m = await heights(page);
    expect(m.portfolio, "作品").toBeLessThanOrEqual(1000);
    expect(m.about, "精簡自介").toBeLessThanOrEqual(900);
    expect(m.contact).toBeLessThanOrEqual(560);
    expect(m.doc, "整頁 ≤ 4 屏（改前 4,337px＝5.1 屏）").toBeLessThanOrEqual(844 * 4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});

test("/projects：全部作品（個人＋課程）攤開，技能 ?tag= 篩得到；英文版沒有漢字", async ({ page }) => {
  await gotoIsland(page, "/projects?tag=Python", ".filter-scroll button[aria-pressed]");
  await expect(page.locator("h1")).toContainText("製作物");
  // ?tag=Python：只剩用到 Python 的作品，而且那顆標籤是選中的
  await expect(page.locator('.filter-scroll button[aria-pressed="true"]')).toContainText("Python");
  const filtered = await page.locator("#portfolio a[aria-label^='查看']").count();
  expect(filtered).toBeGreaterThan(0);
  await page.locator('.filter-scroll button[aria-pressed="true"]').click(); // 取消篩選
  await expect.poll(() => page.locator("#portfolio a[aria-label^='查看']").count()).toBeGreaterThan(filtered);

  await page.goto("/en/projects");
  await expect(page.locator("h1")).toHaveText("Projects");
  // 卡片上的日文裝飾名（lang="ja"，全站英文頁一直都有）不算
  const enText = await page.locator("main").evaluate((el) => {
    const c = el.cloneNode(true) as HTMLElement;
    c.querySelectorAll("[lang=ja]").forEach((n) => n.remove());
    return c.textContent ?? "";
  });
  expect(enText).not.toMatch(/[一-鿿]/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/projects$/);
  await expect(page.locator('link[rel="alternate"][hreflang="zh-Hant"]')).toHaveAttribute("href", /\/projects$/);
});

test("作品頁的技術標籤連到 /projects?tag=（不是回首頁）；返回連結回 /projects", async ({ page }) => {
  await page.goto("/projects/kbs0830-web");
  await expect(page.locator('a[href^="/projects?tag="]').first()).toBeVisible();
  await expect(page.getByRole("link", { name: /返回作品集/ })).toHaveAttribute("href", "/projects");
});

test("/about、/projects 在 sitemap、有 canonical", async ({ request, page }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const p of ["/projects", "/about", "/en/projects", "/en/about"]) expect(xml, p).toMatch(new RegExp(`<loc>[^<]*${p}</loc>`));
  await page.goto("/about");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/about$/);
});

test("頂端列沒有登入（桌機）；選單裡有", async ({ page }) => {
  await gotoReady(page, "/");
  // 選單收著時面板是 inert（看得到框但點不到）：只算不在 inert 裡的登入連結
  await expect(page.locator("header a[href='/login']:not([inert] a)")).toHaveCount(0);
  await page.locator("header nav > ul").getByRole("button", { name: "選單" }).click();
  await expect(page.locator("header nav a[href='/login']").first()).toBeVisible();
});
