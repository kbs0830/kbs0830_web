// 手機實機檢查（2026-11-30，使用者：「我有一格A21S閒置的可以做手機測試!」）：Galaxy A21s（SM-A217F：Exynos 850／Mali-G52、3.7GB RAM、Android 11）
// 是低階手機，補上 Playwright 390px 模擬（用的是桌機 CPU）量不到的：真的慢 CPU、真的手機 GPU、真的觸控捲動。
// 跟 tablet-check.mjs 同一條路：adb 無線偵錯 → adb forward 到手機 Chrome 的 DevTools socket → Playwright connectOverCDP 操作「手機上真的 Chrome」
// （不用 Playwright 的 _android.launchBrowser：要手機 Chrome 開 flags，沒開會無聲卡住，見 kbs-testing 技能檔「平板實機檢查」）。
//
// 每頁量：LCP（＋是哪個元素）／CLS、TTFB／載入時間、橫向溢出；待機 3 秒的 rAF fps、Hero 背景每秒實際畫幾次（HeroSceneLite 上限 30）、rAF 回呼每秒花幾 ms；
// 觸控捲動（CDP Input.synthesizeScrollGesture，走真的合成器路徑）的 fps 與 >50ms 的慢影格；長動畫影格（long-animation-frame）；
// console 錯誤／警告、頁面例外、失敗的請求；JS heap、傳輸量。截圖一個螢幕高度一張、往下捲（不用 fullPage，原因見平板那節）。
// 裝置能力量一次：navigator.gpu＋requestAdapter、WebGL2 renderer、chrome://gpu 的功能狀態（WebGPU／Vulkan…），第一頁另外用 adb screencap 拍真的螢幕。
//
// 跟平板腳本不同：**不改手機任何設定**（不碰旋轉、螢幕常亮）。手機要你先亮著、解鎖（鎖定密碼我不會也不能輸入）；螢幕關了直接停。
// 預設在這支手機的 Chrome 打開「不計入統計」（localStorage kbs-not-me，跟 /stats 最下面的開關同一個），測試流量不混進真人訪客；--as-visitor 不打開。
// 有別的程式正連著這支手機的 DevTools（例如另一個 session 在跑巡檢）就停下，不要兩邊一起操作同一支手機。
//
// 用法：node scripts/phone-check.mjs [--base https://kbs0830.com] [--paths /,/blog] [--shots 3] [--cold] [--serial <adb 裝置>] [--model SM-A217F] [--out <資料夾>] [--as-visitor]
//   --cold：量「第一次造訪」——每個分頁關掉 HTTP 快取、不經過 service worker（只影響腳本自己開的分頁，不會清手機的快取）。
//           沒加的話是回訪（手機之前開過就有快取，LCP 會比較好看）
//   --reduced-motion：模擬「減少動態效果」；--css "<CSS>"：每頁多塞一段 CSS。兩個都是拿來 A/B「拿掉某個效果會不會比較順」，
//           例 --css ".nav-fade::before{backdrop-filter:none!important}"（不用改程式、不用部署）
//   --base：預設正式站。測還沒部署的版本：先 `node scripts/test-server.js start`，再 --base http://localhost:<它給的 port>——
//           會自動 `adb reverse`，手機的 localhost 就是桌機的 localhost，不用讓測試站聽區網、不用開防火牆
//   --paths：逗號分隔（Git Bash 會把開頭是 / 的參數改成 C:/Program Files/Git/…，用 PowerShell 跑或加 MSYS_NO_PATHCONV=1）
//   --shots：每頁最多幾張螢幕截圖（預設 3；0＝不截）
//   --sitemap：從 <base>/sitemap.xml 拿全部頁面（2026-11-30，全站巡一次）；--quick：不量待機、捲動效能，只量載入、錯誤、溢出、截圖、UX 檢查
//           （全站 170 頁一頁約 10～20 秒）。例：--sitemap --quick --axe --shots 8
//   每頁都會做 UX 檢查（ux）：畫面上小於 11px 的字、文字被裁掉（overflow 藏起來又沒有 …）。axe 另外含 WCAG 2.2 的點擊目標大小（target-size）
//   --dark：深色模式（2026-11-30）。只在腳本開的分頁裡讓 localStorage 的 theme 讀起來是 dark、prefers-color-scheme 也是 dark，
//           不會改到手機上存的主題設定
//   --axe：每頁最後在手機上跑一次 axe（WCAG 2.1 AA）。掃的時候開「減少動態效果」：捲動淡入的起點是 opacity 0.01，
//           不開的話還沒捲到的區塊會被當成看得見的淡字，報一堆對比不足（C18）。深色模式的對比要靠這個查
// 輸出：--out（預設 <暫存資料夾>/kbs0830-phone/<時間>）裡的截圖、results.json、summary.md；終端機每頁印一行。

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { deploying, pickDevice, unstickEmptyTabs, waitForDeploy } from "./lib/android.mjs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const base = arg("base", "https://kbs0830.com").replace(/\/$/, "");
let paths = arg("paths", "/,/blog,/blog/task-scheduler-72-hours,/radar,/tools/election-map").split(",");
const maxShots = Number(arg("shots", "3"));
const notMe = !process.argv.includes("--as-visitor");
const cold = process.argv.includes("--cold");
const reducedMotion = process.argv.includes("--reduced-motion");
const extraCss = arg("css", "");
const dark = process.argv.includes("--dark");
const quick = process.argv.includes("--quick");
if (process.argv.includes("--sitemap")) {
  // sitemap 的 <loc> 是正式站網址，測試站（--base localhost）也只取路徑
  const xml = await fetch(`${base}/sitemap.xml`, { signal: AbortSignal.timeout(20_000) }).then((r) => r.text());
  paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname))];
  console.log(`sitemap：${paths.length} 頁`);
}
const runAxe = process.argv.includes("--axe");
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const out = arg("out", path.join(os.tmpdir(), "kbs0830-phone", stamp));
fs.mkdirSync(out, { recursive: true });

let dev;
try {
  dev = pickDevice({ serial: arg("serial"), model: arg("model", process.argv.includes("--serial") ? undefined : "SM-A217F") });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
const { shell } = dev;

const busy = dev.busy();
if (busy.length) {
  console.error(
    `別的程式正連著這支手機的 Chrome DevTools（${busy.map((b) => `tcp:${b.port} ← PID ${b.pids.join("/")}`).join("、")}），等它跑完再來。` +
      "\n（兩邊一起操作同一支低階手機，CPU 互搶、前景分頁互換，量出來的數字不能用。確定那是沒在用的殘留就關掉那個 process。）",
  );
  process.exit(3);
}

dev.keepAwake(); // 叫醒螢幕、測試期間不休眠；結束（含出錯、Ctrl+C）自動關螢幕。鎖著的話還是要你解鎖
const awake = dev.awake();
if (!awake.ok) {
  console.error(`手機${awake.why}：先解鎖、保持亮著，再跑一次。`);
  process.exit(2);
}
// Chrome 要在前景（背景分頁的 rAF 會停、計時器會被節流），而且已經在跑（DevTools 的 socket 才存在）。
// -n 只是把現有的 Chrome 叫到前面，不會開新分頁
if (!dev.chromeFocused()) {
  shell("am start -n com.android.chrome/com.google.android.apps.chrome.Main");
  await sleep(2500);
}

const info = deviceInfo();
console.log(`裝置：${info.model}（Android ${info.android}、Chrome ${info.chrome}、${info.gpu}、RAM ${info.ramGB} GB、電量 ${info.battery}%）`);

// 測桌機上的測試站：adb reverse 讓手機的 localhost:<port> 接到桌機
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
    console.error(`桌機的 ${base} 沒有回應：先 \`node scripts/test-server.js start\`，用它印出來的 port。`);
    process.exit(1);
  }
  reverse = dev.reverse(local);
  console.log(`adb reverse tcp:${local}：手機的 localhost:${local} → 桌機`);
}

const fwd = dev.forwardDevtools();
const rows = [];
let caps = null;
let browser;
try {
  const fixed = await unstickEmptyTabs(fwd.port); // 不然 connectOverCDP 會卡到逾時，原因見 lib/android.mjs
  if (fixed) console.log(`（手機上有 ${fixed} 個從沒導航過的空分頁，先導到 about:blank）`);
  browser = await chromium.connectOverCDP(`http://localhost:${fwd.port}`, { timeout: 60_000 });
  const context = browser.contexts()[0];
  caps = { gpuPage: quick ? null : await chromeGpu(context) };

  for (const [i, p] of paths.entries()) {
    // 打正式站時：正在部署就先等；量到一半開始部署（結束時鎖還在）就等部署做完、重量這一頁——不然拍到的是重啟那幾秒的錯誤頁
    if (!local) await waitForDeploy();
    let row = await checkPage(context, p, i === 0);
    if (!local && deploying()) {
      await waitForDeploy();
      row = { ...(await checkPage(context, p, i === 0)), retried: "量到一半開始部署，部署完重量" };
    }
    if (i === 0) caps.page = row.caps;
    delete row.caps;
    rows.push(row);
    console.log(line(row));
  }
} finally {
  await browser?.close().catch(() => {}); // connectOverCDP 的 close 只斷線，不會關手機上的 Chrome
  fwd.remove();
  reverse?.remove();
}

fs.writeFileSync(path.join(out, "results.json"), JSON.stringify({ base, device: info, caps, rows }, null, 2));
fs.writeFileSync(path.join(out, "summary.md"), summary());
console.log(
  `\nWebGPU：navigator.gpu ${caps?.page?.webgpuApi ? "有" : "沒有"}、adapter ${caps?.page?.webgpuAdapter ? "拿得到" : "拿不到"}；chrome://gpu：${caps?.gpuPage?.status?.WebGPU ?? "?"}；WebGL2：${caps?.page?.glRenderer ?? "?"}`,
);
console.log(`截圖、results.json、summary.md：${out}`);
const bad = rows.filter((r) => r.error || r.overflowX > 0 || r.errors.length || r.consoleErrors.length);
if (bad.length) {
  console.log(`⚠️ ${bad.length} 頁有問題（出錯、橫向溢出、console 錯誤或頁面例外）`);
  process.exitCode = 1;
}

// ───────────────────────────────────────────────

function deviceInfo() {
  const p = (n) => dev.prop(n);
  const chrome = /versionName=(\S+)/.exec(shell("dumpsys package com.android.chrome | grep versionName"))?.[1] ?? "?";
  const gles = /GLES: (.+)/.exec(shell("dumpsys SurfaceFlinger | grep GLES"))?.[1]?.trim() ?? "?";
  const memKB = Number(/MemTotal:\s+(\d+)/.exec(shell("cat /proc/meminfo"))?.[1] ?? 0);
  return {
    model: p("ro.product.model"),
    android: p("ro.build.version.release"),
    sdk: Number(p("ro.build.version.sdk")),
    soc: p("ro.hardware"),
    chrome,
    gpu: gles.split(",").slice(0, 2).map((s) => s.trim()).join(" "), // 「ARM Mali-G52」
    gles,
    ramGB: Math.round(memKB / 1024 / 102.4) / 10,
    screen: shell("wm size").replace(/.*:\s*/, ""),
    density: Number(shell("wm density").replace(/.*:\s*/, "")),
    battery: Number(/level: (\d+)/.exec(shell("dumpsys battery"))?.[1] ?? -1),
  };
}

/** chrome://gpu 的「Graphics Feature Status」：WebGPU、Vulkan、WebGL 在這支手機上是硬體加速、軟體還是關掉，跟它列的問題 */
async function chromeGpu(context) {
  const page = await newTab(context);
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

async function checkPage(context, p, first) {
  const page = await newTab(context);
  const row = { path: p, consoleErrors: [], consoleWarnings: [], errors: [], failed: [] };
  let probing = false; // 我自己的 WebGPU 探測會讓 Chrome 印「No available adapters.」，不算網站的
  // 量完要關分頁時，網站會在 pagehide 用 sendBeacon 送 Web Vitals、在線人數的「離開」，Cloudflare 也送 RUM（/cdn-cgi/rum）——分頁正在關，這些請求一定失敗。
  // 開始關之後的都不算（2026-12-01 A21s 全站 174 頁每頁「失敗請求 5」＝presence×2＋web-vitals×2＋rum×1，正常瀏覽不會發生）
  let closing = false;
  page.on("console", (m) => {
    if (probing || closing) return;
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
  try {
    await page.addInitScript(instrument, { notMe, css: extraCss, dark });
    if (reducedMotion || dark) await page.emulateMedia({ reducedMotion: reducedMotion ? "reduce" : null, colorScheme: dark ? "dark" : null });
    if (cold) {
      // 第一次造訪：這個分頁不用 HTTP 快取、不經過 service worker（只影響這個分頁的連線，不會清掉手機上的快取）
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      await cdp.send("Network.setBypassServiceWorker", { bypass: true });
    }
    const t0 = Date.now();
    const res = await page.goto(base + p, { waitUntil: "load", timeout: 60_000 });
    row.status = res?.status();
    row.loadMs = Date.now() - t0;
    await sleep(quick ? 1500 : 3000); // 讓進場動畫、Hero 第一幀、即時資料先跑完

    Object.assign(row, await page.evaluate(snapshot));
    row.ux = await page.evaluate(uxChecks);
    if (first && !quick) {
      probing = true;
      row.caps = await page.evaluate(capabilities);
      await sleep(300);
      probing = false;
      dev.screencap(path.join(out, "device-screen.png")); // 真的螢幕（含狀態列、網址列），證明是在手機上跑的
    }

    if (!quick) {
    // 待機：停在最上面 3 秒
    await page.evaluate(startSampling);
    await sleep(3000);
    row.idle = await page.evaluate(stopSampling);

    // 觸控捲動：往下捲最多 3000px（1200px/秒），走 Chrome 真的觸控手勢路徑（合成器捲動），不是 window.scrollTo
    const dist = Math.min(3000, row.pageHeight - row.height);
    if (dist > 200) {
      const cdp = await context.newCDPSession(page);
      const sf = dev.frames();
      await page.evaluate(startSampling);
      sf?.clear();
      await cdp.send("Input.synthesizeScrollGesture", {
        x: Math.round(row.width / 2),
        y: Math.round(row.height * 0.75),
        yDistance: -dist,
        speed: 1200,
        gestureSourceType: "touch",
      });
      const screen = sf?.read() ?? null; // 螢幕實際送出的影格（合成器），跟主執行緒的 rAF 分開看
      row.scroll = { ...(await page.evaluate(stopSampling)), screen, distance: dist, scrolledTo: await page.evaluate(() => Math.round(scrollY)) };
      // 第二遍：回到最上面再捲一次。內容都已經點陣化過、淡入也播過，只有第一遍卡＝「第一次出現的代價」（C18 就是這樣找到的），兩遍都卡＝一直都慢
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await sleep(2500);
      await page.evaluate(startSampling);
      sf?.clear();
      await cdp.send("Input.synthesizeScrollGesture", { x: Math.round(row.width / 2), y: Math.round(row.height * 0.75), yDistance: -dist, speed: 1200, gestureSourceType: "touch" });
      const screen2 = sf?.read() ?? null;
      row.scroll2 = { ...(await page.evaluate(stopSampling)), screen: screen2 };
      await cdp.detach().catch(() => {});
    }

    }

    // 截圖：一個螢幕高度一張、從最上面往下
    row.shots = [];
    for (let y = 0, n = 1; n <= maxShots && y < row.pageHeight; y += row.height, n++) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
      await sleep(800);
      const name = `${slugOf(p)}-${String(n).padStart(2, "0")}.png`;
      await page.screenshot({ path: path.join(out, name), timeout: 60_000 });
      row.shots.push(name);
    }
    if (runAxe) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: dark ? "dark" : null });
      await sleep(800);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).exclude("canvas").analyze();
      row.axe = axe.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, targets: v.nodes.slice(0, 4).map((x) => String(x.target.at(-1)).slice(0, 80)), why: v.nodes[0]?.any?.[0]?.message?.slice(0, 160) ?? "" }));
      await page.emulateMedia({ reducedMotion: reducedMotion ? "reduce" : null, colorScheme: dark ? "dark" : null });
    }
    row.theme = await page.evaluate(() => document.documentElement.dataset.theme ?? "");
    Object.assign(row, await page.evaluate(() => ({ heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null })));
  } catch (e) {
    row.error = String(e.message ?? e).slice(0, 200);
  } finally {
    closing = true;
    await page.close().catch(() => {});
  }
  return row;
}

/** 頁面腳本之前先裝好：LCP／CLS／長動畫影格觀察器、Hero 畫布每次重畫的計數、rAF 回呼花的時間 */
function instrument({ notMe, css, dark }) {
  if (dark) {
    // layout.tsx 的 inline script 讀 localStorage.theme 決定 data-theme：只讓這個分頁讀到 dark，不寫進手機的 localStorage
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

/** 手機 UX：太小的字（<11px）、文字被裁掉（overflow 藏起來、沒有 …、也不是可以捲的容器）。只算看得到的元素 */
function uxChecks() {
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
    if (ownText && parseFloat(cs.fontSize) < 11) small.push({ px: parseFloat(cs.fontSize), el: who(el), text: text(el) });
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
    ttfb: nav ? Math.round(nav.responseStart) : null,
    dcl: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
    requests: res.length + 1,
    transferKB: Math.round(((nav?.transferSize ?? 0) + res.reduce((a, r) => a + (r.transferSize || 0), 0)) / 1024),
    hero: canvas ? { css: `${canvas.clientWidth}×${canvas.clientHeight}`, backing: `${canvas.width}×${canvas.height}`, renderer: window.__heroRenderer ?? "canvas2d" } : null,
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

/**
 * 開新分頁並叫到前面（背景分頁的 rAF 會停）。Android Chrome 的新分頁建好後自己還會再導一次 about:blank，
 * 馬上 goto 會被打斷（2026-11-30 實測：chrome://gpu 那頁報 interrupted by another navigation to "about:blank"）→ 等它導完
 */
async function newTab(context) {
  const page = await context.newPage();
  // 不送 Web Vitals 回報（2026-12-01）：這支打正式站時，回報會被記成「真實訪客」——/stats 跟元素歸因裡 A21s 的快速跳轉 600ms、捲到底才算的 LCP 6.2 秒都是測試按出來的
  // 回 204 而不是 abort()：abort 的請求會被算成「失敗請求」，每頁多 5 筆（LCP、CLS、INP…各一筆；2026-12-01 全站掃描每頁都是 5）
  await page.route("**/api/web-vitals", (r) => r.fulfill({ status: 204, body: "" }));
  await page.bringToFront();
  await page.waitForLoadState("load").catch(() => {});
  await sleep(800);
  return page;
}

function slugOf(p) {
  return p === "/" ? "home" : p.replace(/^\//, "").replace(/[^\w-]+/g, "_");
}

function line(r) {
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
  return `${r.path.padEnd(34)} ${r.theme === "dark" ? "[深色] " : ""}LCP ${r.lcp}ms CLS ${r.cls} 載入 ${r.loadMs}ms｜${quick ? "" : `待機 ${r.idle?.fps}fps${hero}｜${scroll}｜`}${noise.length ? noise.join("、") : "乾淨"}${axe}${ux}`;
}

function summary() {
  const c = caps?.page ?? {};
  const g = caps?.gpuPage?.status ?? {};
  const rowsMd = rows
    .map((r) =>
      r.error
        ? `| \`${r.path}\` | ✗ ${r.error.replace(/\|/g, "／")} | | | | | | |`
        : `| \`${r.path}\` | ${r.lcp}（${r.lcpEl.replace(/\|/g, "／")}） | ${r.cls} | ${r.loadMs} | ${r.idle?.fps}${r.hero ? `／Hero ${r.idle?.heroPerSec}` : ""} | ${r.scroll?.screen ? `${r.scroll.screen.fps}（掉格 ${r.scroll.screen.janky}）` : "—"}${r.scroll2?.screen ? `；第二遍 ${r.scroll2.screen.fps}（${r.scroll2.screen.janky}）` : ""} | ${r.scroll ? `${r.scroll.fps}（>50ms ${r.scroll.slow}、最長 ${r.scroll.max}ms）` : "—"} | ${r.consoleErrors.length}／${r.errors.length}／${r.failed.length} |`,
    )
    .join("\n");
  return `# 手機實機檢查 ${stamp}

- 網站：${base}（${cold ? "第一次造訪：不用快取、不經過 service worker" : "回訪：用手機現有的快取"}${dark ? "；深色模式" : ""}）
- 裝置：${info.model}，Android ${info.android}，Chrome ${info.chrome}，${info.gles}，RAM ${info.ramGB} GB，螢幕 ${info.screen} @ ${info.density}dpi → CSS ${rows[0]?.width ?? "?"}×${rows[0]?.height ?? "?"}（DPR ${rows[0]?.dpr ?? "?"}）
- WebGPU：navigator.gpu ${c.webgpuApi ? "有" : "沒有"}、adapter ${c.webgpuAdapter ? "拿得到" : "拿不到"}${c.webgpuError ? `（${c.webgpuError}）` : ""}；chrome://gpu：WebGPU「${g.WebGPU ?? "?"}」、Vulkan「${g.Vulkan ?? "?"}」、WebGL2「${g.WebGL2 ?? "?"}」
- WebGL2 renderer：${c.glRenderer ?? "?"}
- CPU 核心 ${c.cores ?? "?"}、deviceMemory ${c.deviceMemoryGB ?? "?"} GB、網路 ${c.connection ?? "?"}

| 頁面 | LCP ms（元素） | CLS | 載入 ms | 待機 fps／Hero 次/秒 | 捲動：螢幕 fps（第一遍；第二遍） | 捲動：主執行緒 fps | console 錯誤／例外／失敗請求 |
|---|---|---|---|---|---|---|---|
${rowsMd}
${rows.some((r) => r.ux?.smallText || r.ux?.clippedN) ? `\n## UX：小於 11px 的字、被裁掉的字\n\n${rows.filter((r) => r.ux?.smallText || r.ux?.clippedN).map((r) => `- \`${r.path}\`：小字 ${r.ux.smallText}（${Object.entries(r.ux.smallSizes).map(([k, v]) => `${k}px×${v}`).join("、")}）例：${r.ux.smallEx.map((x) => `${x.px}px「${x.text}」`).join("、")}${r.ux.clippedN ? `；裁字 ${r.ux.clippedN}：${r.ux.clipped.map((x) => `「${x.text}」+${x.over}px ${x.el}`).join("、")}` : ""}`.replace(/\|/g, "／")).join("\n")}\n` : ""}${rows.some((r) => r.axe?.length) ? `\n## axe（減少動態效果下掃）\n\n${rows.filter((r) => r.axe?.length).map((r) => `- \`${r.path}\`：${r.axe.map((v) => `${v.id}（${v.impact}）×${v.n}：${v.targets.join("、")}${v.why ? `——${v.why}` : ""}`).join("；")}`).join("\n")}\n` : ""}`;
}
