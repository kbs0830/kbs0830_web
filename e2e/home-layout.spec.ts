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

// 進場淡入（.enter-up 的 Y 位移，最晚 0.45 秒開始、0.5 秒播完）播完再量位置。
// 不用 getAnimations().finished：Hero 裡有暫停中／捲動驅動的動畫，finished 永遠不會 resolve（第一版這樣寫，測試逾時）
const enterDone = (page: Page) => page.waitForTimeout(1200);

const heights = (page: Page) =>
  page.evaluate(() => {
    const h = (sel: string) => Math.round(document.querySelector(sel)?.getBoundingClientRect().height ?? -1);
    return { top: h("#top"), portfolio: h("#portfolio"), live: h("#live"), tools: h("#tools"), about: h("#about"), contact: h("#contact"), doc: document.documentElement.scrollHeight };
  });

/** 首頁看得到的區塊編號（「01 — Work」的 01），照畫面順序。SectionNo 兩個 span 只顯示一個：看 computed display，
 *  不用 innerText（content-visibility:auto 還沒畫的區塊 innerText 是空的） */
const eyebrows = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("main section p.font-mono")]
      .filter((p) => /^\s*\d{2}/.test(p.textContent ?? "") && / — /.test(p.textContent ?? ""))
      .map((p) => {
        const spans = [...p.querySelectorAll("span")].filter((s) => getComputedStyle(s).display !== "none");
        return ((spans.length ? spans[0].textContent : p.textContent) ?? "").trim().slice(0, 2);
      }),
  );

test.describe("桌機 1440×900", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  // 2026-12-14（使用者：「電腦版首頁第一面應該要滿版，要有面子！」）：桌機（lg 以上）Hero 撐滿一整個視窗高，第一屏不再露出下一區的標題
  // （原本 min(100svh, 52rem)＝832px、底部露出 01 Work）
  test("Hero 撐滿第一屏、作品區在第一屏以下；各區塊高度在目標範圍內", async ({ page }) => {
    await gotoReady(page, "/");
    const sectionTop = await page.locator("#portfolio").evaluate((el) => el.getBoundingClientRect().top);
    expect(sectionTop, "作品區在第一屏以下").toBeGreaterThanOrEqual(900);
    await scrollThrough(page);
    const m = await heights(page);
    expect(m.top, "Hero＝一整個視窗高").toBe(900);
    expect(m.portfolio, "作品（旗艦＋3 列）").toBeLessThanOrEqual(1150);
    expect(m.about, "精簡自介").toBeLessThanOrEqual(950);
    expect(m.contact, "聯絡區（原本一整屏 900）").toBeLessThanOrEqual(600);
    // 2026-12-14 加 02 Live（lg 以上，固定高）：上限跟著加 1,000。62rem＝992px（第三批）＋今日市場氣氛那條 8.5rem（第四批）＝70.5rem＝1,128px
    expect(m.live, "02 Live（固定高）").toBe(1128);
    expect(m.doc, "整頁（原本 7,437；加 02 Live 前 ≤ 4,800）").toBeLessThanOrEqual(5800);
  });

  // 2026-12-08 首頁大改版第二輪：桌機 Hero 靠左＋即時證據；2026-12-10 桌機改版（使用者選「右側即時面板＋滿版四角框架」）：
  // xl（≥1280）以上證據列換成 Hero 右欄的面板；導覽列滿版，logo／天氣在左邊 40px、選單／SCROLL 在右邊 40px（四個角一個框）
  test("Hero：h1 跟各區塊同一條左緣、四角框架、右欄即時面板（數字從資料算、串流完沒有「—」）", async ({ page }) => {
    await gotoReady(page, "/");
    await expect(page.locator("h1")).toHaveText("PINGWEI LI");
    await enterDone(page);
    const box = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
    // 內容欄：h1 左緣＝作品區標題左緣
    const h1 = await box("h1");
    expect(Math.abs(h1.x - (await box("#portfolio h2")).x), "h1 跟作品區標題左緣對齊").toBeLessThan(4);
    // 四角框架：logo、天氣貼左 40px，SCROLL 貼右 40px
    const logo = await box("header nav > a");
    expect(Math.abs(logo.x - 40), "logo 離左邊 40px").toBeLessThan(3);
    const sky = page.locator("#top p[title]");
    await expect(sky).toBeVisible();
    expect(Math.abs((await sky.boundingBox())!.x - logo.x), "左下天氣跟 logo 同一條左緣").toBeLessThan(3);
    const cue = await box("#top [data-scroll-cue]");
    expect(Math.abs(1440 - (cue.x + cue.width) - 40), "右下 SCROLL 離右邊 40px").toBeLessThan(3);
    // 證據列（md～xl 用）在這個寬度藏起來，換成右欄面板
    await expect(page.locator("#top [role=group][aria-label='即時狀態']")).toBeHidden();
    const panel = page.locator("#top [data-hero-panel]");
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAttribute("aria-label", "即時狀態 · Live");
    await expect(panel).toContainText("稼働中");
    // Suspense 的 fallback 已經換成真的資料（測試站沒有雷達：none；正式站：online／offline）
    await expect(panel.locator("a[data-track='hero-proof-radar']")).not.toHaveAttribute("data-radar-state", "pending");
    // 雷達格（2026-12-14 重新設計）：累積／今天兩欄＋24 根小時長條＋0～24 刻度；整格連到 /radar
    const radarCell = panel.locator("a[data-track='hero-proof-radar']");
    await expect(radarCell).toHaveAttribute("href", "/radar");
    await expect(radarCell).toContainText("累積收到");
    await expect(radarCell).toContainText("今天收到");
    expect(await radarCell.locator("[aria-hidden] > span").evaluateAll((els) => els.filter((e) => e.parentElement?.className.includes("items-end")).length), "24 根小時長條").toBe(24);
    const p = (await panel.boundingBox())!;
    expect(p.x, "面板在右欄、不壓到名字").toBeGreaterThan(h1.x + 600);
    expect(Math.abs(p.y - h1.y), "面板頂緣對齊 h1 頂緣").toBeLessThan(16);
    // 面板只放即時的兩格（作品／工具／文章數 2026-12-14 搬到第一屏底部的入口列）
    for (const t of ["hero-proof-status", "hero-proof-radar"]) await expect(panel.locator(`a[data-track='${t}']`)).toHaveCount(1);
    await expect(panel.locator("a[data-track='hero-proof-tools']")).toHaveCount(0);
    // 舊的熱門工具列已經拿掉
    await expect(page.locator("#top a[data-track^='hero-tool']")).toHaveCount(0);

    // 第一屏底部 6 格入口列（2026-12-14 八方討論共識 2）：整列在第一屏裡、在按鈕下面、不壓到左下天氣和右下 SCROLL
    const entries = page.locator("#top [data-hero-entries]");
    await expect(entries).toBeVisible();
    await expect(entries).toHaveAttribute("aria-label", "網站入口");
    const keys = ["projects", "tools", "blog", "radar", "ask", "api"];
    const hrefs = ["/projects", "/tools", "/blog", "/radar", "/ask", "/developers"];
    for (const [i, k] of keys.entries()) await expect(entries.locator(`a[data-track='hero-entry-${k}']`)).toHaveAttribute("href", hrefs[i]);
    const eb = (await entries.locator("ul").boundingBox())!; // nav 本身有 pb-24 讓位給天氣／SCROLL，量裡面那排格子
    expect(eb.y + eb.height, "入口列在第一屏裡").toBeLessThanOrEqual(900);
    const btnBottom = (await box("#top a[href='#contact']:visible")).y + 40;
    expect(eb.y, "入口列在按鈕下面").toBeGreaterThan(btnBottom);
    expect(eb.y + eb.height, "不壓到右下 SCROLL").toBeLessThanOrEqual(cue.y);
    expect(eb.y + eb.height, "不壓到左下天氣").toBeLessThanOrEqual((await sky.boundingBox())!.y);
    // 6 格一排、同一條上緣
    const tops = await entries.locator("a").evaluateAll((as) => as.map((a) => Math.round(a.getBoundingClientRect().top)));
    expect(new Set(tops).size, "6 格同一排").toBe(1);
    const text = ((await entries.textContent()) ?? "").replace(/\s/g, "");
    const tools = Number(/旅行工具(\d+)/.exec(text)?.[1]);
    expect(tools).toBeGreaterThan(20);
    expect(text).toMatch(/製作物\d+件/);
    expect(text).toMatch(/記事\d+篇/);
    // 數字跟「全部 N 個 →」（03 Tools 標題旁）是同一份資料
    await expect(page.locator("#tools a:visible", { hasText: `全部 ${tools} 個 →` })).toHaveCount(1);

    await page.goto("/en");
    await expect(page.locator("#top [data-hero-panel]")).toHaveAttribute("aria-label", "Live status");
    const enEntries = page.locator("#top [data-hero-entries]");
    await expect(enEntries).toHaveAttribute("aria-label", "Explore the site");
    for (const [i, k] of keys.entries()) await expect(enEntries.locator(`a[data-track='hero-entry-${k}']`)).toHaveAttribute("href", i === 1 ? "/en/tools" : `/en${hrefs[i]}`);
    expect(await enEntries.innerText(), "英文頁沒有漢字").not.toMatch(/\p{Script=Han}/u);
    await page.goto("/ja");
    await expect(page.locator("#top [data-hero-entries]")).toContainText(/旅行ツール\s*\d+/);
  });

  // 2026-12-14 麻糬 H10：桌機 Hero 進場全部 0.6 秒內到位（原本最後一個 0.95 秒，第一屏一直是淡灰的）；h1 照舊 0.3 秒
  test("Hero 進場：每個淡入元素 0.6 秒內結束，h1 長度 0.3 秒、延遲 0", async ({ page }) => {
    await gotoReady(page, "/");
    // 用計算後的樣式（動畫跑完就不在 getAnimations() 裡了）
    const ms = (v: string) => (v.endsWith("ms") ? parseFloat(v) : parseFloat(v) * 1000);
    const timings = await page.locator("#top .enter-up, #top .enter-fade").evaluateAll((els) =>
      els.map((el) => { const cs = getComputedStyle(el); return { tag: el.tagName, delay: cs.animationDelay.split(",")[0], duration: cs.animationDuration.split(",")[0] }; }),
    );
    expect(timings.length).toBeGreaterThan(5);
    for (const t of timings) expect(Math.round(ms(t.delay) + ms(t.duration)), `${t.tag} ${t.delay}+${t.duration}`).toBeLessThanOrEqual(600);
    const h1 = await page.locator("h1").evaluate((el) => [getComputedStyle(el).animationDelay, getComputedStyle(el).animationDuration]);
    expect(h1.map(ms)).toEqual([0, 300]);
  });

  // 2026-12-14 八方討論共識 3：桌機 6 格（兩排三欄）＋熱門分類連結＋「全部 N 個 →」；手機、平板照舊 3 格（下面手機那組測）
  test("旅行工具：桌機 6 格兩排、高度貼字；下面一列分類連到 /tools#g-<組>、全部 N 個只出現一次", async ({ page }) => {
    await gotoReady(page, "/");
    const cards = page.locator("#tools ul a:visible");
    await expect(cards).toHaveCount(6);
    const rows = await cards.evaluateAll((as) => as.map((a) => Math.round(a.getBoundingClientRect().top)));
    expect(new Set(rows).size, "兩排").toBe(2);
    for (const [i, a] of (await cards.all()).entries()) await expect(a).toHaveAttribute("data-track", `home-tool-${i + 1}`);
    const groups = page.locator("#tools a[data-track^='home-tool-group-']:visible");
    expect(await groups.count()).toBeGreaterThanOrEqual(3);
    for (const g of await groups.all()) await expect(g).toHaveAttribute("href", /^\/tools#g-(jp-trip|jp-money|air|jp-life)$/);
    await expect(page.locator("#tools a:visible", { hasText: /^全部 \d+ 個 →$/ })).toHaveCount(1);
    // 英文：同樣 6 格、分類連到英文總覽，沒有漢字
    await gotoReady(page, "/en");
    await expect(page.locator("#tools ul a:visible")).toHaveCount(6);
    for (const g of await page.locator("#tools a[data-track^='home-tool-group-']:visible").all()) await expect(g).toHaveAttribute("href", /^\/en\/tools#g-/);
    expect(await page.locator("#tools").innerText()).not.toMatch(/\p{Script=Han}/u);
  });

  test("作品：桌機旗艦是本站（封面＋改前→改後數字）、下面 3 列（雷達、選舉地圖、機器人）；「看全部」連到 /projects", async ({ page }) => {
    await gotoReady(page, "/");
    const flagship = page.locator("#portfolio a[data-track^='home-flagship-']:visible");
    await expect(flagship).toHaveCount(1);
    await expect(flagship).toHaveAttribute("data-track", "home-flagship-kbs0830-web");
    const card = flagship.locator("..");
    // 2026-12-14：封面改成畫「網站怎麼跑」的示意圖（flagship-cover.ts），不再放會過期的 Hero 截圖
    await expect(card.locator("[role=img]:visible")).toHaveCount(1);
    await expect(card.locator("[role=img] svg text").first()).toBeVisible();
    await expect(card.locator("img")).toHaveCount(0);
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
    // lg 以上作品列補技術、年份（麻糬 H3）：年份只從 projects.ts 的 period 來，選舉地圖沒有 period → 不寫
    await expect(rows.nth(0)).toContainText("Raspberry Pi · ADS-B · SDR");
    await expect(rows.nth(0)).toContainText("2026");
    await expect(page.locator("#portfolio a[data-track='home-work-auto-following-robot']:visible")).toContainText("2024");
    expect(await page.locator("#portfolio a[data-track='home-work-election-map']:visible").innerText()).not.toMatch(/20\d\d/);
    // 整列 hover 換背景色（不上浮：位置不變）
    // 首頁是 smooth scroll：hover() 自己捲過去後要等捲完再量
    const row = rows.nth(1);
    await row.hover();
    await page.waitForTimeout(800);
    const hovered = await row.evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, y: el.getBoundingClientRect().y, shadow: getComputedStyle(el).boxShadow }));
    await page.mouse.move(5, 5);
    await expect.poll(() => row.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(hovered.bg);
    expect(await row.evaluate((el) => el.getBoundingClientRect().y), "hover 不上浮").toBe(hovered.y);
    expect(hovered.shadow, "hover 不加陰影").toBe("none");
    await expect(page.locator("#portfolio").getByRole("link", { name: /看全部 \d+ 件作品/ })).toHaveAttribute("href", "/projects");
    await page.goto("/en");
    await expect(page.locator("#portfolio a[data-track^='home-work-']:visible")).toHaveCount(3);
    await expect(page.locator("#portfolio").getByRole("link", { name: /All \d+ projects/ })).toHaveAttribute("href", "/en/projects");
  });

  // 桌機作品列的雷達那一列：2026-12-09 使用者「永不歸零」＋桌機也改成架次（原本「調整增益後，解碼從一則都沒有 → 41 分鐘 6,663 則」）。
  // 跟手機旗艦卡同一個數字（永不歸零的累計）；沒有 radar.json 的測試站顯示說明文字
  test("桌機作品列：雷達那一列寫累計架次（有資料）或說明文字（沒資料），沒有解碼數；三種語言", async ({ page }) => {
    for (const [path, withData, without] of [
      ["/", /從 (\d+ 年 )?\d+ 月 \d+ 日開始，總共收到\s*[\d,]+\s*架次/, "自己架的接收器"],
      ["/en", /Aircraft tracked since \w{3} \d+(, \d{4})?:\s*[\d,]+\s*sightings/, "home-built receiver"],
      ["/ja", /(\d+年)?\d+月\d+日からの延べ受信数\s*[\d,]+機/, "自作の受信機"],
    ] as const) {
      await gotoReady(page, path);
      const row = page.locator("#portfolio a[data-track='home-work-fr24-receiver']");
      await expect(row).toBeVisible();
      const text = await row.innerText();
      expect(text, path).not.toMatch(/解碼|decoded|デコード|6,663/);
      const n = row.locator("[data-radar-total]");
      if ((await n.count()) > 0) {
        expect(Number(await n.getAttribute("data-radar-total")), path).toBeGreaterThan(0);
        expect(text.replace(/\s+/g, " "), path).toMatch(withData);
      } else {
        expect(text, path).toContain(without);
      }
      // 一行成果不換行、不撐高列（line-clamp-1）
      const sub = row.locator("span.line-clamp-1");
      expect(await sub.evaluate((el) => el.scrollHeight <= el.clientHeight + 1), path).toBe(true);
    }
  });

  // 2026-12-14 八方討論共識 3：01 製作物後面的「02 Live · 仕組み」（只有 lg 以上）。內容是 mount 後打 /api/home-live 的 client 小島，
  // 首頁本身維持靜態。即時 4 格整格可點、固定高度；抓不到時顯示上次的值＋「更新於」；問 AI 只跳 /ask，首頁不送 /api/chat
  test("02 Live：在作品後面、4 格整格可點、固定高度、後面區塊編號＋1；問 AI 跳 /ask?q=、不打 /api/chat", async ({ page }) => {
    const chat: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/chat")) chat.push(r.url());
    });
    await gotoReady(page, "/");
    const live = page.locator("#live");
    await live.scrollIntoViewIfNeeded();
    // 順序：作品 → Live → 自介
    const order = await page.evaluate(() => [...document.querySelectorAll("main > section[id], main section[id]")].map((s) => s.id).filter((id) => ["portfolio", "live", "about", "tools"].includes(id)));
    expect(order).toEqual(["portfolio", "live", "about", "tools"]);
    // Live 的內容是 lazy 載入的：等它的標題出現再數編號
    await live.locator("p.font-mono").first().waitFor();
    expect(await eyebrows(page)).toEqual(["01", "02", "03", "04", "05", "06"]);
    // 即時格：雷達、本站、日幣、GitHub，都是連結、同一個高度
    for (const [track, href] of [["live-radar", "/radar"], ["live-status", "/status"], ["live-jpy", "/tools/jpy"]] as const) {
      await expect(live.locator(`a[data-track='${track}']`)).toHaveAttribute("href", href);
    }
    await expect(live.locator("a[data-track='live-github']")).toHaveAttribute("href", /github\.com\/kbs0830/);
    const hs = await live.locator("a[data-track='live-radar'], a[data-track='live-status'], a[data-track='live-jpy']").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    expect(new Set(hs).size, `三格同高 ${hs}`).toBe(1);
    // 區塊高度固定：資料進來前後一樣（不推動下面的區塊）
    const h = await live.evaluate((el) => el.getBoundingClientRect().height);
    await expect(live.getByText(/更新於 \d{2}:\d{2}/).first()).toBeVisible();
    expect(await live.evaluate((el) => el.getBoundingClientRect().height)).toBe(h);
    // curl 那行＋真的回應
    await expect(live.locator("code", { hasText: "curl https://kbs0830.com/api/v1" })).toBeVisible();
    await expect(live.locator("pre[aria-label]")).toContainText('"version"');
    // 問 AI：預設問題 3 個；Enter 跳 /ask?q=…，首頁沒有打 /api/chat
    await expect(live.locator("a[data-track^='live-ask-preset-']")).toHaveCount(3);
    await live.locator("#home-ask").fill("這個網站是怎麼架起來的？");
    await live.locator("#home-ask").press("Enter");
    await page.waitForURL(/\/ask\?q=/);
    await expect(page.locator("textarea")).toHaveValue("這個網站是怎麼架起來的？");
    expect(chat.filter((u) => !u.includes("/api/chat/warm")), "首頁不送問題").toEqual([]);
  });

  test("02 Live：/api/home-live 抓不到時，顯示上次的值＋「更新於」（不是錯誤訊息）", async ({ page }) => {
    await gotoReady(page, "/");
    const live = page.locator("#live");
    await live.scrollIntoViewIfNeeded();
    await expect(live.getByText(/更新於 \d{2}:\d{2}/).first()).toBeVisible();
    const before = await live.locator("a[data-track='live-status']").innerText();
    await page.route("**/api/home-live**", (r) => r.fulfill({ status: 503, body: "down" }));
    await gotoReady(page, "/");
    await live.scrollIntoViewIfNeeded();
    await expect(live.getByText(/更新於 \d{2}:\d{2}/).first()).toBeVisible();
    expect(await live.locator("a[data-track='live-status']").innerText()).toBe(before);
  });

  // 2026-12-14 第四批（使用者：「每天首頁可以稍微更新一下台股跟日經還有納斯達克指數，稍微用一句AI來感受一下今天的市場氣氛」）：
  // 02 Live 裡一條「今日市場氣氛」：三個指數、漲跌%（▲ 強調色／▼ 灰，不用紅綠）、資料日期、來源、一句話、「不是投資建議」。
  // 資料是排程寫的 data/market-mood.json；測試站沒有這個檔時顯示「暫時還沒有」，兩種都要過
  test("02 Live 今日市場氣氛：三個指數＋一句話＋不是投資建議；紅漲綠跌（--market-up／--market-down，平盤 --muted）", async ({ page }) => {
    await gotoReady(page, "/");
    const live = page.locator("#live");
    await live.scrollIntoViewIfNeeded();
    const card = live.locator("[data-home-market]");
    await expect(card).toBeVisible();
    await expect(card).toContainText(/今日市場氣氛/);
    if ((await card.locator("[data-market-index]").count()) === 0) {
      await expect(card).toContainText("暫時還沒有");
      return;
    }
    await expect(card.locator("[data-market-index]")).toHaveCount(3);
    await expect(card).toContainText("不是投資建議");
    await expect(card).toContainText(/(收盤 \d+\/\d+|盤中 \d\d:\d\d)/);
    const { up, down, muted, colors } = await card.evaluate((el) => {
      const probe = (v: string) => {
        const s = document.createElement("span");
        s.style.color = `var(${v})`;
        el.append(s);
        const c = getComputedStyle(s).color;
        s.remove();
        return c;
      };
      return { up: probe("--market-up"), down: probe("--market-down"), muted: probe("--muted"), colors: [...el.querySelectorAll("[data-market-index] p:last-child")].map((p) => [p.textContent?.trim().slice(0, 1), getComputedStyle(p).color]) };
    });
    for (const [arrow, color] of colors) expect(arrow === "▲" ? up : arrow === "▼" ? down : muted, `${arrow} 的顏色`).toBe(color);
  });

  test("日文首頁桌機：今日のマーケット（番号なし、製作物の後ろ）", async ({ page }) => {
    await gotoReady(page, "/ja");
    const m = page.locator("#market");
    await m.scrollIntoViewIfNeeded();
    await expect(m.locator("[data-home-market]")).toBeVisible();
    await expect(m.locator("[data-home-market]")).toContainText("今日のマーケット");
    const order = await page.locator("main > section").evaluateAll((els) => els.map((e) => e.id));
    expect(order.indexOf("market")).toBe(order.indexOf("portfolio") + 1);
  });

  test("02 Live 英文版：沒有漢字、連到 /en 的頁面", async ({ page }) => {
    await gotoReady(page, "/en");
    const live = page.locator("#live");
    await live.scrollIntoViewIfNeeded();
    await live.locator("p.font-mono").first().waitFor();
    expect(await eyebrows(page)).toEqual(["01", "02", "03", "04", "05", "06"]);
    await expect(live.getByText(/Updated \d{2}:\d{2}/).first()).toBeVisible();
    await expect(live.locator("a[data-track='live-radar']")).toHaveAttribute("href", "/en/radar");
    expect(await live.innerText()).not.toMatch(/[\u3040-\u30ff\u3400-\u9fff]/);
  });
});

// 2026-12-10 桌機改版：1920 以上內容欄加寬（3xl 1344、4xl 1440，home-width.ts），子頁維持 1152；四角框架 64px
// 2026-12-14：1920 以上首頁根字級隨寬度放大（globals.css data-home-scale；1920 → 16px、2560 → 20px），rem 寫的欄寬、框架、留白一起變：
//   2560 的內容欄 88rem×20＝1760、四角框架 4rem＝80px、欄內左右留白 1.5rem＝30px。子頁不放大（維持 1152、64px）
for (const [w, h, col, frame, pad] of [
  [1920, 1080, 1344, 64, 24],
  [2560, 1440, 1760, 80, 30],
] as const) {
  test.describe(`寬螢幕 ${w}×${h}`, () => {
    test.use({ viewport: { width: w, height: h } });
    test(`首頁內容欄 ${col}px、置中；頁首四角離邊 ${frame}px；子頁內容維持 1152`, async ({ page }) => {
      await gotoReady(page, "/");
      await enterDone(page);
      const inner = (await page.locator("#portfolio > div").first().boundingBox())!;
      expect(Math.round(inner.width)).toBe(col);
      expect(Math.abs(inner.x - (w - col) / 2), "內容欄置中").toBeLessThan(2);
      const logo = (await page.locator("header nav > a").first().boundingBox())!;
      expect(Math.abs(logo.x - frame), `logo 離左邊 ${frame}px`).toBeLessThan(3);
      const h1 = (await page.locator("h1").boundingBox())!;
      expect(Math.abs(h1.x - (inner.x + pad)), "h1 在內容欄左緣").toBeLessThan(5);
      const panel = (await page.locator("#top [data-hero-panel]").boundingBox())!;
      expect(panel.x + panel.width, "面板右緣在內容欄裡").toBeLessThanOrEqual(inner.x + inner.width - pad + 1);
      // 寬螢幕作品區：同一份清單變成三欄封面卡，多一排（旗艦以外 6 張）；記事 6 篇
      await expect(page.locator("#portfolio a[data-track^='home-work-']:visible")).toHaveCount(6);
      await expect(page.locator("#blog a[href^='/blog/']:visible")).toHaveCount(6);
      // 第一屏滿版：Hero＝視窗高
      expect(Math.round((await page.locator("#top").boundingBox())!.height)).toBe(h);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), "沒有橫向捲動").toBe(w);

      await page.goto("/tools");
      const main = (await page.locator("main").boundingBox())!;
      expect(Math.round(main.width), "子頁內容寬度不跟首頁加寬").toBe(1152);
      const back = (await page.locator("main").evaluate((m) => m.previousElementSibling?.querySelector("a")?.getBoundingClientRect().x ?? -1));
      expect(Math.abs(back - 64), "子頁頁首的返回連結也貼左 64px").toBeLessThan(3);
    });
  });
}

test.describe("手機 390×844", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  // 2026-12-08 晚上（使用者在 A21s 看完：「我想要第一頁大一點，畢竟他是門面，這樣有點擠不覺得嗎」）：手機 Hero 撐滿第一屏。
  // 2026-12-14 中午改成露出 01 WORK（「根本不知道可以下滑」），傍晚使用者看過正式站：「我的主頁要滿版(手機板)，不要露出下一個01-work」
  // → Hero 改回 min-h-svh，第一屏看不到 01 WORK、代表作卡；保留按鈕下方置中「往下滑」＋小箭頭（不貼螢幕底邊），開始捲動就淡出
  for (const [w, h] of [
    [390, 844],
    [360, 740],
  ] as const) {
    test(`${w}×${h}：Hero 滿版（看不到 01 WORK、代表作卡）、按鈕下方有「往下滑」、捲動後淡出`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await gotoReady(page, "/");
      await enterDone(page);
      const top = (sel: string) => page.locator(sel).first().evaluate((el) => el.getBoundingClientRect().top);
      const hero = (await page.locator("#top").boundingBox())!;
      expect(hero.height, "Hero 撐滿第一屏").toBeGreaterThanOrEqual(h - 1);
      expect(await top("#portfolio"), "作品區在第一屏以下").toBeGreaterThanOrEqual(h - 1);
      expect(await top("#portfolio p.font-mono"), "01 WORK 標籤不在第一屏").toBeGreaterThanOrEqual(h);
      // 名字、按鈕、提示都在第一屏、順序對、不疊
      const h1 = (await page.locator("h1").boundingBox())!;
      expect(h1.y).toBeGreaterThan(64);
      const btn = (await page.locator("#top a[href='#contact']:visible").first().boundingBox())!;
      const hint = page.locator("#top [data-scroll-hint]");
      await expect(hint).toBeVisible();
      await expect(hint).toHaveText("往下滑");
      const hb = (await hint.boundingBox())!;
      expect(hb.y, "提示在按鈕下面").toBeGreaterThan(btn.y + btn.height);
      expect(Math.abs(hb.x + hb.width / 2 - w / 2), "置中").toBeLessThan(2);
      expect(hb.y + hb.height, "不貼螢幕底邊").toBeLessThan(h - 48);
      // 原本底部那條細線手機不顯示
      await expect(page.locator("#top [data-scroll-cue]")).toBeHidden();
      // 捲動就淡出
      await page.evaluate(() => scrollTo({ top: 40, behavior: "instant" }));
      await expect.poll(() => hint.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeLessThan(0.05);
    });
  }

  test("往下滑：英文 Scroll、日文スクロール；減少動態時不浮動", async ({ page }) => {
    for (const [path, text] of [
      ["/en", "Scroll"],
      ["/ja", "スクロール"],
    ] as const) {
      await gotoReady(page, path);
      await expect(page.locator("#top [data-scroll-hint]")).toHaveText(text);
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await gotoReady(page, "/");
    expect(await page.locator("#top .hint-float").evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await gotoReady(page, "/");
    const anim = await page.locator("#top .hint-float").evaluate((el) => {
      const cs = getComputedStyle(el);
      return { name: cs.animationName, dur: parseFloat(cs.animationDuration) };
    });
    expect(anim.name).toBe("hint-float");
    expect(anim.dur, "週期 2 秒以上").toBeGreaterThanOrEqual(2);
  });

  test("第一屏：沒有證據列、天氣列、入口列；沒有橫向捲動", async ({ page }) => {
    await gotoReady(page, "/");
    await expect(page.locator("#top [role=group][aria-label='即時狀態']")).toBeHidden();
    await expect(page.locator("#top p[title*='高雄現在的天空']")).toBeHidden();
    // 第一屏底部入口列、工具第 4～6 格、分類列都是桌機才有
    await expect(page.locator("#top [data-hero-entries]")).toBeHidden();
    await expect(page.locator("#tools ul a:visible")).toHaveCount(3);
    await expect(page.locator("#tools a[data-track^='home-tool-group-']:visible")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  // 2026-12-14（使用者：「手機版也可以放，但你就是不要太占版面之類的」）：作品區後面兩行字（不是卡片、沒有圖），固定高、不推動下面。
  // 同天傍晚數字搬到 Hero 行情列，這裡只剩那一句話
  test("手機今日市場氣氛：作品後面兩行字、固定高、有一句話跟非投資建議；沒有數字（數字在 Hero 行情列）", async ({ page }) => {
    await gotoReady(page, "/");
    const line = page.locator("[data-home-market-line]");
    await line.scrollIntoViewIfNeeded();
    const box = (await line.boundingBox())!;
    expect(box.height, "固定兩行高").toBe(52);
    const [pBottom, aTop] = await page.evaluate(() => [document.querySelector("#portfolio")!.getBoundingClientRect().bottom, document.querySelector("#about")!.getBoundingClientRect().top]);
    expect(box.y).toBeGreaterThanOrEqual(pBottom - 1);
    expect(box.y + box.height).toBeLessThanOrEqual(aTop + 1);
    await expect(line.locator("[data-market-index]")).toHaveCount(0);
    if ((await line.locator("p").count()) === 0) return; // 測試站沒有 market-mood.json：沒有那一句話
    await expect(line).toContainText("非投資建議");
    await expect(line.locator("img, svg, canvas")).toHaveCount(0);
    for (const p of await line.locator("p").all()) expect(await p.evaluate((el) => el.scrollHeight <= 22 && el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test("日文首頁手機：今日のマーケット（桌機版）は mount しない（空の非表示 section、Live 全体の /api/home-live は打たない）", async ({ page }) => {
    const hits: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/home-live")) hits.push(r.url());
    });
    await gotoReady(page, "/ja");
    await scrollThrough(page);
    await expect(page.locator("#market")).toBeHidden();
    expect(await page.locator("#market div").evaluate((el) => el.childElementCount)).toBe(0);
    // 手機只有作品後面那兩行字（HomeMarketLine）打 part=market；整包 Live 資料不打
    expect(hits.filter((u) => !u.includes("part=market"))).toEqual([]);
  });

  // 2026-12-14：02 Live 只有桌機。手機只有一個空的 display:none section，不載入內容、不打 /api/home-live；區塊編號照舊 01～05
  test("02 Live 手機不 mount：空的隱藏 section、沒打整包 /api/home-live（只有 part=market）、編號照舊", async ({ page }) => {
    const hits: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/home-live")) hits.push(r.url());
    });
    await gotoReady(page, "/");
    await scrollThrough(page);
    const live = page.locator("#live");
    await expect(live).toBeHidden();
    expect(await live.evaluate((el) => el.childElementCount)).toBe(0);
    // 2026-12-14 起手機作品後面有市場氣氛兩行字，只打 part=market（小包）；Live 那包不打
    expect(hits.filter((u) => !u.includes("part=market"))).toEqual([]);
    expect(await eyebrows(page)).toEqual(["01", "02", "03", "04", "05"]);
  });

  // 整頁高度：Hero 撐滿第一屏後比第二輪（≤ 4 屏＝3,376）多了約一屏的 2/5（Hero 479 → 844），上限放到 4.5 屏。
  // 這支擋的是「之後又被撐長」，不是要回到 4 屏（使用者 12/08 晚上要第一屏放大，寧可整頁長一點）
  test("各區塊高度在目標範圍內、整頁 ≤ 4.5 屏", async ({ page }) => {
    await gotoReady(page, "/");
    await scrollThrough(page);
    const m = await heights(page);
    expect(m.portfolio, "作品").toBeLessThanOrEqual(1000);
    expect(m.about, "精簡自介").toBeLessThanOrEqual(900);
    expect(m.contact).toBeLessThanOrEqual(560);
    expect(m.doc, "整頁 ≤ 4.5 屏（第二輪 3,292px＝3.9 屏；Hero 撐滿第一屏後約 4.3 屏）").toBeLessThanOrEqual(844 * 4.5);
  });

  // 手機旗艦（雷達）卡片：2026-12-08 晚上使用者「不要寫解碼數，你就寫總共收到幾架」→ 累計架次。
  // 測試站預設沒有 radar.json：只顯示說明文字（不放數字）；帶 --real-data 開站時是「從 M 月 D 日開始，總共收到 N 架次」。兩種都要過
  test("雷達旗艦：累計架次（有資料）或說明文字（沒資料），沒有解碼數；三種語言", async ({ page }) => {
    for (const [path, withData, without] of [
      ["/", /從 (\d+ 年 )?\d+ 月 \d+ 日開始，總共收到\s*[\d,]+\s*架次/, "自己架的接收器"],
      ["/en", /Aircraft tracked since \w{3} \d+(, \d{4})?\s*[\d,]+\s*sightings/, "home-built receiver"],
      ["/ja", /(\d+年)?\d+月\d+日からの延べ受信数\s*[\d,]+\s*機/, "自作の受信機"],
    ] as const) {
      await gotoReady(page, path);
      const card = page.locator("#portfolio a[data-track='home-flagship-fr24-receiver']").locator("..");
      await expect(card).toBeVisible();
      // 用看得到的字（innerText）：手機藏起來的作品說明裡本來就有「解碼後分享給 Flightradar24」
      expect(await card.innerText(), path).not.toMatch(/解碼數|decoded|デコード数|6,663/);
      const n = card.locator("[data-radar-total]");
      if ((await n.count()) > 0) {
        expect(Number(await n.getAttribute("data-radar-total")), path).toBeGreaterThan(0);
        await expect(card).toContainText(withData);
      } else {
        await expect(card).toContainText(without);
      }
    }
  });

  // 矮螢幕（iPhone SE 375×667）：放大後的 Hero 也要整組排得下、不裁字，捲動提示不疊到按鈕
  test("矮螢幕 375×667：名字、標語、按鈕、往下滑都在第一屏、互不重疊", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await gotoReady(page, "/");
    await enterDone(page); // 按鈕的進場 Y 位移播完再量（不然按鈕底會暫時低一點）
    const box = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
    const h1 = await box("h1");
    const btn = (await page.locator("#top a[href='#contact']:visible").first().boundingBox())!;
    const cue = await box("#top [data-scroll-hint]");
    expect(h1.y).toBeGreaterThan(64);
    expect(btn.y + btn.height).toBeLessThan(cue.y);
    expect(cue.y + cue.height).toBeLessThanOrEqual(667);
    expect((await box("#top")).height).toBeGreaterThanOrEqual(667);
    expect(await page.locator("#portfolio p.font-mono").first().evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(667);
    // h1 一行、沒有被裁（scrollWidth 不超過自己的寬）
    expect(await page.locator("h1").evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  });

  // 2026-12-08（Gemini：回頂端按鈕壓到頁尾的時間文字）：按鈕占視窗底往上 32～76px，頁尾、聯絡區最底下的兩地時刻列一碰到這一帶按鈕就要淡出
  test("回頂端按鈕：頁尾／兩地時刻列進到按鈕那一帶時淡出，不壓到字", async ({ page }) => {
    await gotoReady(page, "/");
    await scrollThrough(page);
    const hidden = () =>
      page.evaluate(() => {
        const wrap = document.querySelector("#back-to-top")!.parentElement!;
        return wrap.inert && getComputedStyle(wrap).visibility !== "visible";
      });
    // 把某個元素的上緣捲到「視窗底往上 gap px」的位置
    const align = (selector: string, gap: number) =>
      page.evaluate(
        ([sel, g]) => {
          const el = document.querySelector(sel as string)!;
          scrollBy({ top: el.getBoundingClientRect().top - (innerHeight - (g as number)), behavior: "instant" });
        },
        [selector, gap] as const,
      );
    await align("footer", 60); // 頁尾第一行字（上緣 +22px 起）剛好在按鈕那一帶
    await expect.poll(hidden).toBe(true);
    await align("[data-back-to-top-clear]", 50); // 兩地時刻列在按鈕那一帶
    await expect.poll(hidden).toBe(true);
    // 往上捲到離頁尾還很遠：按鈕回來（可以點）
    await page.evaluate(() => scrollTo({ top: document.querySelector("#portfolio")!.getBoundingClientRect().top + scrollY, behavior: "instant" }));
    await expect.poll(hidden).toBe(false);
  });
});

// 2026-12-08：證據列平板（md，768～1023px）也看得到，但只放前兩格（稼働中、雷達）；「製作 N 作品…」留給 lg 以上
test.describe("平板 820×1180", () => {
  test.use({ viewport: { width: 820, height: 1180 } });

  test("Hero 證據列：兩格（沒有作品工具文章數）、一行高、不超出版面；中英文都一樣", async ({ page }) => {
    for (const [path, label, made] of [["/", "即時狀態", /作品/], ["/en", "Live proof", /projects/]] as const) {
      await gotoReady(page, path);
      const strip = page.locator(`#top [role=group][aria-label='${label}']`);
      await expect(strip).toBeVisible();
      await expect(strip.locator("a[data-track='hero-proof-status']")).toBeVisible();
      await expect(strip.locator("a[data-track='hero-proof-radar']")).toBeVisible();
      for (const t of ["hero-proof-projects", "hero-proof-tools", "hero-proof-blog"]) await expect(strip.locator(`a[data-track='${t}']`)).toBeHidden();
      expect(await strip.innerText(), "看得見的字裡沒有作品／工具／文章數（toContainText 會連 display:none 的字一起算）").not.toMatch(made);
      const box = (await strip.boundingBox())!;
      expect(box.height, "固定一行高").toBeLessThanOrEqual(46);
      expect(box.x + box.width, "不超出視窗").toBeLessThanOrEqual(820 - 24);
      // 不蓋到按鈕（證據列在按鈕下面）
      // 「聯絡我」桌機、平板、手機各一份（各自 hidden／md:／lg:），.first() 會拿到藏起來的那份 → boundingBox null；只取看得到的
      const btn = (await page.locator("#top a[href='#contact']:visible").first().boundingBox())!;
      expect(box.y, "證據列在按鈕下面").toBeGreaterThanOrEqual(btn.y + btn.height);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(820);
    }
  });

  test("最窄的平板 768：英文證據列也放得下", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await gotoReady(page, "/en");
    const strip = page.locator("#top [role=group][aria-label='Live proof']");
    await expect(strip).toBeVisible();
    const box = (await strip.boundingBox())!;
    expect(box.x + box.width, "不超出內容寬（768－左右各 24）").toBeLessThanOrEqual(768 - 24);
    expect(box.height).toBeLessThanOrEqual(46);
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

// 2026-12-14（使用者：「哪斯達克那個股票的東西可以在首頁!第一頁!資料要最新的!!!」）：Hero 的行情列（HeroMarketBar），手機桌機都在第一屏。
// 資料是 /api/home-live?part=market 的即時價（伺服器 3 分鐘快取的 Yahoo Finance）。測試站連得到 Yahoo 就有數字、連不到就剩「—」，兩種都要過
for (const [w, h] of [
  [390, 844],
  [360, 740],
  [1440, 900],
  [2560, 1440],
] as const) {
  test.describe(`Hero 行情列 ${w}×${h}`, () => {
    test.use({ viewport: { width: w, height: h }, isMobile: w < 768, hasTouch: w < 768 });
    test("在第一屏、三欄、固定高、不擠 h1／按鈕／往下滑；有數字時紅漲綠跌（--market-up／--market-down，平盤 --muted）、有狀態跟不是投資建議", async ({ page }) => {
      await gotoReady(page, "/");
      await enterDone(page);
      const bar = page.locator("#top [data-hero-market]");
      await expect(bar).toBeVisible();
      await expect(bar.locator("[data-market-index]")).toHaveCount(3);
      const before = (await bar.boundingBox())!;
      const h1 = (await page.locator("h1").boundingBox())!;
      const btn = (await page.locator(w < 768 ? "#top a[href='#contact']:visible" : "#top a[href='#contact']:visible").first().boundingBox())!;
      expect(before.y + before.height, "整條在第一屏").toBeLessThanOrEqual(h);
      if (w >= 1280) {
        // xl 以上：在右欄「即時狀態」面板正下方、寬度一樣、不在左欄
        const panel = (await page.locator("#top [data-hero-panel]").boundingBox())!;
        expect(before.y, "在面板下面").toBeGreaterThanOrEqual(panel.y + panel.height);
        expect(before.y - (panel.y + panel.height), "跟面板之間有留間").toBeGreaterThanOrEqual(16);
        expect(Math.abs(before.x - panel.x), "左緣跟面板對齊").toBeLessThan(2);
        expect(Math.abs(before.width - panel.width), "寬度跟面板一樣").toBeLessThan(2);
      } else {
        expect(before.y, "在 h1 下面").toBeGreaterThan(h1.y + h1.height);
        expect(before.y, "在按鈕下面").toBeGreaterThanOrEqual(btn.y + btn.height);
      }
      if (w < 768) {
        const hint = (await page.locator("#top [data-scroll-hint]").boundingBox())!;
        expect(hint.y, "往下滑在行情列下面、不疊").toBeGreaterThanOrEqual(before.y + before.height);
        expect(hint.y + hint.height, "往下滑不貼螢幕底邊").toBeLessThan(h - 24);
      }
      // 資料進來前後高度一樣（CLS 0）
      await expect.poll(() => bar.locator("[data-market-index]").first().innerText(), { timeout: 15_000 }).toMatch(/\d/).catch(() => {});
      const after = (await bar.boundingBox())!;
      expect(after.height).toBe(before.height);
      expect(after.y).toBe(before.y);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
      const text = await bar.innerText();
      if (!/\d{2},?\d{3}/.test(text)) return; // 測試站連不到 Yahoo：只有「—」
      await expect(bar).toContainText("不是投資建議");
      expect(text).toMatch(/(盤中 \d\d:\d\d|收盤 \d+\/\d+)/);
      const bad = await bar.evaluate((el) => {
        const probe = (v: string) => {
          const s = document.createElement("span");
          s.style.color = `var(${v})`;
          el.append(s);
          const c = getComputedStyle(s).color;
          s.remove();
          return c;
        };
        const up = probe("--market-up");
        const down = probe("--market-down");
        const muted = probe("--muted");
        return [...el.querySelectorAll("[data-market-index] > span:first-child > span")].filter((p) => {
          const c = getComputedStyle(p).color;
          const t = p.textContent ?? "";
          return t.startsWith("▲") ? c !== up : t.startsWith("▼") ? c !== down : c !== muted;
        }).length;
      });
      expect(bad, "▲ 紅、▼ 綠、平盤 --muted").toBe(0);
    });
  });
}

test("Hero 行情列：點下去捲到詳細區（手機是氣氛句、桌機是 02 Live）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoReady(page, "/");
  await page.locator("#top [data-hero-market]").click();
  await expect.poll(() => page.evaluate(() => Math.round(document.querySelector("#market-line")!.getBoundingClientRect().top))).toBeLessThan(200);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.locator("#top [data-hero-market]").click();
  await expect.poll(() => page.evaluate(() => Math.round(document.querySelector("#live")!.getBoundingClientRect().top))).toBeLessThan(200);
});

test("Hero 行情列：打 /api/home-live?part=market 兩次，第二次是伺服器快取（現價時間 quotesAt 不變）", async ({ request }) => {
  const get = async () => (await (await request.get("/api/home-live?lang=zh&part=market")).json()) as { market: { quotesAt?: number } | null };
  const a = await get();
  if (!a.market?.quotesAt) return; // 測試站連不到 Yahoo
  const b = await get();
  expect(b.market?.quotesAt).toBe(a.market.quotesAt);
});
