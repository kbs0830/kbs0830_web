// 逐頁檢查的本體：phone-check.mjs（Galaxy A21s 上真的 Chrome）跟 desktop-check.mjs（桌機裝的 Chrome＋真顯卡）跑的是同一套
// （2026-12-01，使用者：「手機都可以跑測試了，電腦是不是也可以跑同一套東西？」）。原本整段寫在 phone-check.mjs 裡，搬出來共用。
//
// 每頁量：LCP（＋是哪個元素）／CLS（＋誰被推）、TTFB／載入時間、橫向溢出；待機 3 秒的 rAF fps、Hero 背景每秒實際畫幾次、rAF 回呼每秒花幾 ms；
// 捲動（CDP Input.synthesizeScrollGesture，走瀏覽器真的輸入路徑：手機是觸控、桌機是滾輪）兩遍的 fps 與慢影格；長動畫影格；
// console 錯誤／警告、頁面例外、失敗的請求；JS heap、傳輸量；截圖（一個螢幕高一張）；UX（太小的字、被裁掉的字）；--axe 時跑 axe。
//
// 裝置的差別收在 target 裡（見 PageTarget），這支不知道自己跑在哪種裝置上：
//   手機 → scripts/phone-check.mjs 組（adb、SurfaceFlinger、觸控）；桌機 → scripts/lib/desktop.mjs 的 openDesktop()（trace、滾輪、CPU 降速）。
// 參數（--base、--paths、--sitemap、--quick、--cold、--dark、--axe、--shots、--css、--reduced-motion、--as-visitor、--out）兩邊一樣，說明在各自的進入點。

import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import AxeBuilder from "@axe-core/playwright";
import { arg, flag } from "./cli.mjs";
import { deploying, waitForDeploy } from "./deploy-lock.mjs";

/**
 * @typedef {object} PageTarget 裝置那一層
 * @property {"phone" | "desktop"} kind
 * @property {(context: import("@playwright/test").BrowserContext) => Promise<import("@playwright/test").Page>} newTab 開一個量測用的分頁（已經擋掉 Web Vitals 回報）
 * @property {(page: import("@playwright/test").Page, getCdp: () => Promise<import("@playwright/test").CDPSession>) => any} frames
 *   螢幕實際送出的影格：回 { clear(), read() }（可以是 async）或 null。手機讀 SurfaceFlinger，桌機錄一段 trace
 * @property {"touch" | "mouse"} gesture 捲動用哪種輸入
 * @property {number} minFontPx 小於這個算「字太小」（手機 11；桌機 10——設計上桌機的小標就是 10px）
 * @property {boolean} [heroGpu] Hero 是 WebGL／WebGPU 畫的（桌機）：多裝一組計數器（heroGpuCounter）。手機的 Canvas 2D 版不需要
 * @property {(file: string, page: import("@playwright/test").Page) => any} [screencap] 第一頁拍一張「裝置自己看到的畫面」
 * @property {(page: import("@playwright/test").Page, getCdp: () => Promise<import("@playwright/test").CDPSession>) => Promise<void>} [beforeLoad] 開頁之前（桌機：CPU 降速）
 * @property {RegExp} [ignoreConsole] 符合的 console 訊息不算網站的（iPhone：BrowserStack 的 evaluate 會建 script 元素，站上 Trusted Types 的 report-only 政策每次都印一則）
 * @property {boolean} [noCdp] 沒有 CDP（iPhone Safari：遠端 WebKit，不能 newCDPSession）：不做靠 CDP 的觸控捲動量測，其他照做
 */

export const DEFAULT_PATHS = "/,/blog,/blog/task-scheduler-72-hours,/radar,/tools/election-map";

/** 讀共用的命令列參數。outRoot：輸出放在 <暫存資料夾>/<outRoot>/<時間>（--out 可以改） */
export async function readPageOptions({ outRoot, defaultPaths = DEFAULT_PATHS }) {
  const base = arg("base", "https://kbs0830.com").replace(/\/$/, "");
  let paths = arg("paths", defaultPaths).split(",");
  if (flag("sitemap")) {
    // sitemap 的 <loc> 是正式站網址，測試站（--base localhost）也只取路徑
    const xml = await fetch(`${base}/sitemap.xml`, { signal: AbortSignal.timeout(20_000) }).then((r) => r.text());
    paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname))];
    console.log(`sitemap：${paths.length} 頁`);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const out = arg("out", path.join(os.tmpdir(), outRoot, stamp));
  fs.mkdirSync(out, { recursive: true });
  const u = new URL(base);
  // 測桌機上的站（localhost）：手機要 adb reverse；3000 是正式站本身，一樣要等部署
  const local = ["localhost", "127.0.0.1"].includes(u.hostname) ? Number(u.port || 80) : 0;
  return {
    base,
    paths,
    maxShots: Number(arg("shots", "3")),
    notMe: !flag("as-visitor"),
    cold: flag("cold"),
    reducedMotion: flag("reduced-motion"),
    extraCss: arg("css", ""),
    dark: flag("dark"),
    quick: flag("quick"),
    runAxe: flag("axe"),
    stamp,
    out,
    local,
    watchDeploy: !local || local === 3000,
  };
}

/** base 是桌機的 localhost 時先確認它有回應（測試站沒起來就不用往下跑了） */
export async function localBaseOk(o) {
  if (!o.local) return true;
  return fetch(o.base, { signal: AbortSignal.timeout(8000) }).then(
    (r) => r.ok,
    () => false,
  );
}

/**
 * 開新分頁並叫到前面（背景分頁的 rAF 會停）。settleMs：Android Chrome 的新分頁建好後自己還會再導一次 about:blank，
 * 馬上 goto 會被打斷（2026-11-30 實測：chrome://gpu 那頁報 interrupted by another navigation to "about:blank"）→ 手機等 800ms；桌機不用等
 */
export async function openTab(context, { settleMs = 0 } = {}) {
  const page = await context.newPage();
  // 不送 Web Vitals 回報（2026-12-01）：打正式站時，回報會被記成「真實訪客」——/stats 跟元素歸因裡 A21s 的快速跳轉 600ms、捲到底才算的 LCP 6.2 秒都是測試按出來的
  // 回 204 而不是 abort()：abort 的請求會被算成「失敗請求」，每頁多 5 筆（LCP、CLS、INP…各一筆；2026-12-01 全站掃描每頁都是 5）
  await page.route("**/api/web-vitals", (r) => r.fulfill({ status: 204, body: "" }));
  await page.bringToFront();
  await page.waitForLoadState("load").catch(() => {});
  if (settleMs) await sleep(settleMs);
  return page;
}

/** chrome://gpu 的「Graphics Feature Status」：WebGPU、Vulkan、WebGL 在這台裝置上是硬體加速、軟體還是關掉，跟它列的問題 */
export async function chromeGpu(context, target) {
  const page = await target.newTab(context);
  try {
    await page.goto("chrome://gpu", { timeout: 30_000 });
    await sleep(2500);
    if (!page.url().startsWith("chrome://gpu")) throw new Error(`沒停在 chrome://gpu（${page.url()}）`);
    // 內容在好幾層 shadow DOM 裡，innerText 拿不到
    const text = await page.evaluate(() => {
      const walk = (n) =>
        (n.shadowRoot ? walk(n.shadowRoot) : "") +
        [...n.childNodes].map((c) => (c.nodeType === 3 ? c.textContent : c.nodeType === 1 ? " " + walk(c) + " " : "")).join("");
      return walk(document.body).replace(/\s+/g, " ");
    });
    const status = {};
    const keys = "Canvas|Canvas out-of-process rasterization|Direct Rendering Display Compositor|Compositing|Multiple Raster Threads|OpenGL|Rasterization|Raw Draw|Skia Graphite|Surface Control|TreesInViz|Video Decode|Video Encode|Vulkan|WebGL|WebGL2|WebGPU|WebNN";
    const sect = /Graphics Feature Status(.*?)(?:Problems Detected|Version Information|Driver Bug Workarounds)/.exec(text)?.[1] ?? "";
    for (const m of sect.matchAll(new RegExp(`(${keys}): (.+?)(?= (?:${keys}): |$)`, "g"))) status[m[1]] = m[2].trim();
    const problems = /Problems Detected(.*?)(?:Version Information|Driver Bug Workarounds|ANGLE Features|DAWN Info)/.exec(text)?.[1]?.trim().slice(0, 1200) ?? "";
    const renderer = /GL_RENDERER (.+?) GL_/.exec(text)?.[1] ?? "";
    return { status, problems, renderer };
  } catch (e) {
    return { error: String(e.message ?? e).slice(0, 160) };
  } finally {
    await page.close().catch(() => {});
  }
}

/**
 * 一頁一頁跑。打正式站時：正在部署就先等；量到一半開始部署（結束時鎖還在）就等部署做完、重量這一頁——
 * 不然拍到的是重啟那幾秒的錯誤頁。回傳 { rows, pageCaps }（pageCaps＝第一頁順便量的裝置能力）
 */
export async function runPages(context, o, target) {
  const rows = [];
  let pageCaps;
  for (const [i, p] of o.paths.entries()) {
    if (o.watchDeploy) await waitForDeploy();
    let row = await checkPage(context, p, i === 0, o, target);
    if (o.watchDeploy && deploying()) {
      await waitForDeploy();
      row = { ...(await checkPage(context, p, i === 0, o, target)), retried: "量到一半開始部署，部署完重量" };
    }
    if (i === 0) pageCaps = row.caps;
    delete row.caps;
    rows.push(row);
    console.log(line(row, o));
  }
  return { rows, pageCaps };
}

/**
 * BrowserStack 的 iPhone（2026-12-08 實測）：evaluate 的參數會被丟掉（它把函式包成 `const fn = …; return fn();`）；
 * 字串運算式回傳物件會變 null、回傳 Promise 會變 {}。只有「沒有參數的箭頭函式」（可以是 async）正常 → 把參數寫進箭頭函式裡再送出去
 */
export function bake(fn, arg) {
  return arrowFrom(`${fn.constructor.name === "AsyncFunction" ? "async " : ""}() => (${fn})(${arg === undefined ? "" : JSON.stringify(arg)})`);
}

/** 程式碼字串 → 函式（Playwright 送出去的是 fn.toString()，只有這樣才能把參數、axe 設定寫進函式本體）。字串全是這支檔案自己組的，沒有外部輸入 */
function arrowFrom(code) {
  return new Function(`return ${code}`)(); // oxlint-disable-line typescript/no-implied-eval
}

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** 違規清單整理成 { id, impact, n, targets, why }。在頁面裡跑（axeRemote，用 toString 送過去）也在 node 這邊跑（axeLocal）用同一份——不能用到這支檔案的其他東西 */
const slim = (v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, targets: v.nodes.slice(0, 4).map((x) => String(x.target.at(-1)).slice(0, 80)), why: v.nodes[0]?.any?.[0]?.message?.slice(0, 160) ?? "" });

async function axeLocal(page) {
  const axe = await new AxeBuilder({ page }).withTags(AXE_TAGS).exclude("canvas").analyze();
  return axe.violations.map(slim);
}

/**
 * iPhone（BrowserStack 遠端 WebKit）：@axe-core/playwright 會另開空白分頁（只允許 1 個）、而且它的 evaluate 參數會被丟掉
 * → 自己把 axe-core 原始碼塞進頁面（字串 evaluate），再用字串呼叫 axe.run，回來的只有整理過的違規清單
 */
async function axeRemote(page) {
  const source = createRequire(createRequire(import.meta.url).resolve("@axe-core/playwright"))("axe-core").source;
  await page.evaluate(source);
  const opts = JSON.stringify({ runOnly: { type: "tag", values: AXE_TAGS } });
  const run = arrowFrom(`async () => { const r = await axe.run({ exclude: [["canvas"]] }, ${opts}); return JSON.stringify({ passes: r.passes.length, v: r.violations.map(${slim}) }); }`);
  const res = JSON.parse(await page.evaluate(run));
  if (!(res.passes > 0)) throw new Error("axe 沒有跑起來（passes 0）"); // 沒跑也會是空陣列＝「0 個違規」，所以要確認它真的檢查了東西
  return res.v;
}

/** @param {PageTarget} target */
export async function checkPage(context, p, first, o, target) {
  const page = await target.newTab(context);
  const row = { path: p, consoleErrors: [], consoleWarnings: [], errors: [], failed: [] };
  let probing = false; // 我自己的 WebGPU 探測會讓 Chrome 印「No available adapters.」，不算網站的
  // 量完要關分頁時，網站會在 pagehide 用 sendBeacon 送 Web Vitals、在線人數的「離開」，Cloudflare 也送 RUM（/cdn-cgi/rum）——分頁正在關，這些請求一定失敗。
  // 開始關之後的都不算（2026-12-01 A21s 全站 174 頁每頁「失敗請求 5」＝presence×2＋web-vitals×2＋rum×1，正常瀏覽不會發生）
  let closing = false;
  page.on("console", (m) => {
    if (probing || closing || target.ignoreConsole?.test(m.text())) return;
    if (m.type() === "error") row.consoleErrors.push(m.text().slice(0, 300));
    else if (m.type() === "warning") row.consoleWarnings.push(m.text().slice(0, 300));
  });
  page.on("pageerror", (e) => row.errors.push(String(e.message ?? e).slice(0, 300)));
  page.on("requestfailed", (r) => {
    if (closing) return;
    const why = r.failure()?.errorText ?? "failed";
    // Next 的預先載入（?_rsc=）在關分頁、換頁時被中斷是正常的，不算失敗
    if (why === "net::ERR_ABORTED" && /[?&]_rsc=/.test(r.url())) return;
    row.failed.push(`${why} ${r.url().slice(0, 150)}`);
  });
  page.on("response", (r) => {
    if (!closing && r.status() >= 400) row.failed.push(`${r.status()} ${r.url().slice(0, 150)}`);
  });
  let cdp;
  const getCdp = async () => (cdp ??= await context.newCDPSession(page));
  const ev = (fn, arg) => (target.noCdp ? page.evaluate(bake(fn, arg)) : page.evaluate(fn, arg));
  try {
    // noCdp（iPhone，BrowserStack 遠端 WebKit）：不支援 addInitScript、emulateMedia（"Unsupported Playwright command on iOS"）→ 載入後再裝觀察器（LCP、paint 都有 buffered），
    // 不計入統計、深色要在載入前先寫進 localStorage（iphone-check.mjs 開頭做）。同一個分頁重複使用時 init script 只裝一次（每次導航都會重跑、window.__pc 每次重建）
    if (!target.noCdp && !page.__kbsInit) {
      page.__kbsInit = true;
      await page.addInitScript(instrument, { notMe: o.notMe, css: o.extraCss, dark: o.dark });
      if (target.heroGpu) await page.addInitScript(heroGpuCounter);
      if (o.reducedMotion || o.dark) await page.emulateMedia({ reducedMotion: o.reducedMotion ? "reduce" : null, colorScheme: o.dark ? "dark" : null });
    }
    if (o.cold) {
      // 第一次造訪：這個分頁不用 HTTP 快取、不經過 service worker（只影響這個分頁的連線，不會清掉裝置上的快取）
      const c = await getCdp();
      await c.send("Network.enable");
      await c.send("Network.setCacheDisabled", { cacheDisabled: true });
      await c.send("Network.setBypassServiceWorker", { bypass: true });
    }
    await target.beforeLoad?.(page, getCdp);
    const t0 = Date.now();
    const res = await page.goto(o.base + p, { waitUntil: "load", timeout: 60_000 });
    row.status = res?.status();
    row.loadMs = Date.now() - t0;
    if (target.noCdp) await ev(instrument, { notMe: false, css: "", dark: false });
    await sleep(o.quick ? 1500 : 3000); // 讓進場動畫、Hero 第一幀、即時資料先跑完

    Object.assign(row, await page.evaluate(snapshot));
    row.ux = await ev(uxChecks, target.minFontPx);
    if (first && !o.quick) {
      probing = true;
      row.caps = await page.evaluate(capabilities);
      await sleep(300);
      probing = false;
      await target.screencap?.(path.join(o.out, "device-screen.png"), page); // 裝置自己看到的畫面（手機：含狀態列、網址列，證明是在手機上跑的）
    }

    if (!o.quick) {
      // 待機：停在最上面 3 秒
      await page.evaluate(startSampling);
      await sleep(3000);
      row.idle = await page.evaluate(stopSampling);

      // 捲動：往下捲最多 3000px（1200px/秒），走瀏覽器真的輸入路徑（合成器捲動），不是 window.scrollTo
      const dist = Math.min(3000, row.pageHeight - row.height);
      if (dist > 200 && !target.noCdp) {
        const c = await getCdp();
        const gesture = { x: Math.round(row.width / 2), y: Math.round(row.height * 0.75), yDistance: -dist, speed: 1200, gestureSourceType: target.gesture };
        const sf = await target.frames(page, getCdp);
        await page.evaluate(startSampling);
        await sf?.clear();
        await c.send("Input.synthesizeScrollGesture", gesture);
        const screen = (await sf?.read()) ?? null; // 螢幕實際送出的影格（合成器），跟主執行緒的 rAF 分開看
        row.scroll = { ...(await page.evaluate(stopSampling)), screen, distance: dist, scrolledTo: await page.evaluate(() => Math.round(scrollY)) };
        // 第二遍：回到最上面再捲一次。內容都已經點陣化過、淡入也播過，只有第一遍卡＝「第一次出現的代價」（C18 就是這樣找到的），兩遍都卡＝一直都慢
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        await sleep(2500);
        await page.evaluate(startSampling);
        await sf?.clear();
        await c.send("Input.synthesizeScrollGesture", gesture);
        const screen2 = (await sf?.read()) ?? null;
        row.scroll2 = { ...(await page.evaluate(stopSampling)), screen: screen2 };
      }
    }

    // 截圖：一個螢幕高度一張、從最上面往下
    row.shots = [];
    for (let y = 0, n = 1; n <= o.maxShots && y < row.pageHeight; y += row.height, n++) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
      await sleep(800);
      const name = `${slugOf(p)}-${String(n).padStart(2, "0")}.png`;
      await page.screenshot({ path: path.join(o.out, name), timeout: 60_000 });
      row.shots.push(name);
    }
    if (o.runAxe) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      if (target.noCdp) {
        // 不能開「減少動態效果」→ 把整頁捲過一遍讓捲動淡入（opacity 0.01 起點）都播完，不然 axe 會把還沒顯示的區塊當淡字報對比不足
        for (let y = 0; y < row.pageHeight; y += row.height) {
          await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
          await sleep(250);
        }
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        await sleep(2500);
      } else {
        await page.emulateMedia({ reducedMotion: "reduce", colorScheme: o.dark ? "dark" : null });
        await sleep(800);
      }
      row.axe = target.noCdp ? await axeRemote(page) : await axeLocal(page);
      if (!target.noCdp) await page.emulateMedia({ reducedMotion: o.reducedMotion ? "reduce" : null, colorScheme: o.dark ? "dark" : null });
    }
    row.theme = await page.evaluate(() => document.documentElement.dataset.theme ?? "");
    Object.assign(row, await page.evaluate(() => ({ heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null })));
  } catch (e) {
    row.error = String(e.message ?? e).slice(0, 400);
  } finally {
    closing = true;
    await cdp?.detach().catch(() => {});
    await page.close().catch(() => {});
  }
  return row;
}

// ── 以下在頁面裡跑（page.evaluate／addInitScript 會把函式原文送過去，不能用到這支檔案的其他東西）──────────────

/** 頁面腳本之前先裝好：LCP／CLS／長動畫影格觀察器、Hero 畫布每次重畫的計數、rAF 回呼花的時間 */
function instrument({ notMe, css, dark }) {
  if (dark) {
    // layout.tsx 的 inline script 讀 localStorage.theme 決定 data-theme：只讓這個分頁讀到 dark，不寫進裝置的 localStorage
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k) {
      return this === window.localStorage && k === "theme" ? "dark" : get.call(this, k);
    };
  }
  if (notMe && /(^|\.)kbs0830\.com$|^localhost$|^127\.0\.0\.1$/.test(location.hostname)) {
    try {
      localStorage.setItem("kbs-not-me", "1");
    } catch {}
  }
  if (css) {
    // --css：實驗「拿掉某個效果會不會比較順」，不用改程式、不用部署
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = css;
      document.head.append(s);
    });
  }
  const v = (window.__pc = { lcp: 0, lcpEl: "", cls: 0, loaf: [], heroDraws: 0, rafCost: 0, raf: window.requestAnimationFrame.bind(window) });
  const obs = (type, fn) => {
    try {
      new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true });
    } catch {}
  };
  obs("largest-contentful-paint", (e) => {
    v.lcp = Math.round(e.startTime);
    const el = e.element;
    v.lcpEl = el ? `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""} ${(el.textContent || el.getAttribute("src") || "").trim().slice(0, 24)}` : "";
  });
  const who = (n) => (n?.nodeType === 1 ? `${n.tagName.toLowerCase()}${n.id ? "#" + n.id : ""}${n.classList?.length ? "." + [...n.classList].slice(0, 2).join(".") : ""}` : n ? "#text" : "?");
  v.shifts = [];
  obs("layout-shift", (e) => {
    if (e.hadRecentInput) return;
    v.cls += e.value;
    if (e.value >= 0.005) v.shifts.push({ t: Math.round(e.startTime), v: Math.round(e.value * 1000) / 1000, by: (e.sources ?? []).slice(0, 3).map((s) => who(s.node)) });
  });
  // TBT：FCP 之後每個長工作超過 50 ms 的部分加總（量到快照那一刻；Lighthouse 是量到 TTI，數字只能跟自己比）
  v.longtasks = [];
  obs("longtask", (e) => v.longtasks.push([e.startTime, e.duration]));
  // 長動畫影格：拆成「script 跑多久」跟「樣式／版面／繪製多久」，才知道卡在 JS 還是渲染
  obs("long-animation-frame", (e) =>
    v.loaf.push({
      t: Math.round(e.startTime),
      d: Math.round(e.duration),
      b: Math.round(e.blockingDuration ?? 0),
      render: e.renderStart ? Math.round(e.startTime + e.duration - e.renderStart) : 0,
      style: e.styleAndLayoutStart ? Math.round(e.startTime + e.duration - e.styleAndLayoutStart) : 0,
      scripts: (e.scripts ?? []).slice(0, 3).map((s) => `${Math.round(s.duration)}ms ${s.invoker || s.invokerType} ${(s.sourceURL || "").split("/").at(-1).slice(0, 40)}`),
    }),
  );
  // HeroSceneLite 每畫一幀先 clearRect 一次 → 數 .hero-scene 裡畫布的 clearRect 就是「每秒實際畫幾次」
  const clear = CanvasRenderingContext2D.prototype.clearRect;
  CanvasRenderingContext2D.prototype.clearRect = function (...a) {
    if (this.canvas?.closest?.(".hero-scene")) v.heroDraws++;
    return clear.apply(this, a);
  };
  window.requestAnimationFrame = (cb) =>
    v.raf((t) => {
      const s = performance.now();
      try {
        cb(t);
      } finally {
        v.rafCost += performance.now() - s;
      }
    });
}

/**
 * 桌機才加的第二段 init script（target.heroGpu）：桌機的 Hero 是 three.js 的 WebGL 線條版（?hero=webgpu 是 WebGPU 版），
 * 上面數 clearRect 的方法數不到。一幀有好幾個 draw call，用「這一幀的時間」去重，數的是「有畫到 .hero-scene 畫布的影格數」，
 * 跟 Canvas 2D 版的 heroDraws 同一個意思、記在同一個欄位（逐頁檢查的 window.__pc 或按鈕檢查的 window.__pi）。
 * 另外記下每個畫布拿的是哪種 context：snapshot 要寫 Hero 用哪一版畫，事後不能問（getContext 會幫還沒建 context 的畫布建一個）
 */
export function heroGpuCounter() {
  let last;
  const mark = (ctx) => {
    if (!ctx.canvas?.closest?.(".hero-scene")) return;
    const t = document.timeline.currentTime;
    if (t === last) return;
    last = t;
    const v = window.__pc ?? window.__pi;
    if (v) v.heroDraws = (v.heroDraws ?? 0) + 1;
  };
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    for (const m of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) {
      const f = C?.prototype?.[m];
      if (!f) continue;
      C.prototype[m] = function (...a) {
        mark(this);
        return f.apply(this, a);
      };
    }
  }
  const g = window.GPUCanvasContext?.prototype;
  if (g?.getCurrentTexture) {
    const f = g.getCurrentTexture;
    g.getCurrentTexture = function () {
      mark(this);
      return f.call(this);
    };
  }
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...a) {
    const c = getContext.call(this, type, ...a);
    if (c) this.__pcContext = type;
    return c;
  };
}

/** UX：太小的字（手機 <11px、桌機 <10px）、文字被裁掉（overflow 藏起來、沒有 …、也不是可以捲的容器）。只算看得到的元素 */
function uxChecks(minPx = 11) {
  const who = (el) => `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.classList.length ? "." + [...el.classList].slice(0, 3).join(".") : ""}`;
  const text = (el) => (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30);
  const small = [];
  const clipped = [];
  for (const el of document.querySelectorAll("body *")) {
    // 收起來的選單（<Collapse> 收合時 inert）、關著的對話框、沒選到的分頁都不算
    if (el.closest("svg, canvas, script, style, noscript, [aria-hidden=true], .sr-only, dialog:not([open]), [hidden], [inert]")) continue;
    if (!el.checkVisibility({ contentVisibilityAuto: true })) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue; // 1×1 的是「只給螢幕閱讀器」的隱藏文字（例：選舉地圖的表格 caption），不算裁字
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || cs.contentVisibility === "hidden") continue;
    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && /\p{L}|\d/u.test(n.nodeValue));
    if (ownText && parseFloat(cs.fontSize) < minPx) small.push({ px: parseFloat(cs.fontSize), el: who(el), text: text(el) });
    const clipsX = /hidden|clip/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && cs.textOverflow !== "ellipsis";
    if (clipsX && ownText && el.clientWidth > 0) clipped.push({ el: who(el), text: text(el), over: el.scrollWidth - el.clientWidth });
  }
  const sizes = {};
  for (const x of small) sizes[x.px] = (sizes[x.px] ?? 0) + 1;
  return { smallText: small.length, smallSizes: sizes, smallEx: small.slice(0, 6), clipped: clipped.slice(0, 6), clippedN: clipped.length };
}

function snapshot() {
  const v = window.__pc ?? {};
  const nav = performance.getEntriesByType("navigation")[0];
  const res = performance.getEntriesByType("resource");
  const canvas = document.querySelector(".hero-scene canvas");
  return {
    width: innerWidth,
    height: innerHeight,
    dpr: devicePixelRatio,
    pageHeight: document.documentElement.scrollHeight,
    overflowX: document.documentElement.scrollWidth - innerWidth,
    lcp: v.lcp ?? 0,
    lcpEl: v.lcpEl ?? "",
    cls: Math.round((v.cls ?? 0) * 1000) / 1000,
    shifts: (v.shifts ?? []).slice(0, 5),
    // Safari 沒有 LCP 觀察器的版本（17／18）lcp 會是 0：fcp 是它們都有的替代指標
    lcpSupported: (PerformanceObserver.supportedEntryTypes ?? []).includes("largest-contentful-paint"),
    fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
    ttfb: nav ? Math.round(nav.responseStart) : null,
    dcl: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
    requests: res.length + 1,
    tbt: Math.round(
      (v.longtasks ?? []).filter(([t]) => t >= (performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0)).reduce((a, [, d]) => a + Math.max(0, d - 50), 0),
    ),
    longest: Math.round(Math.max(0, ...(v.longtasks ?? []).map(([, d]) => d))),
    // 分類傳輸量（KB，壓縮後）：HTML＝這一頁的文件（inlineCss 的 CSS 也在裡面）；JS／CSS 只算同源（跨源沒有 Timing-Allow-Origin 會是 0）
    htmlKB: Math.round(((nav?.transferSize ?? 0) / 1024) * 10) / 10,
    htmlRawKB: Math.round((nav?.decodedBodySize ?? 0) / 1024),
    jsKB: Math.round((res.filter((r) => r.initiatorType === "script" || /\.js(\?|$)/.test(r.name)).reduce((a, r) => a + (r.transferSize || 0), 0) / 1024) * 10) / 10,
    cssKB: Math.round((res.filter((r) => /\.css(\?|$)/.test(r.name)).reduce((a, r) => a + (r.transferSize || 0), 0) / 1024) * 10) / 10,
    transferKB: Math.round(((nav?.transferSize ?? 0) + res.reduce((a, r) => a + (r.transferSize || 0), 0)) / 1024),
    hero: canvas ? { css: `${canvas.clientWidth}×${canvas.clientHeight}`, backing: `${canvas.width}×${canvas.height}`, renderer: window.__heroRenderer ?? canvas.__pcContext ?? "canvas2d" } : null,
  };
}

async function capabilities() {
  const r = {
    ua: navigator.userAgent,
    cores: navigator.hardwareConcurrency,
    deviceMemoryGB: navigator.deviceMemory ?? null,
    connection: navigator.connection?.effectiveType ?? null,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    darkScheme: matchMedia("(prefers-color-scheme: dark)").matches,
    webgpuApi: "gpu" in navigator,
  };
  try {
    r.model = (await navigator.userAgentData?.getHighEntropyValues(["model", "platformVersion"]))?.model ?? null;
  } catch {}
  if (r.webgpuApi) {
    try {
      const a = await navigator.gpu.requestAdapter();
      r.webgpuAdapter = !!a;
      if (a) r.webgpuInfo = { vendor: a.info?.vendor, architecture: a.info?.architecture, description: a.info?.description, fallback: a.info?.isFallbackAdapter ?? a.isFallbackAdapter };
    } catch (e) {
      r.webgpuError = String(e).slice(0, 160);
    }
    // 相容模式（WebGPU compatibility，可以走 OpenGL ES）：Vulkan 關掉的舊手機一般的 adapter 拿不到時，看這個拿不拿得到
    try {
      const a = await navigator.gpu.requestAdapter({ featureLevel: "compatibility" });
      r.webgpuCompatAdapter = !!a;
      if (a) r.webgpuCompatInfo = { vendor: a.info?.vendor, architecture: a.info?.architecture, description: a.info?.description, core: a.features?.has?.("core-features-and-limits") ?? null };
    } catch (e) {
      r.webgpuCompatError = String(e).slice(0, 160);
    }
  }
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    r.webgl2 = !!gl;
    if (gl) {
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      r.glRenderer = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
      r.glMaxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {}
  return r;
}

// 量影格：用原生 rAF（不算進 rafCost）記每一幀的間隔
function startSampling() {
  const v = window.__pc;
  const s = (v.s = { gaps: [], slowAt: [], last: 0, run: true, d0: v.heroDraws, c0: v.rafCost, t0: performance.now(), l0: v.loaf.length });
  const tick = (t) => {
    if (s.last) s.gaps.push(t - s.last);
    if (s.last && t - s.last > 50) s.slowAt.push(Math.round(scrollY)); // 慢影格發生時捲到哪（對照區塊位置用）
    s.last = t;
    if (s.run) v.raf(tick);
  };
  v.raf(tick);
}

function stopSampling() {
  const v = window.__pc;
  const s = v.s;
  s.run = false;
  const sec = (performance.now() - s.t0) / 1000;
  const g = s.gaps.toSorted((a, b) => a - b);
  const q = (p) => (g.length ? Math.round(g[Math.min(g.length - 1, Math.floor(p * g.length))] * 10) / 10 : 0);
  const loaf = v.loaf.slice(s.l0);
  return {
    sec: Math.round(sec * 10) / 10,
    fps: Math.round(g.length / sec),
    p50: q(0.5),
    p95: q(0.95),
    max: Math.round(g.at(-1) ?? 0),
    slow: g.filter((x) => x > 50).length,
    heroPerSec: Math.round((v.heroDraws - s.d0) / sec),
    rafMsPerSec: Math.round(((v.rafCost - s.c0) / sec) * 10) / 10,
    loaf: loaf.length,
    loafMax: loaf.length ? Math.max(...loaf.map((l) => l.d)) : 0,
    loafTop: loaf.toSorted((a, b) => b.d - a.d).slice(0, 3),
    slowAt: s.slowAt.slice(0, 12),
  };
}

// ── 輸出 ──────────────────────────────────────────

export function slugOf(p) {
  return p === "/" ? "home" : p.replace(/^\//, "").replace(/[^\w-]+/g, "_");
}

/** 終端機每頁一行 */
export function line(r, o) {
  if (r.error) return `${r.path.padEnd(34)} ✗ ${r.error}`;
  const hero = r.hero ? ` Hero ${r.idle?.heroPerSec ?? "?"}次/秒` : "";
  const scr = r.scroll?.screen;
  const scr2 = r.scroll2?.screen;
  const scroll = r.scroll
    ? `捲動 螢幕 ${scr ? `${scr.fps}fps（掉格 ${scr.janky}、最長 ${scr.maxMs}ms）` : "?"}／主執行緒 ${r.scroll.fps}fps（>50ms ${r.scroll.slow}）｜第二遍 螢幕 ${scr2 ? `${scr2.fps}fps（掉格 ${scr2.janky}）` : "?"}`
    : "捲動 —";
  const noise = [r.consoleErrors.length && `console 錯誤 ${r.consoleErrors.length}`, r.errors.length && `例外 ${r.errors.length}`, r.failed.length && `失敗請求 ${r.failed.length}`, r.overflowX > 0 && `橫向溢出 ${r.overflowX}px`].filter(Boolean);
  const axe = r.axe ? `｜axe ${r.axe.length ? r.axe.map((v) => `${v.id}×${v.n}`).join("、") : "0"}` : "";
  const ux = r.ux ? `｜小字 ${r.ux.smallText}${r.ux.clippedN ? `、裁字 ${r.ux.clippedN}` : ""}` : "";
  return `${r.path.padEnd(34)} ${r.theme === "dark" ? "[深色] " : ""}LCP ${r.lcp}ms CLS ${r.cls} 載入 ${r.loadMs}ms｜${o.quick ? "" : `待機 ${r.idle?.fps}fps${hero}｜${scroll}｜`}${noise.length ? noise.join("、") : "乾淨"}${axe}${ux}`;
}

/** summary.md 的表格＋UX＋axe 三段（開頭的裝置說明各個進入點自己寫）。minFontPx 只用在小標的字 */
export function summaryTable(rows, { minFontPx = 11 } = {}) {
  const rowsMd = rows
    .map((r) =>
      r.error
        ? `| \`${r.path}\` | ✗ ${r.error.replaceAll("|", "／")} | | | | | | |`
        : `| \`${r.path}\` | ${r.lcp}（${r.lcpEl.replaceAll("|", "／")}） | ${r.cls} | ${r.loadMs} | ${r.idle?.fps}${r.hero ? `／Hero ${r.idle?.heroPerSec}` : ""} | ${r.scroll?.screen ? `${r.scroll.screen.fps}（掉格 ${r.scroll.screen.janky}）` : "—"}${r.scroll2?.screen ? `；第二遍 ${r.scroll2.screen.fps}（${r.scroll2.screen.janky}）` : ""} | ${r.scroll ? `${r.scroll.fps}（>50ms ${r.scroll.slow}、最長 ${r.scroll.max}ms）` : "—"} | ${r.consoleErrors.length}／${r.errors.length}／${r.failed.length} |`,
    )
    .join("\n");
  return `| 頁面 | LCP ms（元素） | CLS | 載入 ms | 待機 fps／Hero 次/秒 | 捲動：螢幕 fps（第一遍；第二遍） | 捲動：主執行緒 fps | console 錯誤／例外／失敗請求 |
|---|---|---|---|---|---|---|---|
${rowsMd}
${rows.some((r) => r.ux?.smallText || r.ux?.clippedN) ? `\n## UX：小於 ${minFontPx}px 的字、被裁掉的字\n\n${rows.filter((r) => r.ux?.smallText || r.ux?.clippedN).map((r) => `- \`${r.path}\`：小字 ${r.ux.smallText}（${Object.entries(r.ux.smallSizes).map(([k, v]) => `${k}px×${v}`).join("、")}）例：${r.ux.smallEx.map((x) => `${x.px}px「${x.text}」`).join("、")}${r.ux.clippedN ? `；裁字 ${r.ux.clippedN}：${r.ux.clipped.map((x) => `「${x.text}」+${x.over}px ${x.el}`).join("、")}` : ""}`.replaceAll("|", "／")).join("\n")}\n` : ""}${rows.some((r) => r.axe?.length) ? `\n## axe（減少動態效果下掃）\n\n${rows.filter((r) => r.axe?.length).map((r) => `- \`${r.path}\`：${r.axe.map((v) => `${v.id}（${v.impact}）×${v.n}：${v.targets.join("、")}${v.why ? `——${v.why}` : ""}`).join("；")}`).join("\n")}\n` : ""}`;
}

/** 有問題的頁（出錯、橫向溢出、console 錯誤或頁面例外）——有的話進入點把 exit code 設成 1 */
export const badRows = (rows) => rows.filter((r) => r.error || r.overflowX > 0 || r.errors.length || r.consoleErrors.length);
