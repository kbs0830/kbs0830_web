// 手機實機檢查（2026-11-30，使用者：「我有一格A21S閒置的可以做手機測試!」）：Galaxy A21s（SM-A217F：Exynos 850／Mali-G52、3.7GB RAM、Android 11）
// 是低階手機，補上 Playwright 390px 模擬（用的是桌機 CPU）量不到的：真的慢 CPU、真的手機 GPU、真的觸控捲動。
// 跟 tablet-check.mjs 同一條路：adb 無線偵錯 → adb forward 到手機 Chrome 的 DevTools socket → Playwright connectOverCDP 操作「手機上真的 Chrome」
// （不用 Playwright 的 _android.launchBrowser：要手機 Chrome 開 flags，沒開會無聲卡住，見 kbs-testing 技能檔「平板實機檢查」）。
//
// 「每頁量什麼」的程式在 scripts/lib/page-check.mjs（2026-12-01 搬出去，桌機版 desktop-check.mjs 跑同一套）；這支只剩手機這一層：adb、SurfaceFlinger、觸控。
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
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { pickDevice, unstickEmptyTabs } from "./lib/android.mjs";
import { arg, flag } from "./lib/cli.mjs";
import { badRows, chromeGpu, localBaseOk, openTab, readPageOptions, runPages, summaryTable } from "./lib/page-check.mjs";

const o = await readPageOptions({ outRoot: "kbs0830-phone" });

let dev;
try {
  dev = pickDevice({ serial: arg("serial"), model: arg("model", flag("serial") ? undefined : "SM-A217F") });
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

dev.keepAwake(); // 叫醒螢幕、測試期間不休眠；預設結束不關螢幕（全部量完那一支加 --screen-off，或跑 phone-done.mjs）。鎖著的話還是要你解鎖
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
let reverse;
if (o.local) {
  if (!(await localBaseOk(o))) {
    console.error(`桌機的 ${o.base} 沒有回應：先 \`node scripts/test-server.js start\`，用它印出來的 port。`);
    process.exit(1);
  }
  reverse = dev.reverse(o.local);
  console.log(`adb reverse tcp:${o.local}：手機的 localhost:${o.local} → 桌機`);
}

// 手機這一層（lib/page-check.mjs 的 PageTarget）：螢幕影格讀 SurfaceFlinger、捲動用觸控、第一頁用 adb 拍真的螢幕
/** @type {import("./lib/page-check.mjs").PageTarget} */
const target = {
  kind: "phone",
  gesture: "touch",
  minFontPx: 11,
  newTab: (context) => openTab(context, { settleMs: 800 }),
  frames: () => dev.frames(),
  screencap: (file) => dev.screencap(file), // 真的螢幕（含狀態列、網址列），證明是在手機上跑的
};

const fwd = dev.forwardDevtools();
let rows = [];
let caps = null;
let browser;
try {
  const fixed = await unstickEmptyTabs(fwd.port); // 不然 connectOverCDP 會卡到逾時，原因見 lib/android.mjs
  if (fixed) console.log(`（手機上有 ${fixed} 個從沒導航過的空分頁，先導到 about:blank）`);
  browser = await chromium.connectOverCDP(`http://localhost:${fwd.port}`, { timeout: 60_000 });
  const context = browser.contexts()[0];
  caps = { gpuPage: o.quick ? null : await chromeGpu(context, target) };
  const r = await runPages(context, o, target);
  rows = r.rows;
  caps.page = r.pageCaps;
} finally {
  await browser?.close().catch(() => {}); // connectOverCDP 的 close 只斷線，不會關手機上的 Chrome
  fwd.remove();
  reverse?.remove();
}

fs.writeFileSync(path.join(o.out, "results.json"), JSON.stringify({ base: o.base, device: info, caps, rows }, null, 2));
fs.writeFileSync(path.join(o.out, "summary.md"), summary());
console.log(
  `\nWebGPU：navigator.gpu ${caps?.page?.webgpuApi ? "有" : "沒有"}、adapter ${caps?.page?.webgpuAdapter ? "拿得到" : "拿不到"}；chrome://gpu：${caps?.gpuPage?.status?.WebGPU ?? "?"}；WebGL2：${caps?.page?.glRenderer ?? "?"}`,
);
console.log(`截圖、results.json、summary.md：${o.out}`);
const bad = badRows(rows);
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

function summary() {
  const c = caps?.page ?? {};
  const g = caps?.gpuPage?.status ?? {};
  return `# 手機實機檢查 ${o.stamp}

- 網站：${o.base}（${o.cold ? "第一次造訪：不用快取、不經過 service worker" : "回訪：用手機現有的快取"}${o.dark ? "；深色模式" : ""}）
- 裝置：${info.model}，Android ${info.android}，Chrome ${info.chrome}，${info.gles}，RAM ${info.ramGB} GB，螢幕 ${info.screen} @ ${info.density}dpi → CSS ${rows[0]?.width ?? "?"}×${rows[0]?.height ?? "?"}（DPR ${rows[0]?.dpr ?? "?"}）
- WebGPU：navigator.gpu ${c.webgpuApi ? "有" : "沒有"}、adapter ${c.webgpuAdapter ? "拿得到" : "拿不到"}${c.webgpuError ? `（${c.webgpuError}）` : ""}；chrome://gpu：WebGPU「${g.WebGPU ?? "?"}」、Vulkan「${g.Vulkan ?? "?"}」、WebGL2「${g.WebGL2 ?? "?"}」
- WebGL2 renderer：${c.glRenderer ?? "?"}
- CPU 核心 ${c.cores ?? "?"}、deviceMemory ${c.deviceMemoryGB ?? "?"} GB、網路 ${c.connection ?? "?"}

${summaryTable(rows, { minFontPx: target.minFontPx })}`;
}
