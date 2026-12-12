import { expect, test, type Page } from "@playwright/test";
import { gotoIsland, gotoReady } from "./helpers";

// 2026-12-07 首頁改版第二批 #4：四個分頁（歷程／技能／開発活動／足跡）搬到 /about；首頁 #about 只留精簡版
// （照片、三句話、狀態卡、雷達入口＋「完整介紹 →」）。/about 沒有 data-hydrated，用 gotoIsland 等分頁按鈕被 React 接管
const gotoAbout = (page: Page, path = "/about") => gotoIsland(page, path, "#about [role=tab]");

test("首頁自介是精簡版：沒有分頁，有狀態卡、雷達入口、「完整介紹」連到 /about", async ({ page }) => {
  await gotoReady(page, "/");
  await expect(page.locator("#about [role=tab]")).toHaveCount(0);
  await expect(page.locator("#about")).toContainText("現況");
  // 雷達入口（RadarBadge）只在雷達有資料時才出現，測試站沒有，所以不斷言
  const full = page.locator('#about a[href="/about"]');
  await expect(full).toBeVisible();
  await full.click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator("#about [role=tab]")).toHaveCount(4);
});

test("/about、/projects（含英文版）不再轉址回首頁；舊的 /#about、/#portfolio 錨點首頁還在", async ({ request, page }) => {
  for (const p of ["/about", "/en/about", "/projects", "/en/projects"]) {
    const res = await request.get(p, { maxRedirects: 0 });
    expect(res.status(), p).toBe(200);
  }
  await page.goto("/");
  await expect(page.locator("#about")).toHaveCount(1);
  await expect(page.locator("#portfolio")).toHaveCount(1);
});

// About 的分頁（2026-11-05：歷程／技能／活動／足跡原本一路往下排，改成分頁讓首頁短一點）
// 2026-12-13 A3：預設分頁改回「歷程」（麻糬：預設開発活動只有一張圖，只捲不點的人錯過其餘三區）；順序不變：歷程／技能／開発活動／足跡
test("About 分頁：預設顯示歷程，點擊／方向鍵可以切換，收起來的內容仍在 HTML 裡", async ({ page }) => {
  await gotoAbout(page);
  const tabs = page.locator("#about [role=tab]");
  await expect(tabs).toHaveCount(4);
  await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
  await expect(tabs.nth(0)).toContainText("歷程");

  // 沒選中的面板內容還是在 HTML 裡（搜尋引擎讀得到、Ctrl+F 找得到），只是先藏起來
  const skillsPanel = page.locator("#about [role=tabpanel]").nth(1);
  await expect(skillsPanel).toBeHidden();
  await expect(skillsPanel).toContainText("FastAPI");

  await page.getByRole("tab", { name: /Skills/ }).click();
  await expect(skillsPanel).toBeVisible();
  await expect(page.getByRole("tab", { name: /Skills/ })).toHaveAttribute("aria-selected", "true");

  // ARIA tabs：→ 換到下一頁（開発活動），焦點跟著移過去
  await page.keyboard.press("ArrowRight");
  const activity = page.getByRole("tab", { name: /Activity/ });
  await expect(activity).toHaveAttribute("aria-selected", "true");
  await expect(activity).toBeFocused();
  await expect(skillsPanel).toBeHidden();
});

// A3：歷程最新一項（2026）手機上預設展開；A7：分頁列捲動後黏在頁首下面
test("About 歷程：最新一項預設展開；分頁列 sticky，捲到下面還在畫面上", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await gotoAbout(page);
  const cards = page.locator("#about [role=button][aria-expanded]");
  await expect(cards.last()).toHaveAttribute("aria-expanded", "true");
  await expect(cards.first()).toHaveAttribute("aria-expanded", "false");
  // 黏在分頁區（Tabs 外層）裡：捲到歷程面板中間（分頁區捲完之後就跟著離開）
  await page.evaluate(() => window.scrollTo(0, document.querySelector("#about [role=tabpanel]:not([hidden])")!.getBoundingClientRect().top + scrollY + 150));
  const box = await page.locator("#about [role=tablist]").boundingBox();
  // 手機分頁列被頁首（56px）擋住不會有 y < 56；沒黏的話捲到底會在畫面外
  expect(box && box.y >= 50 && box.y < 120).toBe(true);
  await context.close();
});

// A1／A2：關於頁本體有精選作品與「找我」，不用開選單
test("About：精選作品 3 張（連到作品頁、雷達不露位置）、找我區塊有 Email 與社群", async ({ page }) => {
  await gotoAbout(page);
  const featured = page.locator("section[aria-labelledby=about-featured]");
  await expect(featured.locator("a")).toHaveCount(3);
  for (const slug of ["fr24-receiver", "election-map", "kbs0830-web"]) await expect(featured.locator(`a[href="/projects/${slug}"]`)).toHaveCount(1);
  await expect(featured).not.toContainText(/高雄|座標|經緯度/);
  const contact = page.locator("section[aria-labelledby=about-contact]");
  await expect(contact.locator('a[href^="mailto:"]')).toHaveCount(1);
  for (const host of ["github.com", "linkedin.com", "instagram.com"]) await expect(contact.locator(`a[href*="${host}"]`)).toHaveCount(1);
  await expect(contact.locator('a[href*="facebook.com"]')).toHaveCount(0);
});

// C3：技能分頁先露出約 10 項核心（熟練），其他收在「其餘技能」；C4：生活連結（飛行、住宿、雷達、直播）只在「足跡」分頁，不在首頁常駐
test("About 技能：先看 10 項核心，「其餘技能」展開才有其餘分類（不重複核心）；技能 chip 連到 /projects?tag=", async ({ page }) => {
  await gotoAbout(page);
  await page.getByRole("tab", { name: /Skills/ }).click();
  const panel = page.locator("#about [role=tabpanel]").nth(1);
  const all = panel.locator("details.disclosure").first();
  await expect(all).not.toHaveAttribute("open", "");
  // 展開前看得到的技能 chip：核心 10 項
  const core = panel.locator("div.flex.flex-wrap").first().locator("a, span.inline-flex"); // 展開區在後面，.first() 是核心那排
  expect(await core.count()).toBe(10);
  await expect(core.first()).toBeVisible();
  await all.locator(":scope > summary").click();
  await expect(all).toHaveAttribute("open", "");
  // 展開後看得到各技能分類（每類一個 <details>，第一類預設開；Gunicorn 這種在後面的分類是收著的）
  const groups = all.locator("details.disclosure");
  expect(await groups.count()).toBeGreaterThanOrEqual(3);
  await expect(groups.first().locator(":scope > summary")).toBeVisible();
  await expect(all.locator("a[data-filter-tag]").locator("visible=true").first()).toBeVisible();
  // 有作品用到的技能 chip 連到作品頁並帶篩選（作品搬到 /projects 之後；原本是 #portfolio 錨點）
  await expect(core.first()).toHaveAttribute("href", /^\/projects\?tag=/);
});

test("生活連結（飛行紀錄、住宿紀錄、自家雷達、YouTube 直播）收在「足跡」分頁，預設分頁看不到", async ({ page }) => {
  await gotoAbout(page);
  const links = ["/flights", "/hotels", "/radar"];
  const footprint = page.locator("#about [role=tabpanel]").nth(3);
  for (const href of links) {
    await expect(footprint.locator(`a[href="${href}"]`)).toHaveCount(1);
    await expect(page.locator(`#about a[href="${href}"]`)).toHaveCount(1); // 整個自介區只有足跡那一份
    await expect(page.locator(`#about a[href="${href}"]`)).toBeHidden();
  }
  await page.getByRole("tab", { name: /Footprint/ }).click();
  for (const href of links) await expect(footprint.locator(`a[href="${href}"]`)).toBeVisible();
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
    await gotoAbout(page);
    await page.getByRole("tab", { name: /Timeline/ }).click(); // 預設分頁是開発活動（2026-12-07 C3）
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

// C2（2026-12-07）：中文自介只放中文——歷程（2024 那兩項原本像重複）、介紹、足跡都不再中英並列；英文版照舊全英文
// 第二批起完整自介在 /about、/en/about；首頁（/、/en）的精簡版也要守同一條
test("中文自介沒有中英並列的英文內文；英文自介有英文、沒有漢字", async ({ page }) => {
  await page.goto("/about");
  const zh = (await page.locator("#about").textContent()) ?? "";
  for (const s of ["Enrolled at", "Graduated", "Joined FRC", "Student developer between", "Still building", "Japan", "Planning"]) expect(zh, s).not.toContain(s);
  expect(zh).toContain("高工畢業");
  expect(zh).toContain("日本");

  await page.goto("/en/about");
  const en = (await page.locator("#about").textContent()) ?? "";
  expect(en).toContain("Graduated");
  expect(en).not.toMatch(/[一-鿿]/);

  // 首頁精簡版：中文頁沒有英文內文、英文頁沒有漢字
  await page.goto("/");
  const zhHome = (await page.locator("#about").textContent()) ?? "";
  for (const s of ["Student developer between", "Still building"]) expect(zhHome, s).not.toContain(s);
  await page.goto("/en");
  expect((await page.locator("#about").textContent()) ?? "").not.toMatch(/[一-鿿]/);
});
