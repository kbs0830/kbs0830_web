// iPhone 實機檢查（2026-12-08，使用者：BrowserStack 學生包開通後「大改都做」）：BrowserStack Automate Mobile 上「真的 iPhone 的 Safari」。
// 補 phone-check.mjs（A21s，只有 Android Chrome）跟 Playwright 的 WebKit（桌機 WebKit，不是 iOS Safari，判斷不了 Temporal 之類實際支援什麼）量不到的。
//
// 連線方式（2026-12-08 實測）：Playwright 的 `webkit.connect(wss://cdp.browserstack.com/playwright?caps=<JSON>)`。
//   caps 要「平面 camelCase」：browser:"safari"、realMobile:true、deviceName、osVersion、userName、accessKey（Selenium 風格的 device／os_version／real_mobile 不要用）。
//   userName／accessKey 要同時用 browserstack.username／browserstack.accessKey 再放一份（只放前兩個，連線 1 秒就被關）。
//   BrowserStack 把它當遠端 WebKit，限制（2026-12-08 實測）：只允許 1 個 context、1 個分頁（整輪共用）；**沒有 CDP**（不能 newCDPSession、沒有觸控捲動手勢、沒有 trace）；
//   **addInitScript 不能用**（會讓後面的指令全部壞掉）、**emulateMedia 不能用**（Unsupported Playwright command on iOS）；evaluate 的參數會被丟掉（見 lib/page-check.mjs 的 bake）。
//   能用：goto／screenshot／route／evaluate（無參數的箭頭函式）。所以跑的是 lib/page-check.mjs 那套裡不靠 CDP 的部分：LCP／FCP、橫向溢出、console 錯誤、失敗請求、UX（小字、裁字）、截圖、axe；--idle 另外量待機 fps。
//   LCP 觀察器不是每個 Safari 版本都有（lcpSupported=false 時 LCP 顯示 —，改看 FCP）；layout-shift 觀察器 iOS 26 實測沒有 → CLS 量不到，表格顯示 —。
//
// 另外在第一頁偵測「iOS Safari 實際支援什麼」：Temporal、View Transitions、:has()、WebGPU、scroll-driven animation、@starting-style、popover… 站上有用到的那些，寫進 summary.md。
//
// ⚠️ 額度：Automate Mobile 只有 1 個平行。**全部頁面用同一個連線跑完就關**（一次 session，session 開著就在計分鐘）。結束一定關 session（finally、Ctrl+C）並回報這次用了幾分鐘。
// 金鑰從 .env.local 的 BROWSERSTACK_USERNAME／BROWSERSTACK_ACCESS_KEY 讀（scripts/lib/env-file.js；在 worktree 裡會往上找正式站資料夾那份），不印出、不進檔名、不進 log。
// session／build 名稱只用 "site-check <時間>"，不放本名。只打 kbs0830.com（正式站）或它的子網域。
// 打正式站時擋掉 /api/web-vitals（page-check 的 openTab 做的，回 204），不污染真實數據。
//
// 用法：node scripts/iphone-check.mjs [--base https://kbs0830.com] [--paths /,/tools,/tools/jpy] [--shots 2] [--device "iPhone 17"] [--os 26] [--axe] [--dark] [--idle] [--out <資料夾>] [--as-visitor]
//   --device／--os：機型與 iOS 版本（預設 iPhone 17／26）。可用清單：node scripts/iphone-check.mjs --list-devices（用 BrowserStack REST API，不開 session、不算分鐘）
//   --idle：每頁多量待機 3 秒的 rAF fps（沒有捲動量測；會多花約 3 秒／頁）
//   --sitemap：全站（一頁約 8～15 秒，session 時間會很長，先用 --paths 抽樣）
//   --paths：Git Bash 會把開頭是 / 的參數改成 C:/Program Files/Git/…，用 PowerShell 跑或加 MSYS_NO_PATHCONV=1
// 輸出：--out（預設 <暫存資料夾>/kbs0830-iphone/<時間>）裡的截圖、results.json、summary.md；終端機每頁印一行。

import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { webkit } from "@playwright/test";
import { arg, flag } from "./lib/cli.mjs";
import { deploying, waitForDeploy } from "./lib/deploy-lock.mjs";
import { badRows, bake, openTab, readPageOptions, runPages, summaryTable } from "./lib/page-check.mjs";

const require = createRequire(import.meta.url);
const { readEnvFile } = require("./lib/env-file.js");

const API = "https://api.browserstack.com/automate";

const { user, key } = findKeys();
const auth = `Basic ${Buffer.from(`${user}:${key}`).toString("base64")}`;
const bs = (p) => fetch(`${API}/${p}`, { headers: { Authorization: auth }, signal: AbortSignal.timeout(20_000) }).then((r) => r.json());
const hideKey = (s) => String(s).split(key).join("***").split(encodeURIComponent(key)).join("***");

if (flag("list-devices")) {
  const all = await bs("browsers.json");
  const rows = new Map();
  for (const b of all) if (b.os === "ios" && /^iPhone/.test(b.device ?? "")) rows.set(`${b.device}|${b.os_version}`, b);
  console.log([...rows.values()].map((b) => `${b.device}（iOS ${b.os_version}）`).join("\n"));
  process.exit(0);
}

const o = await readPageOptions({ outRoot: "kbs0830-iphone", defaultPaths: "/,/tools,/tools/jpy,/tools/election-map,/blog/task-scheduler-72-hours" });
const host = new URL(o.base).hostname;
if (!/(^|\.)kbs0830\.com$/.test(host)) {
  console.error(`只打 kbs0830.com（正式站）或它的子網域，不打 ${host}。（BrowserStack 連不到桌機的 localhost，要測還沒部署的版本請先推到有網址的測試站）`);
  process.exit(1);
}
o.quick = !flag("idle"); // page-check 的 quick＝不量待機／捲動；iPhone 沒有 CDP 本來就沒有捲動量測，待機要 --idle 才量（省 session 分鐘）
const device = arg("device", "iPhone 17");
const osVersion = arg("os", "26");

const buildName = `site-check ${o.stamp}`;
const caps = { browser: "safari", realMobile: true, deviceName: device, osVersion, projectName: "site-check", buildName, sessionName: `site-check ${device} iOS ${osVersion}`, userName: user, accessKey: key, "browserstack.username": user, "browserstack.accessKey": key };
const ws = `wss://cdp.browserstack.com/playwright?caps=${encodeURIComponent(JSON.stringify(caps))}`;

/** @type {import("./lib/page-check.mjs").PageTarget} */
const target = {
  kind: "phone",
  gesture: "touch",
  noCdp: true,
  ignoreConsole: /^\[Report Only\] This requires a TrustedScriptURL/,
  minFontPx: 11,
  newTab: newTab,
  frames: () => null,
};

// BrowserStack 的 iPhone 只允許 1 個 context、1 個分頁（關掉就開不出新的：「Only one browser tab is allowed」，2026-12-08 實測）
// → 整輪共用同一個分頁：checkPage 量完呼叫的 close() 改成「拿掉這頁加的監聽器、回到空白頁」，真的關要到最後
let tab;
async function newTab(context) {
  if (!tab) {
    tab = await openTab(context);
    const realClose = tab.close.bind(tab);
    tab.close = async () => {
      tab.removeAllListeners();
      await tab.goto("about:blank").catch(() => {});
    };
    tab.realClose = realClose;
  }
  await tab.goto("about:blank").catch(() => {});
  return tab;
}

let browser;
let rows = [];
let features = null;
let status = "passed";
let reason = "";
const t0 = Date.now();
const closeBrowser = async () => {
  if (!browser) return;
  const b = browser;
  browser = undefined;
  await b.close().catch(() => {});
};
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    console.error(`\n${sig}：關掉 BrowserStack session…`);
    void closeBrowser().finally(() => process.exit(130));
  });
}

// 保險：整輪最多跑 --max-minutes 分鐘（預設 12）。遠端的 evaluate 沒有逾時，卡住的話 session 會一直開著計分鐘（2026-12-08 實測卡了 9 分鐘）
const maxMin = Number(arg("max-minutes", "12"));
setTimeout(() => {
  console.error(`
⚠️ 超過 ${maxMin} 分鐘還沒跑完，關掉 BrowserStack session（已跑完的頁面不會寫進 results.json，用 --paths 縮小範圍）`);
  void closeBrowser().finally(() => process.exit(4));
}, maxMin * 60_000).unref();

// 部署中：先等部署做完再連線（連著等會被 BrowserStack 的閒置逾時 90 秒踢掉，2026-12-08 實測 session 變 error、腳本空轉）
if (o.watchDeploy) await waitForDeploy();
// 跑到一半才開始部署：runPages 會停下來等（最多 15 分鐘），這段時間每 30 秒送一個最小指令，session 才不會因閒置被關
const keepAlive = setInterval(() => {
  if (tab && deploying()) void tab.evaluate(bake(() => 1)).catch(() => {});
}, 30_000);
keepAlive.unref();

try {
  console.log(`連線 BrowserStack：${device}（iOS ${osVersion}）真機 Safari…`);
  browser = await webkit.connect(ws, { timeout: 240_000 });
  console.log(`已連上（${Math.round((Date.now() - t0) / 1000)} 秒）`);
  const context = await browser.newContext();
  await prepareStorage(context, o);
  features = await detectFeatures(context, o);
  console.log(`${features.ua.match(/OS (\S+) like/)?.[1]?.replaceAll("_", ".") ?? "?"}／Safari ${features.ua.match(/Version\/(\S+)/)?.[1] ?? "?"}｜${features.width}×${features.height} @${features.dpr}x｜Temporal ${features.flags.temporal ? "有" : "沒有"}`);
  const r = await runPages(context, o, target);
  rows = r.rows;
  const bad = badRows(rows);
  if (bad.length) {
    status = "failed";
    reason = `${bad.length} 頁有問題`;
  }
  await markSession(context);
} catch (e) {
  status = "failed";
  reason = "連線或執行失敗";
  console.error(`✗ ${hideKey(e.message ?? e).slice(-500)}`);
  process.exitCode = 2;
} finally {
  await closeBrowser();
}
const wallSec = Math.round((Date.now() - t0) / 1000);

const usage = await sessionUsage(buildName);
fs.writeFileSync(path.join(o.out, "results.json"), JSON.stringify({ base: o.base, device: { name: device, osVersion }, features, usage, wallSec, rows }, null, 2));
fs.writeFileSync(path.join(o.out, "summary.md"), summary());
if (features) console.log(`\niOS Safari 功能：${Object.entries(features.flags).map(([k, v]) => `${k} ${v ? "✓" : "✗"}`).join("、")}`);
console.log(`BrowserStack：session 用了 ${usage?.durationSec ?? "?"} 秒（連線到關閉共 ${wallSec} 秒）；狀態 ${usage?.status ?? "?"}；執行中的平行 session ${usage?.running ?? "?"}`);
console.log(`截圖、results.json、summary.md：${o.out}`);
if (badRows(rows).length) {
  console.log(`⚠️ ${badRows(rows).length} 頁有問題（出錯、橫向溢出、console 錯誤或頁面例外）`);
  process.exitCode ||= 1;
}

// ───────────────────────────────────────────────

/** 金鑰：先看 repo 根（worktree 的）、再往上找（正式站資料夾那份）。只回傳，不印 */
function findKeys() {
  let dir = path.resolve(import.meta.dirname, "..");
  for (let i = 0; i < 6; i++) {
    const f = path.join(dir, ".env.local");
    if (fs.existsSync(f)) {
      const e = readEnvFile(f);
      if (e.BROWSERSTACK_USERNAME && e.BROWSERSTACK_ACCESS_KEY) return { user: e.BROWSERSTACK_USERNAME, key: e.BROWSERSTACK_ACCESS_KEY };
    }
    dir = path.dirname(dir);
  }
  console.error("找不到 BROWSERSTACK_USERNAME／BROWSERSTACK_ACCESS_KEY（要放在 .env.local）");
  process.exit(1);
}

/** 在 BrowserStack 的 session 上標「通過／失敗」（只是後台看的標記，不影響結果） */
async function markSession(context) {
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    await page.evaluate(() => {}, `browserstack_executor: ${JSON.stringify({ action: "setSessionStatus", arguments: { status, reason } })}`);
  } catch {}
}

/** 這次 build 的 session 用了幾秒、結束了沒（BrowserStack REST API；duration 單位是秒，session 結束後才有） */
async function sessionUsage(name) {
  for (let i = 0; i < 6; i++) {
    try {
      const builds = await bs("builds.json?limit=10");
      const b = builds.map((x) => x.automation_build).find((x) => x?.name === name);
      if (b) {
        const sessions = (await bs(`builds/${b.hashed_id}/sessions.json`)).map((x) => x.automation_session);
        const s = sessions[0];
        const plan = await bs("plan.json");
        // done／passed／failed 都是已結束；running 還在計時
        if (s && s.status !== "running") return { durationSec: s.duration, status: s.status, device: s.device, osVersion: s.os_version, running: plan.parallel_sessions_running };
      }
    } catch {}
    await sleep(2500);
  }
  return null;
}

/**
 * 不計入統計（localStorage kbs-not-me）跟深色（localStorage theme）要在載入頁面前就寫好，而 iPhone 沒有 addInitScript：
 * 先開 /robots.txt（純文字、不會被統計）在同一個來源寫 localStorage，之後每一頁都讀得到。真機每次 session 都是全新的 Safari，所以不會留在別人的瀏覽器裡
 */
async function prepareStorage(context, o) {
  const page = await newTab(context);
  try {
    await page.goto(`${o.base}/robots.txt`, { waitUntil: "load", timeout: 60_000 });
    await page.evaluate(
      bake(({ notMe, dark }) => {
        if (notMe) localStorage.setItem("kbs-not-me", "1");
        if (dark) localStorage.setItem("theme", "dark");
        return localStorage.getItem("kbs-not-me");
      }, { notMe: o.notMe, dark: o.dark }),
    );
  } finally {
    await page.close();
  }
}

/** 在真機 Safari 上偵測：站上用到的功能支不支援。開在 base 的頁面上（WebGPU 之類要 secure context） */
async function detectFeatures(context, o) {
  const page = await newTab(context);
  try {
    await page.goto(`${o.base}/`, { waitUntil: "load", timeout: 60_000 });
    return await page.evaluate(probe);
  } finally {
    await page.close();
  }
}

// 在頁面裡跑
async function probe() {
  const css = (a, b) => {
    try {
      return b === undefined ? CSS.supports(a) : CSS.supports(a, b);
    } catch {
      return false;
    }
  };
  const flags = {
    // 站上有用到的
    temporal: typeof globalThis.Temporal !== "undefined",
    viewTransitionApi: typeof document.startViewTransition === "function",
    viewTransitionCss: css("view-transition-name", "x"),
    has: css("selector(:has(*))"),
    webgpuApi: "gpu" in navigator,
    scrollDrivenAnimation: css("animation-timeline", "scroll()"),
    startingStyle: typeof window.CSSStartingStyleRule === "function",
    propertyAtRule: typeof CSS.registerProperty === "function",
    colorMix: css("color", "color-mix(in srgb, red, blue)"),
    containerQueries: css("container-type", "inline-size"),
    textWrapBalance: css("text-wrap", "balance"),
    popover: typeof HTMLElement.prototype.togglePopover === "function",
    inert: "inert" in HTMLElement.prototype,
    subgrid: css("grid-template-columns", "subgrid"),
    contentVisibility: css("content-visibility", "auto"),
    dvh: css("height", "100dvh"),
    svh: css("height", "100svh"),
    backdropFilter: css("backdrop-filter", "blur(1px)") || css("-webkit-backdrop-filter", "blur(1px)"),
    interpolateSize: css("interpolate-size", "allow-keywords"),
    fieldSizing: css("field-sizing", "content"),
    intlSegmenter: typeof Intl.Segmenter === "function",
    speculationRules: typeof HTMLScriptElement.supports === "function" && HTMLScriptElement.supports("speculationrules"),
    requestIdleCallback: typeof requestIdleCallback === "function",
    schedulerYield: typeof globalThis.scheduler?.yield === "function",
    structuredClone: typeof structuredClone === "function",
    promiseWithResolvers: typeof Promise.withResolvers === "function",
    arrayToSorted: typeof [].toSorted === "function",
    objectGroupBy: typeof Object.groupBy === "function",
    urlCanParse: typeof URL.canParse === "function",
    abortSignalTimeout: typeof AbortSignal.timeout === "function",
    resizeObserver: typeof ResizeObserver === "function",
    webShare: typeof navigator.share === "function",
    vibrate: typeof navigator.vibrate === "function",
    wakeLock: "wakeLock" in navigator,
    offscreenCanvas: typeof OffscreenCanvas === "function",
    compressionStream: typeof CompressionStream === "function",
    navigationApi: "navigation" in window,
    cssAnchorPositioning: css("anchor-name", "--a"),
    lightDark: css("color", "light-dark(red, blue)"),
    oklch: css("color", "oklch(0.5 0.1 200)"),
  };
  const r = {
    ua: navigator.userAgent,
    width: innerWidth,
    height: innerHeight,
    dpr: devicePixelRatio,
    cores: navigator.hardwareConcurrency,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    darkScheme: matchMedia("(prefers-color-scheme: dark)").matches,
    performanceEntryTypes: PerformanceObserver.supportedEntryTypes ?? [],
    flags,
  };
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    r.webgl2 = !!gl;
    if (gl) {
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      r.glRenderer = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {}
  if (flags.webgpuApi) {
    try {
      r.webgpuAdapter = !!(await navigator.gpu.requestAdapter());
    } catch (e) {
      r.webgpuError = String(e).slice(0, 120);
    }
  }
  return r;
}

function summary() {
  const f = features;
  const yes = (v) => (v ? "✓ 有" : "✗ 沒有");
  const flagRows = f ? Object.entries(f.flags).map(([k, v]) => `| ${k} | ${yes(v)} |`).join("\n") : "";
  const clsOk = f?.performanceEntryTypes.includes("layout-shift"); // Safari 沒有 layout-shift 觀察器（26 實測也沒有）：CLS 量不到，不是 0
  const compact = rows
    .map((r) =>
      r.error
        ? `| \`${r.path}\` | ✗ ${r.error.replaceAll("|", "／")} | | | | | | |`
        : `| \`${r.path}\` | ${r.lcpSupported ? r.lcp : "—（沒有 LCP 觀察器）"} | ${r.fcp} | ${clsOk ? r.cls : "—"} | ${r.overflowX > 0 ? `${r.overflowX}px` : "0"} | ${r.consoleErrors.length}／${r.errors.length}／${r.failed.length} | ${r.axe ? r.axe.length : "（沒跑）"} | ${r.ux ? `${r.ux.smallText}／${r.ux.clippedN}` : ""} |`,
    )
    .join("\n");
  const details = rows
    .filter((r) => r.consoleErrors.length || r.errors.length || r.failed.length || r.overflowX > 0)
    .map((r) => `- \`${r.path}\`：${[r.overflowX > 0 && `橫向溢出 ${r.overflowX}px`, ...r.consoleErrors.slice(0, 3).map((x) => `console：${x}`), ...r.errors.slice(0, 3).map((x) => `例外：${x}`), ...r.failed.slice(0, 3).map((x) => `失敗：${x}`)].filter(Boolean).join("；")}`.replaceAll("|", "／"))
    .join("\n");
  // summaryTable 前面那張表是手機／桌機的欄位（待機 fps、捲動 fps），iPhone 沒有，只拿後面 UX、axe 兩段
  const extra = summaryTable(rows, { minFontPx: target.minFontPx }).split(/\n(?=## )/).slice(1).join("\n").replace("axe（減少動態效果下掃）", "axe（iPhone 不能開減少動態效果：先把整頁捲過一遍讓淡入播完再掃）");
  return `# iPhone 實機檢查 ${o.stamp}

- 網站：${o.base}${o.dark ? "（深色模式）" : ""}
- 裝置：BrowserStack 真機 ${usage?.device ?? device}，iOS ${usage?.osVersion ?? osVersion}；UA：${f?.ua ?? "?"}
- 畫面：${f ? `${f.width}×${f.height} CSS px @${f.dpr}x` : "?"}、WebGL2 ${f?.webgl2 ? `有（${f.glRenderer}）` : "沒有"}、WebGPU ${f?.flags.webgpuApi ? `API 有、adapter ${f.webgpuAdapter ? "拿得到" : "拿不到"}${f.webgpuError ? `（${f.webgpuError}）` : ""}` : "API 不存在"}
- Performance 觀察器支援：${f?.performanceEntryTypes.join("、") ?? "?"}
- BrowserStack：session ${usage?.durationSec ?? "?"} 秒（連線到關閉 ${wallSec} 秒）、狀態 ${usage?.status ?? "?"}

## 每頁

| 頁面 | LCP ms | FCP ms | CLS | 橫向溢出 | console 錯誤／例外／失敗請求 | axe 違規數 | 小字／裁字 |
|---|---|---|---|---|---|---|---|
${compact}
${details ? `\n### 出問題的\n\n${details}\n` : ""}
## iOS Safari 功能支援（真機偵測）

| 功能 | 結果 |
|---|---|
${flagRows}

${clsOk ? "" : "> CLS 欄是「—」：iOS Safari 沒有 layout-shift 觀察器，量不到（不是 0）。想看版面位移請用 Android／桌機的實機檢查。\n\n"}${extra}`;
}
