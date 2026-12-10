// 按鈕／動畫檢查的本體：phone-interact.mjs（Galaxy A21s，真的觸控）跟 desktop-interact.mjs（桌機 Chrome，真的滑鼠、鍵盤）共用
// （2026-12-01 從 phone-interact.mjs 搬出來；起因 2026-11-30 使用者：「連黑暗模式跟各個按鈕動畫都要測試」）。
//
// 一顆一顆按：選單、快速跳轉、主題切換（整頁 View Transition 圓形擴散）、About 分頁與技能展開、作品篩選、返回頂端、作品卡進詳細頁、
// 記事的主題／系列展開、搜尋、子頁選單、文章目錄、下一篇（方向動畫）、選舉地圖切資料集（手機另有底部抽屜）。
// 桌機另外有（on: "desktop"）：Hero 名字滑鼠解碼、Hero 背景跟滑鼠、鍵盤 ?／Ctrl+K／1／3、導覽列連結、
// 「滑鼠移上去有沒有回饋」（hover 前後樣式有沒有變）、「Tab 鍵走過去看不看得到對焦框」。
//
// 每一步記：
//   - 按了之後狀態有沒有真的變（aria-expanded、<dialog open>、<details open>、data-theme、網址…）——沒變就是壞了
//   - 回應時間：Event Timing（跟 INP 同一種量法，從放開到下一次畫面），只記 ≥16ms 的
//   - 螢幕實際送出的影格：手機讀 SurfaceFlinger（最長間隔、>50ms 停頓；Chrome 沒變化就不出影格、首頁 Hero 又固定 30fps，掉格數不準）；
//     桌機讀 trace（Chrome 自己判定的掉格數、最長一次有掉格的更新間隔）
//   - 主執行緒長動畫影格（>50ms）、console 錯誤／頁面例外；動畫跑完截一張圖
// 不按「這篇有幫到你嗎」（會寫進正式站的回饋資料）。主題切換會寫 localStorage.theme：腳本開的分頁裡改成只記在記憶體，不會改到裝置上存的設定。

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { arg, flag } from "./cli.mjs";
import { waitForDeploy } from "./deploy-lock.mjs";
import { heroGpuCounter } from "./page-check.mjs";

/**
 * @typedef {object} InteractTarget 裝置那一層
 * @property {"phone" | "desktop"} kind
 * @property {(context: import("@playwright/test").BrowserContext) => Promise<import("@playwright/test").Page>} newTab
 * @property {(page: import("@playwright/test").Page, getCdp: () => Promise<import("@playwright/test").CDPSession>) => any} frames 回 { clear(), read() } 或 null
 * @property {(page: import("@playwright/test").Page, cdp: import("@playwright/test").CDPSession) => any} input
 *   回 h：{ page, tap(locator), tapXY(x, y) }；桌機另有 hover(locator)、park()、key(組合鍵)、sweep()
 * @property {boolean} [heroGpu] 桌機：數 WebGL／WebGPU 版 Hero 畫了幾格
 * @property {(page: import("@playwright/test").Page, getCdp: () => Promise<import("@playwright/test").CDPSession>) => Promise<void>} [beforeLoad]
 */

/** 共用的命令列參數：--base、--dark、--only 選單,主題、--out */
export function readInteractOptions({ outRoot }) {
  const base = arg("base", "https://kbs0830.com").replace(/\/$/, "");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const out = arg("out", path.join(os.tmpdir(), outRoot, `interact-${stamp}`));
  fs.mkdirSync(out, { recursive: true });
  const u = new URL(base);
  const local = ["localhost", "127.0.0.1"].includes(u.hostname) ? Number(u.port || 80) : 0;
  return {
    base,
    dark: flag("dark"),
    only: arg("only", "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    stamp,
    out,
    local,
    watchDeploy: !local || local === 3000,
  };
}

// ── 步驟 ──────────────────────────────────────────
// act(h)：做動作；expect(page, before, h)：回傳 true 或「哪裡不對」的字串；settle：動畫要等多久（量影格的時間窗）
// prep(page, h)：動作之前先準備（捲到那裡之類，不算進量測）；before(page, h)：動作前先記下的狀態
// on："touch" 只有手機版面有、"desktop" 只有桌機做；沒寫＝兩邊都做
const visible = (page, css) => page.locator(css).filter({ visible: true }).first();
const attr = (page, css, name) => page.evaluate(([c, n]) => document.querySelector(c)?.getAttribute(n) ?? null, [css, name]);
const inView = (page, css) =>
  page.evaluate((c) => {
    const r = document.querySelector(c)?.getBoundingClientRect();
    return !!r && r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.2;
  }, css);

/**
 * 一個元素（連同裡面的子元素、::before／::after）目前長怎樣的指紋：hover 前後各拿一次，一樣＝滑鼠移上去完全沒有回饋。
 * 回饋常常做在子元素（group-hover 的箭頭位移）或偽元素（底線從 0 長到 100%）上，所以整棵一起看；
 * 也常做在外層：作品卡的連結是蓋滿整張卡的透明層，變色、上浮的是外面那張卡（.group）——所以先往上找到「差不多一樣大」的外層再看
 */
const styleSig = (loc) =>
  loc.evaluate((el) => {
    const props = ["color", "backgroundColor", "backgroundImage", "backgroundSize", "backgroundPosition", "borderTopColor", "borderRightColor", "borderBottomColor", "borderLeftColor", "borderBottomWidth", "boxShadow", "opacity", "transform", "translate", "scale", "rotate", "textDecorationLine", "textDecorationColor", "outlineStyle", "outlineColor", "filter", "clipPath", "fill", "stroke", "width", "height"];
    const one = (node, pseudo) => {
      const cs = getComputedStyle(node, pseudo);
      if (pseudo && cs.content === "none") return "";
      return props.map((p) => cs[p]).join("|");
    };
    const area = (n) => {
      const r = n.getBoundingClientRect();
      return r.width * r.height;
    };
    let root = el;
    for (let i = 0; i < 3 && root.parentElement && root.parentElement !== document.body && area(root.parentElement) <= area(el) * 2.5; i++) root = root.parentElement;
    return [root, ...[...root.querySelectorAll("*")].slice(0, 120)].map((n) => `${one(n)}§${one(n, "::before")}§${one(n, "::after")}`).join("\n");
  });

/** 等捲動停下來（連續幾格 scrollY 沒變）。Tab 把焦點移到畫面外的元素時瀏覽器會自己捲過去，全站是平滑捲動，要等它捲完才看得出元素在不在畫面上 */
const scrollSettled = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        let last = scrollY;
        let same = 0;
        const t0 = performance.now();
        const tick = () => {
          if (scrollY === last) same++;
          else {
            same = 0;
            last = scrollY;
          }
          if (same >= 8 || performance.now() - t0 > 1500) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );

/** 桌機：滑鼠移上去有沒有回饋。find(page) 回要檢查的那個元素 */
const hoverStep = (name, find) => ({
  on: "desktop",
  name: `hover：${name}`,
  prep: async (page, h) => {
    await find(page).scrollIntoViewIfNeeded({ timeout: 8000 });
    await h.park();
  },
  before: async (page) => ({ sig: await styleSig(find(page)) }),
  act: (h) => h.hover(find(h.page)),
  expect: async (page, before) => (await styleSig(find(page))) !== before.sig || "滑鼠移上去樣式完全沒變（沒有 hover 回饋）",
  settle: 500,
});

const groups = [
  {
    path: "/",
    steps: [
      {
        on: "desktop",
        name: "Hero 名字：滑鼠移上去解碼",
        // 亂碼只播約 0.4 秒：先掛好觀察器再移滑鼠，事後才看得到「有沒有變過」（e2e/about-tabs.spec.ts 同一招）
        prep: (page) =>
          page.evaluate(() => {
            const h1 = document.querySelector("h1");
            const want = h1.textContent;
            h1.dataset.want = want;
            new MutationObserver(() => {
              if (h1.textContent !== want) h1.dataset.sawScramble = "";
            }).observe(h1, { characterData: true, childList: true, subtree: true });
          }),
        act: (h) => h.hover(h.page.locator("h1").first()),
        expect: async (p) => {
          const r = await p.evaluate(() => {
            const h1 = document.querySelector("h1");
            return { saw: h1.dataset.sawScramble === "", back: h1.textContent === h1.dataset.want };
          });
          return (r.saw && r.back) || (r.saw ? "名字變亂碼之後沒有解回來" : "名字沒有變亂碼");
        },
        settle: 1300,
      },
      {
        on: "desktop",
        name: "Hero 背景：滑鼠掃過去",
        prep: (_page, h) => h.park(),
        before: (p) => p.evaluate(() => ({ heroDraws: window.__pi.heroDraws ?? 0 })),
        // 從左下掃到右上再回來，約 1.6 秒：背景的線條會跟著滑鼠，這段時間 Hero 要一直在畫
        act: (h) => h.sweep([[0.12, 0.72], [0.88, 0.3], [0.2, 0.8]], 1600),
        expect: async (p, before) => {
          const n = (await p.evaluate(() => window.__pi.heroDraws ?? 0)) - before.heroDraws;
          return n >= 40 || `滑鼠在動的 2 秒裡 Hero 背景只畫了 ${n} 次`;
        },
        settle: 500,
      },
      { on: "desktop", name: "鍵盤 ?：快捷鍵提示打開", prep: (_page, h) => h.park(), act: (h) => h.key("?"), expect: async (p) => (await p.getByText("Keyboard Shortcuts").isVisible()) || "提示浮窗沒出現", settle: 700 },
      { on: "desktop", name: "鍵盤 Esc：快捷鍵提示關掉", act: (h) => h.key("Escape"), expect: async (p) => !(await p.getByText("Keyboard Shortcuts").isVisible()) || "提示浮窗還在", settle: 700 },
      { on: "desktop", name: "鍵盤 Ctrl+K：快速跳轉打開", act: (h) => h.key("Control+k"), expect: async (p) => (await p.evaluate(() => !!document.querySelector("dialog.quick-jump[open]"))) || "dialog 沒有打開", settle: 900 },
      {
        on: "desktop",
        name: "快速跳轉：打字搜尋",
        act: (h) => h.page.keyboard.type("radar", { delay: 90 }),
        expect: async (p) => {
          const n = await p.evaluate(() => document.querySelectorAll("dialog.quick-jump[open] a").length);
          return (n > 0 && n < 30) || `搜尋 radar 之後清單有 ${n} 個連結`;
        },
        settle: 900,
      },
      { on: "desktop", name: "鍵盤 Esc：快速跳轉關掉", act: (h) => h.key("Escape"), expect: async (p) => (await p.evaluate(() => !document.querySelector("dialog.quick-jump[open]"))) || "dialog 還開著", settle: 900 },
      { name: "首頁選單：打開", act: (h) => h.tap(visible(h.page, 'header button[aria-label="選單"]')), expect: async (p) => (await visible(p, 'header button[aria-label="選單"]').getAttribute("aria-expanded")) === "true" || "aria-expanded 沒變 true", settle: 900 },
      { name: "首頁選單：收起", act: (h) => h.tap(visible(h.page, 'header button[aria-label="選單"]')), expect: async (p) => (await visible(p, 'header button[aria-label="選單"]').getAttribute("aria-expanded")) === "false" || "aria-expanded 沒變 false", settle: 900 },
      { name: "快速跳轉：打開", act: (h) => h.tap(visible(h.page, 'button[aria-label^="快速跳轉"]')), expect: async (p) => (await p.evaluate(() => !!document.querySelector("dialog.modal[open]"))) || "dialog 沒有打開", settle: 900 },
      {
        name: "快速跳轉：點外面關掉",
        act: async (h) => {
          // 點遮罩（對話框外面）：左邊緣 12px（對話框左右各留 1rem），高度取對話框下方的空白，沒有就取最上面
          const { box, vh } = await h.page.evaluate(() => ({ box: document.querySelector("dialog.modal[open]")?.getBoundingClientRect().toJSON(), vh: innerHeight }));
          const y = box && box.bottom < vh - 40 ? Math.round((box.bottom + vh) / 2) : 12;
          await h.tapXY(box && box.left > 14 ? 8 : 12, y);
        },
        expect: async (p) => (await p.evaluate(() => !document.querySelector("dialog.modal[open]"))) || "dialog 還開著",
        settle: 900,
      },
      { name: "主題切換：換到另一個", act: (h) => h.tap(visible(h.page, 'button[aria-label^="切換亮色"]')), expect: async (p, before) => (await attr(p, "html", "data-theme")) !== before.theme || "data-theme 沒變", settle: 1300 },
      { name: "主題切換：換回來", act: (h) => h.tap(visible(h.page, 'button[aria-label^="切換亮色"]')), expect: async (p, before) => (await attr(p, "html", "data-theme")) !== before.theme || "data-theme 沒變", settle: 1300 },
      {
        on: "desktop",
        name: "導覽列：點「製作物」捲到作品區",
        act: (h) => h.tap(visible(h.page, 'header a[href$="#portfolio"]')),
        expect: async (p) => (await inView(p, "#portfolio")) || "作品區沒有捲進畫面",
        settle: 1500,
      },
      // 2026-12-07 首頁改版第二批：數字鍵 = 區塊編號（1 作品／2 工具／3 自介／4 記事／5 聯絡）
      { on: "desktop", name: "鍵盤 5：跳到連絡先", prep: (_page, h) => h.park(), act: (h) => h.key("5"), expect: async (p) => (await inView(p, "#contact")) || "連絡先沒有捲進畫面", settle: 1500 },
      { on: "desktop", name: "鍵盤 3：跳到自己紹介", act: (h) => h.key("3"), expect: async (p) => (await inView(p, "#about")) || "自己紹介沒有捲進畫面", settle: 1500 },
      {
        name: "返回頂端",
        prep: async (page) => {
          await page.evaluate(() => window.scrollTo({ top: 2600, behavior: "instant" }));
          await sleep(900);
        },
        act: (h) => h.tap(visible(h.page, 'button[aria-label="返回頂端"]')),
        expect: async (p) => (await p.evaluate(() => scrollY)) < 40 || "沒有回到頂端",
        settle: 1800,
      },
      {
        name: "作品卡 → 詳細頁（標題 morph）",
        prep: (page) => visible(page, '#portfolio a[href^="/projects/"]').scrollIntoViewIfNeeded(),
        act: (h) => h.tap(visible(h.page, '#portfolio a[href^="/projects/"]')),
        expect: async (p) => (await p.evaluate(() => location.pathname.startsWith("/projects/"))) || "沒有進到作品頁",
        settle: 1800,
      },
    ],
  },
  {
    // 桌機：首頁重新載入一次（上一組最後一步換到作品頁了），看滑鼠移上去有沒有回饋、鍵盤走不走得到
    path: "/",
    on: "desktop",
    steps: [
      hoverStep("導覽列連結", (p) => visible(p, 'header a[href$="#about"]')),
      hoverStep("快速跳轉鈕", (p) => visible(p, 'button[aria-label^="快速跳轉"]')),
      hoverStep("主題切換鈕", (p) => visible(p, 'button[aria-label^="切換亮色"]')),
      hoverStep("選單鈕", (p) => visible(p, 'header button[aria-label="選單"]')),
      hoverStep("作品卡", (p) => visible(p, '#portfolio a[href^="/projects/"]')),
      hoverStep("連絡先的 Email 鈕", (p) => visible(p, "#contact button")),
      hoverStep("連絡先的連結", (p) => visible(p, "#contact a[href]")),
      hoverStep("頁尾連結", (p) => visible(p, "footer a[href]")),
      {
        name: "Tab 鍵：走 15 個元素都看得到對焦框",
        prep: async (page, h) => {
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
          await h.park();
          await page.evaluate(() => document.activeElement?.blur?.());
        },
        act: async (h) => {
          h.scratch.focus = [];
          for (let i = 0; i < 15; i++) {
            await h.key("Tab");
            await scrollSettled(h.page);
            h.scratch.focus.push(
              await h.page.evaluate(() => {
                const el = document.activeElement;
                if (!el || el === document.body) return null;
                const cs = getComputedStyle(el);
                const r = el.getBoundingClientRect();
                return {
                  el: `${el.tagName.toLowerCase()}${el.getAttribute("aria-label") ? `[${el.getAttribute("aria-label")}]` : ""}「${(el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 14)}」`,
                  ring: (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== "none",
                  onScreen: r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
                };
              }),
            );
          }
        },
        expect: async (_p, _before, h) => {
          const f = h.scratch.focus ?? [];
          const lost = f.filter((x) => !x).length;
          const noRing = f.filter((x) => x && !x.ring).map((x) => x.el);
          const off = f.filter((x) => x && !x.onScreen).map((x) => x.el);
          if (lost > 2) return `按了 15 次 Tab，有 ${lost} 次焦點不在任何元素上`;
          if (noRing.length) return `沒有對焦框：${noRing.slice(0, 5).join("、")}`;
          if (off.length) return `焦點跑到畫面外：${off.slice(0, 5).join("、")}`;
          return true;
        },
        settle: 400,
      },
    ],
  },
  {
    // 2026-12-07 首頁改版第二批 #4：About 的四個分頁搬到 /about（首頁只留精簡版）
    path: "/about",
    steps: [
      {
        name: "About 分頁：切到技能",
        prep: (page) => page.locator('#about [role="tab"]', { hasText: "技能" }).first().scrollIntoViewIfNeeded(),
        act: (h) => h.tap(h.page.locator('#about [role="tab"]', { hasText: "技能" }).first()),
        expect: async (p) => (await p.locator('#about [role="tab"]', { hasText: "技能" }).first().getAttribute("aria-selected")) === "true" || "分頁沒切過去",
        settle: 900,
      },
      {
        name: "About 技能分類：展開",
        prep: (page) => visible(page, "#about details.disclosure:not([open]) > summary").scrollIntoViewIfNeeded(),
        act: (h) => h.tap(visible(h.page, "#about details.disclosure:not([open]) > summary")),
        expect: async (p, before) => (await p.evaluate(() => [...document.querySelectorAll("#about details.disclosure[open]")].filter((d) => d.checkVisibility()).length)) > before.aboutOpen || "沒有多一個打開的 details",
        before: (p) => p.evaluate(() => ({ aboutOpen: [...document.querySelectorAll("#about details.disclosure[open]")].filter((d) => d.checkVisibility()).length })),
        settle: 900,
      },
      {
        name: "About 分頁：切到足跡",
        prep: (page) => page.locator('#about [role="tab"]', { hasText: "足跡" }).first().scrollIntoViewIfNeeded(),
        act: (h) => h.tap(h.page.locator('#about [role="tab"]', { hasText: "足跡" }).first()),
        expect: async (p) => (await p.locator('#about [role="tab"]', { hasText: "足跡" }).first().getAttribute("aria-selected")) === "true" || "分頁沒切過去",
        settle: 1200,
      },
      hoverStep("About 沒選到的分頁", (p) => visible(p, '#about [role="tab"][aria-selected="false"]')),
    ],
  },
  {
    // 2026-12-07 首頁改版第二批 #3：作品篩選搬到 /projects（首頁只放 4 件精選）
    path: "/projects",
    steps: [
      {
        name: "作品篩選：選一個標籤",
        prep: (page) => visible(page, '#portfolio button[aria-pressed="false"]').scrollIntoViewIfNeeded(),
        act: (h) => h.tap(visible(h.page, '#portfolio button[aria-pressed="false"]')),
        expect: async (p) => (await p.evaluate(() => [...document.querySelectorAll('#portfolio button[aria-pressed="true"]')].some((b) => b.offsetParent))) || "沒有按鈕變 aria-pressed=true",
        settle: 1000,
      },
      {
        name: "作品篩選：取消",
        act: (h) => h.tap(visible(h.page, '#portfolio button[aria-pressed="true"]')),
        expect: async (p) => (await p.evaluate(() => ![...document.querySelectorAll('#portfolio button[aria-pressed="true"]')].some((b) => !b.textContent.trim().startsWith("全部")))) || "標籤還選著",
        settle: 1000,
      },
      hoverStep("作品篩選標籤", (p) => visible(p, '#portfolio button[aria-pressed="false"]')),
      hoverStep("作品卡", (p) => visible(p, '#portfolio a[href^="/projects/"]')),
    ],
  },
  {
    path: "/blog",
    steps: [
      {
        name: "記事：系列卡展開",
        // 2026-12-01 改版：系列從卡片格線（div）變成一個系列一列的 <ul>
        prep: (page) => visible(page, "#blog-series ~ ul details > summary").scrollIntoViewIfNeeded(),
        act: (h) => h.tap(visible(h.page, "#blog-series ~ ul details > summary")),
        expect: async (p) => (await p.evaluate(() => document.querySelector("#blog-series ~ ul details")?.open)) || "沒有展開",
        settle: 900,
      },
      {
        name: "記事：搜尋",
        prep: (page) => page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" })),
        act: async (h) => {
          await h.tap(h.page.locator("#blog-search"));
          await h.page.keyboard.type("Next", { delay: 120 });
        },
        expect: async (p) => {
          await p.waitForFunction(() => document.querySelectorAll("#blog-search ~ ul li").length > 0, null, { timeout: 8000 }).catch(() => {});
          return (await p.evaluate(() => document.querySelectorAll("#blog-search ~ ul li").length)) > 0 || "沒有搜尋結果";
        },
        settle: 1500,
      },
      { name: "子頁選單：打開", act: (h) => h.tap(visible(h.page, 'button[aria-label="選單"]')), expect: async (p) => (await visible(p, 'button[aria-label="選單"]').getAttribute("aria-expanded")) === "true" || "aria-expanded 沒變 true", settle: 900 },
      { name: "子頁選單：收起", act: (h) => h.tap(visible(h.page, 'button[aria-label="選單"]')), expect: async (p) => (await visible(p, 'button[aria-label="選單"]').getAttribute("aria-expanded")) === "false" || "aria-expanded 沒變 false", settle: 900 },
      hoverStep("記事的文章連結", (p) => visible(p, 'main a[href^="/blog/"]')),
      hoverStep("記事的主題連結", (p) => visible(p, 'nav[aria-labelledby="blog-topics"] a[href^="/blog/tags/"]')),
      // 2026-12-01 改版：主題不再收在 <details>「依主題」裡，攤成一排（手機左右滑）、點了到 /blog/tags/<slug>；這步會換頁，放最後
      {
        name: "記事：點主題換到主題頁",
        prep: (page) => page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" })),
        act: (h) => h.tap(visible(h.page, 'nav[aria-labelledby="blog-topics"] a[href^="/blog/tags/"]')),
        expect: async (p) => {
          await p.waitForURL((u) => u.pathname.startsWith("/blog/tags/"), { timeout: 8000 }).catch(() => {});
          return (await p.evaluate(() => location.pathname.startsWith("/blog/tags/") && !!document.querySelector('nav[aria-labelledby="blog-topics"] [aria-current="page"]'))) || "沒有換到主題頁";
        },
        settle: 1500,
      },
    ],
  },
  {
    path: "/blog/task-scheduler-72-hours",
    steps: [
      hoverStep("複製程式碼鈕", (p) => visible(p, 'button[aria-label="複製程式碼"]')),
      hoverStep("文章內文的連結", (p) => visible(p, "main p a[href]")),
      {
        name: "文章：目錄展開",
        prep: (page) => page.locator("summary", { hasText: "目錄" }).first().scrollIntoViewIfNeeded(),
        act: (h) => h.tap(h.page.locator("summary", { hasText: "目錄" }).first()),
        expect: async (p) => (await p.locator("summary", { hasText: "目錄" }).first().evaluate((s) => s.parentElement.open)) || "沒有展開",
        settle: 900,
      },
      hoverStep("上一篇／下一篇", (p) => visible(p, 'nav[aria-label="上一篇／下一篇"] a')),
      {
        name: "文章：下一篇（方向動畫）",
        prep: (page) => visible(page, 'nav[aria-label="上一篇／下一篇"] a').scrollIntoViewIfNeeded(),
        act: (h) => h.tap(visible(h.page, 'nav[aria-label="上一篇／下一篇"] a')),
        expect: async (p) => {
          await p.waitForURL((u) => u.pathname !== "/blog/task-scheduler-72-hours", { timeout: 8000 }).catch(() => {});
          return (await p.evaluate(() => location.pathname !== "/blog/task-scheduler-72-hours")) || "沒有換到另一篇";
        },
        settle: 1800,
      },
    ],
  },
  {
    path: "/tools/election-map",
    steps: [
      {
        name: "選舉地圖：切到總統",
        act: (h) => h.tap(h.page.locator(".elx-seg button", { hasText: "總統" }).first()),
        expect: async (p) => {
          await p.waitForFunction(() => [...document.querySelectorAll(".elx-seg button")].some((b) => b.textContent.includes("總統") && b.getAttribute("aria-pressed") === "true"), null, { timeout: 8000 }).catch(() => {});
          return (await p.locator(".elx-seg button", { hasText: "總統" }).first().getAttribute("aria-pressed")) === "true" || "沒有切過去";
        },
        settle: 2000,
      },
      // 底部抽屜是手機版面才有的（桌機明細在旁邊，沒有這顆按鈕）
      { on: "touch", name: "選舉地圖：明細抽屜打開", act: (h) => h.tap(visible(h.page, "button.elx-tog")), expect: async (p) => (await p.evaluate(() => document.querySelector(".elx-panel")?.classList.contains("elx-open"))) || "抽屜沒打開", settle: 1000 },
      { on: "touch", name: "選舉地圖：明細抽屜收起", act: (h) => h.tap(visible(h.page, "button.elx-tog")), expect: async (p) => (await p.evaluate(() => !document.querySelector(".elx-panel")?.classList.contains("elx-open"))) || "抽屜沒收起", settle: 1000 },
      hoverStep("選舉地圖的資料集按鈕", (p) => visible(p, '.elx-seg button[aria-pressed="false"]')),
    ],
  },
];

/** 這種裝置要跑的步驟（照 --only 過濾）：[{ path, steps }]。kind："phone" 跑沒標記的＋touch；"desktop" 跑沒標記的＋desktop */
export function stepsFor(kind, only = []) {
  const mine = kind === "desktop" ? "desktop" : "touch";
  return groups
    .filter((g) => !g.on || g.on === mine)
    .map((g) => ({ path: g.path, steps: g.steps.filter((s) => (!s.on || s.on === mine) && (!only.length || only.some((o) => s.name.includes(o)))) }))
    .filter((g) => g.steps.length);
}

/** 一組一組跑（一組＝開一個分頁、載入一頁、照順序做完那一頁的步驟）。回傳每一步的結果 */
export async function runInteract(context, o, target) {
  const results = [];
  for (const g of stepsFor(target.kind, o.only)) {
    const page = await target.newTab(context);
    const errs = [];
    page.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 200)));
    page.on("pageerror", (e) => errs.push(`例外：${String(e.message ?? e).slice(0, 200)}`));
    await page.addInitScript(instrument, { dark: o.dark });
    if (target.heroGpu) await page.addInitScript(heroGpuCounter);
    if (o.dark) await page.emulateMedia({ colorScheme: "dark" });
    const cdp = await context.newCDPSession(page);
    const getCdp = async () => cdp;
    const h = target.input(page, cdp);
    try {
      if (o.watchDeploy) await waitForDeploy(); // 正式站正在部署就先等：重啟那幾秒打到的是錯誤頁（見 lib/deploy-lock.mjs）
      await target.beforeLoad?.(page, getCdp);
      await page.goto(o.base + g.path, { waitUntil: "load", timeout: 60_000 });
      await sleep(3000);
      for (const s of g.steps) {
        const r = { page: g.path, name: s.name };
        try {
          if (s.prep) {
            await s.prep(page, h);
            await sleep(700);
          }
          const before = { theme: await attr(page, "html", "data-theme"), ...(s.before ? await s.before(page, h) : {}) };
          const nErr = errs.length;
          const sf = await target.frames(page, getCdp);
          await page.evaluate(() => {
            window.__pi.t0 = performance.now();
          });
          await sf?.clear();
          await s.act(h);
          await sleep(s.settle);
          r.screen = (await sf?.read()) ?? null;
          Object.assign(r, await page.evaluate(collect).catch(() => ({ note: "換頁了，主執行緒數字在新頁量不到" })));
          const ok = await s.expect(page, before, h);
          r.ok = ok === true;
          if (!r.ok) r.why = ok;
          r.errors = errs.slice(nErr);
          r.shot = `${String(results.length + 1).padStart(2, "0")}-${s.name.replace(/[\\/:*?"<>|（）→ ：「」+]+/g, "_")}${o.dark ? "-dark" : ""}.png`;
          await page.screenshot({ path: path.join(o.out, r.shot), timeout: 30_000 });
        } catch (e) {
          r.ok = false;
          r.why = String(e.message ?? e).split("\n")[0].slice(0, 200);
        }
        results.push(r);
        console.log(line(r, target.kind));
      }
    } finally {
      await cdp.detach().catch(() => {});
      await page.close().catch(() => {});
    }
  }
  return results;
}

// ── 瀏覽器端（page.evaluate／addInitScript 會把函式原文送過去，不能用到這支檔案的其他東西）──────────────

/** 頁面腳本之前：Event Timing（回應時間）、長動畫影格；主題只記在記憶體（不改裝置存的設定）；不計入網站統計 */
function instrument({ dark }) {
  try {
    if (/(^|\.)kbs0830\.com$|^localhost$|^127\.0\.0\.1$/.test(location.hostname)) localStorage.setItem("kbs-not-me", "1");
  } catch {}
  const get = Storage.prototype.getItem;
  const set = Storage.prototype.setItem;
  let theme; // ThemeToggle 會 setItem("theme")：只記在這個分頁
  Storage.prototype.getItem = function (k) {
    if (this === window.localStorage && k === "theme") return theme ?? (dark ? "dark" : get.call(this, k));
    return get.call(this, k);
  };
  Storage.prototype.setItem = function (k, val) {
    if (this === window.localStorage && k === "theme") {
      theme = String(val);
      return;
    }
    return set.call(this, k, val);
  };
  const v = (window.__pi = { t0: 0, events: [], loaf: [] });
  const obs = (opts, fn) => {
    try {
      new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe(opts);
    } catch {}
  };
  obs({ type: "event", durationThreshold: 16, buffered: true }, (e) => v.events.push({ t: e.startTime, name: e.name, d: Math.round(e.duration) }));
  obs({ type: "long-animation-frame", buffered: true }, (e) =>
    v.loaf.push({
      t: e.startTime,
      d: Math.round(e.duration),
      render: e.renderStart ? Math.round(e.startTime + e.duration - e.renderStart) : 0, // 樣式＋版面＋繪製
      style: e.styleAndLayoutStart ? Math.round(e.startTime + e.duration - e.styleAndLayoutStart) : 0, // 其中樣式＋版面
      scripts: (e.scripts ?? []).toSorted((a, b) => b.duration - a.duration).slice(0, 3).map((x) => `${Math.round(x.duration)}ms${x.forcedStyleAndLayoutDuration > 5 ? `（其中強制重算樣式／版面 ${Math.round(x.forcedStyleAndLayoutDuration)}ms）` : ""} ${x.invoker || x.invokerType} ${(x.sourceURL || "").split("/").at(-1).slice(0, 30)}${x.sourceFunctionName ? ` ${x.sourceFunctionName}` : ""}`),
      // 這一格的時間線：第一個 script 開始前等了多久、所有 script 加總、從 script 結束到開始畫面更新之間空了多久
      gapBeforeRender: e.renderStart ? Math.round(e.renderStart - e.startTime - (e.scripts ?? []).reduce((n, x) => n + x.duration, 0)) : 0,
    }),
  );
}

/** 這一步（t0 之後）的回應時間與長影格 */
function collect() {
  const v = window.__pi;
  const ev = v.events.filter((e) => e.t >= v.t0 - 5 && /pointer|touch|click|key/.test(e.name));
  const lf = v.loaf.filter((e) => e.t >= v.t0 - 5);
  return {
    responseMs: ev.length ? Math.max(...ev.map((e) => e.d)) : 0, // 0＝都 <16ms（Event Timing 不回報更短的）
    responseBy: ev.toSorted((a, b) => b.d - a.d)[0]?.name ?? "",
    loaf50: lf.filter((e) => e.d > 50).length,
    loafMax: lf.length ? Math.max(...lf.map((e) => e.d)) : 0,
    loafWorst: lf.toSorted((a, b) => b.d - a.d)[0] ?? null, // 最長那一格：script 跑多久、樣式／版面、繪製各多久
  };
}

// ── 輸出 ──────────────────────────────────────────

/** 終端機每一步一行。kind 只影響「螢幕」那一段怎麼寫：桌機的掉格數是 Chrome 自己判定的，可以信；手機的看停頓 */
export function line(r, kind = "phone") {
  if (!r.screen && r.why && !("responseMs" in r)) return `✗ ${r.name}：${r.why}`;
  const sc = !r.screen ? "螢幕 ?" : kind === "desktop" ? `螢幕 ${r.screen.frames} 格、掉格 ${r.screen.janky}、最長間隔 ${r.screen.maxMs}ms` : `螢幕 ${r.screen.frames} 格、最長間隔 ${r.screen.maxMs}ms、>50ms 停頓 ${r.screen.stalls}`;
  const resp = r.responseMs ? `${r.responseMs}ms（${r.responseBy}）` : "<16ms";
  const w = r.loafWorst && r.loafWorst.d > 50 ? `
    └ 最長影格 ${r.loafWorst.d}ms：樣式＋版面＋繪製 ${r.loafWorst.render}ms（樣式＋版面 ${r.loafWorst.style}ms）${r.loafWorst.scripts.length ? `；script ${r.loafWorst.scripts.join("、")}` : "；沒有 script"}；沒算到 script 的時間 ${r.loafWorst.gapBeforeRender}ms` : "";
  return `${r.ok ? "✓" : "✗"} ${r.name.padEnd(22)} 回應 ${resp}｜${sc}｜主執行緒 >50ms ${r.loaf50 ?? "?"}（最長 ${r.loafMax ?? "?"}ms）${r.errors?.length ? `｜錯誤 ${r.errors.length}` : ""}${r.ok ? "" : `｜${r.why}`}${w}`;
}

/**
 * summary.md 全文。title：「手機按鈕／動畫檢查」之類；notes：開頭多加的幾行說明（每行一個字串，不含 "- "）
 * @param {any[]} results
 * @param {{ title: string, stamp: string, base: string, dark: boolean, kind?: string, notes?: string[] }} opts
 */
export function summary(results, { title, stamp, base, dark, kind = "phone", notes = [] }) {
  const rows = results
    .map(
      (r) =>
        `| ${r.name} | ${r.ok ? "✓" : `✗ ${String(r.why ?? "").replaceAll("|", "／")}`} | ${r.responseMs ? `${r.responseMs}（${r.responseBy}）` : "<16"} | ${r.screen ? (kind === "desktop" ? `${r.screen.frames}／${r.screen.janky}／${r.screen.maxMs}` : `${r.screen.frames}／${r.screen.maxMs}／${r.screen.stalls}`) : "—"} | ${r.loaf50 ?? "—"}（${r.loafMax ?? "—"}） | ${r.errors?.length ? r.errors.join("；").replaceAll("|", "／") : "—"} |`,
    )
    .join("\n");
  const screenNote = kind === "desktop" ? "螢幕：動畫時間窗內 Chrome 合成器畫出來的影格數／掉格數（Chrome 判定會影響順暢度的）／最長一次有掉格的更新間隔 ms" : "螢幕：動畫時間窗內 SurfaceFlinger 的影格數／最長間隔 ms／>50ms 停頓次數";
  return `# ${title} ${stamp}

- 網站：${base}${dark ? "（深色模式）" : ""}
${notes.map((n) => `- ${n}\n`).join("")}- 回應：Event Timing（跟 INP 同一種量法），<16 表示不到 16ms（瀏覽器不回報更短的）。${screenNote}

| 步驟 | 結果 | 回應 ms | 螢幕：${kind === "desktop" ? "影格／掉格／最長間隔" : "影格／最長間隔／停頓"} | 主執行緒 >50ms（最長） | 錯誤 |
|---|---|---|---|---|---|
${rows}
`;
}
