// 手機實機的按鈕／動畫檢查（2026-11-30，使用者：「連黑暗模式跟各個按鈕動畫都要測試」）。
// phone-check.mjs 量的是「載入＋捲動」；這支在 Galaxy A21s 的真 Chrome 上，用真的觸控（CDP Input.dispatchTouchEvent）一顆一顆按：
// 選單、Ctrl+K 快速跳轉、主題切換（整頁 View Transition 圓形擴散）、About 技能展開、作品篩選、返回頂端、作品卡進詳細頁、
// 記事的主題／系列展開、搜尋、子頁選單、文章目錄、下一篇（方向動畫）、選舉地圖切資料集與底部抽屜。
//
// 每一步記：
//   - 按了之後狀態有沒有真的變（aria-expanded、<dialog open>、<details open>、data-theme、網址…）——沒變就是壞了
//   - 回應時間：Event Timing（跟 INP 同一種量法，從手指放開到下一次畫面），只記 ≥16ms 的
//   - 螢幕實際送出的影格（SurfaceFlinger）：最長間隔、超過 50ms 的停頓次數。Chrome 沒變化就不出影格，首頁 Hero 又固定 30fps，
//     所以「掉格數」在這裡不準，看停頓
//   - 主執行緒長動畫影格（>50ms）、console 錯誤／頁面例外；動畫跑完截一張圖
// 不按「這篇有幫到你嗎」（會寫進正式站的回饋資料）。主題切換會寫 localStorage.theme：腳本開的分頁裡改成只記在記憶體，不會改到手機上存的設定。
//
// 用法：node scripts/phone-interact.mjs [--base https://kbs0830.com] [--dark] [--only 選單,主題] [--serial <adb 裝置>] [--model SM-A217F] [--out <資料夾>]
//   --dark：整輪用深色模式（同 phone-check 的 --dark，只在腳本的分頁裡生效）
//   --only：只跑名稱含這些字的步驟（逗號分隔）
//   --base http://localhost:<port>：測還沒部署的版本（自動 adb reverse），同 phone-check
// 前提同 phone-check：手機亮著、解鎖、Chrome 開著；別的程式正連著這支手機的 DevTools 就停下。
// 輸出：--out（預設 <暫存>/kbs0830-phone/interact-<時間>）裡的截圖、results.json、summary.md。

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { pickDevice, unstickEmptyTabs, waitForDeploy } from "./lib/android.mjs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : fallback;
};
const base = arg("base", "https://kbs0830.com").replace(/\/$/, "");
const dark = process.argv.includes("--dark");
const only = arg("only", "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const out = arg("out", path.join(os.tmpdir(), "kbs0830-phone", `interact-${stamp}`));
fs.mkdirSync(out, { recursive: true });

let dev;
try {
  dev = pickDevice({ serial: arg("serial"), model: arg("model", process.argv.includes("--serial") ? undefined : "SM-A217F") });
} catch (e) {
  console.error(e.message);
  process.exit(2);
}
const busy = dev.busy();
if (busy.length) {
  console.error(`別的程式正連著這支手機的 Chrome DevTools（${busy.map((b) => `tcp:${b.port} ← PID ${b.pids.join("/")}`).join("、")}），等它跑完再來。`);
  process.exit(3);
}
dev.keepAwake(); // 測試期間不休眠；結束（含出錯、Ctrl+C）自動關螢幕，免得手機一直亮著烙印
const awake = dev.awake();
if (!awake.ok) {
  console.error(`手機${awake.why}：先解鎖、保持亮著，再跑一次。`);
  process.exit(2);
}
if (!dev.chromeFocused()) {
  dev.shell("am start -n com.android.chrome/com.google.android.apps.chrome.Main");
  await sleep(2500);
}

const local = (() => {
  const u = new URL(base);
  return ["localhost", "127.0.0.1"].includes(u.hostname) ? Number(u.port || 80) : 0;
})();
let reverse;
if (local) {
  const ok = await fetch(base, { signal: AbortSignal.timeout(8000) }).then(
    (r) => r.ok,
    () => false,
  );
  if (!ok) {
    console.error(`桌機的 ${base} 沒有回應：先 \`node scripts/test-server.js start\`。`);
    process.exit(1);
  }
  reverse = dev.reverse(local);
}

// ── 步驟 ──────────────────────────────────────────
// act(h)：做動作；expect(page)：回傳 true 或「哪裡不對」的字串；settle：動畫要等多久（量影格的時間窗）
const visible = (page, css) => page.locator(css).filter({ visible: true }).first();
const attr = (page, css, name) => page.evaluate(([c, n]) => document.querySelector(c)?.getAttribute(n) ?? null, [css, name]);
const groups = [
  {
    path: "/",
    steps: [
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
    path: "/blog",
    steps: [
      { name: "記事：依主題展開", act: (h) => h.tap(visible(h.page, "details.mb-12 > summary")), expect: async (p) => (await p.evaluate(() => document.querySelector("details.mb-12")?.open)) || "沒有展開", settle: 900 },
      {
        name: "記事：系列卡展開",
        prep: (page) => visible(page, "#blog-series ~ div details > summary").scrollIntoViewIfNeeded(),
        act: (h) => h.tap(visible(h.page, "#blog-series ~ div details > summary")),
        expect: async (p) => (await p.evaluate(() => document.querySelector("#blog-series ~ div details")?.open)) || "沒有展開",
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
    ],
  },
  {
    path: "/blog/task-scheduler-72-hours",
    steps: [
      {
        name: "文章：目錄展開",
        prep: (page) => page.locator("summary", { hasText: "目錄" }).first().scrollIntoViewIfNeeded(),
        act: (h) => h.tap(h.page.locator("summary", { hasText: "目錄" }).first()),
        expect: async (p) => (await p.locator("summary", { hasText: "目錄" }).first().evaluate((s) => s.parentElement.open)) || "沒有展開",
        settle: 900,
      },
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
      { name: "選舉地圖：明細抽屜打開", act: (h) => h.tap(visible(h.page, "button.elx-tog")), expect: async (p) => (await p.evaluate(() => document.querySelector(".elx-panel")?.classList.contains("elx-open"))) || "抽屜沒打開", settle: 1000 },
      { name: "選舉地圖：明細抽屜收起", act: (h) => h.tap(visible(h.page, "button.elx-tog")), expect: async (p) => (await p.evaluate(() => !document.querySelector(".elx-panel")?.classList.contains("elx-open"))) || "抽屜沒收起", settle: 1000 },
    ],
  },
];

// ── 跑 ──────────────────────────────────────────
const fwd = dev.forwardDevtools();
const results = [];
let browser;
try {
  await unstickEmptyTabs(fwd.port);
  browser = await chromium.connectOverCDP(`http://localhost:${fwd.port}`, { timeout: 60_000 });
  const context = browser.contexts()[0];
  for (const g of groups) {
    const steps = g.steps.filter((s) => !only.length || only.some((o) => s.name.includes(o)));
    if (!steps.length) continue;
    const page = await context.newPage();
    // 不送 Web Vitals 回報（2026-12-01）：這支打正式站時，回報會被記成「真實訪客」——/stats 跟元素歸因裡 A21s 的快速跳轉 600ms、捲到底才算的 LCP 6.2 秒都是測試按出來的
    // 回 204 而不是 abort()：abort 的請求會被算成「失敗請求」，每頁多 5 筆（LCP、CLS、INP…各一筆；2026-12-01 全站掃描每頁都是 5）
    await page.route("**/api/web-vitals", (r) => r.fulfill({ status: 204, body: "" }));
    await page.bringToFront();
    await page.waitForLoadState("load").catch(() => {});
    await sleep(800);
    const errs = [];
    page.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 200)));
    page.on("pageerror", (e) => errs.push(`例外：${String(e.message ?? e).slice(0, 200)}`));
    await page.addInitScript(instrument, { dark });
    if (dark) await page.emulateMedia({ colorScheme: "dark" });
    const cdp = await context.newCDPSession(page);
    const h = {
      page,
      async tapXY(x, y) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        await sleep(70);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      },
      async tap(loc) {
        await loc.scrollIntoViewIfNeeded({ timeout: 8000 });
        const b = await loc.boundingBox();
        if (!b) throw new Error("找不到要按的元素（不在畫面上）");
        await h.tapXY(Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2));
      },
    };
    try {
      if (!local) await waitForDeploy(); // 正式站正在部署就先等：重啟那幾秒打到的是錯誤頁（見 lib/android.mjs）
      await page.goto(base + g.path, { waitUntil: "load", timeout: 60_000 });
      await sleep(3000);
      for (const s of steps) {
        const r = { page: g.path, name: s.name };
        try {
          if (s.prep) {
            await s.prep(page);
            await sleep(700);
          }
          const before = { theme: await attr(page, "html", "data-theme"), ...(s.before ? await s.before(page) : {}) };
          const nErr = errs.length;
          const sf = dev.frames();
          await page.evaluate(() => {
            window.__pi.t0 = performance.now();
          });
          sf?.clear();
          await s.act(h);
          await sleep(s.settle);
          r.screen = sf?.read() ?? null;
          Object.assign(r, await page.evaluate(collect).catch(() => ({ note: "換頁了，主執行緒數字在新頁量不到" })));
          const ok = await s.expect(page, before);
          r.ok = ok === true;
          if (!r.ok) r.why = ok;
          r.errors = errs.slice(nErr);
          r.shot = `${String(results.length + 1).padStart(2, "0")}-${s.name.replace(/[\\/:*?"<>|（）→ ：]+/g, "_")}${dark ? "-dark" : ""}.png`;
          await page.screenshot({ path: path.join(out, r.shot), timeout: 30_000 });
        } catch (e) {
          r.ok = false;
          r.why = String(e.message ?? e).split("\n")[0].slice(0, 200);
        }
        results.push(r);
        console.log(line(r));
      }
    } finally {
      await cdp.detach().catch(() => {});
      await page.close().catch(() => {});
    }
  }
} finally {
  await browser?.close().catch(() => {});
  fwd.remove();
  reverse?.remove();
}

fs.writeFileSync(path.join(out, "results.json"), JSON.stringify({ base, dark, results }, null, 2));
fs.writeFileSync(path.join(out, "summary.md"), summary());
const bad = results.filter((r) => !r.ok || r.errors?.length);
console.log(`\n${results.length} 步，${bad.length ? `⚠️ ${bad.length} 步有問題` : "全部正常"}。截圖、results.json、summary.md：${out}`);
if (bad.length) process.exitCode = 1;

// ── 瀏覽器端 ──────────────────────────────────────
/** 頁面腳本之前：Event Timing（回應時間）、長動畫影格；主題只記在記憶體（不改手機存的設定）；不計入網站統計 */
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

function line(r) {
  if (!r.screen && r.why && !("responseMs" in r)) return `✗ ${r.name}：${r.why}`;
  const sc = r.screen ? `螢幕 ${r.screen.frames} 格、最長間隔 ${r.screen.maxMs}ms、>50ms 停頓 ${r.screen.stalls}` : "螢幕 ?";
  const resp = r.responseMs ? `${r.responseMs}ms（${r.responseBy}）` : "<16ms";
  const w = r.loafWorst && r.loafWorst.d > 50 ? `
    └ 最長影格 ${r.loafWorst.d}ms：樣式＋版面＋繪製 ${r.loafWorst.render}ms（樣式＋版面 ${r.loafWorst.style}ms）${r.loafWorst.scripts.length ? `；script ${r.loafWorst.scripts.join("、")}` : "；沒有 script"}；沒算到 script 的時間 ${r.loafWorst.gapBeforeRender}ms` : "";
  return `${r.ok ? "✓" : "✗"} ${r.name.padEnd(22)} 回應 ${resp}｜${sc}｜主執行緒 >50ms ${r.loaf50 ?? "?"}（最長 ${r.loafMax ?? "?"}ms）${r.errors?.length ? `｜錯誤 ${r.errors.length}` : ""}${r.ok ? "" : `｜${r.why}`}${w}`;
}

function summary() {
  const rows = results
    .map(
      (r) =>
        `| ${r.name} | ${r.ok ? "✓" : `✗ ${String(r.why ?? "").replace(/\|/g, "／")}`} | ${r.responseMs ? `${r.responseMs}（${r.responseBy}）` : "<16"} | ${r.screen ? `${r.screen.frames}／${r.screen.maxMs}／${r.screen.stalls}` : "—"} | ${r.loaf50 ?? "—"}（${r.loafMax ?? "—"}） | ${r.errors?.length ? r.errors.join("；").replace(/\|/g, "／") : "—"} |`,
    )
    .join("\n");
  return `# 手機按鈕／動畫檢查 ${stamp}

- 網站：${base}${dark ? "（深色模式）" : ""}
- 回應：Event Timing（跟 INP 同一種量法），<16 表示不到 16ms（瀏覽器不回報更短的）。螢幕：動畫時間窗內 SurfaceFlinger 的影格數／最長間隔 ms／>50ms 停頓次數

| 步驟 | 結果 | 回應 ms | 螢幕：影格／最長間隔／停頓 | 主執行緒 >50ms（最長） | 錯誤 |
|---|---|---|---|---|---|
${rows}
`;
}
