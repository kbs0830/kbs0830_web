// 平板實機檢查（TODO T2，2026-11-30）：用 adb 無線偵錯連到 Tab S9+，透過 Chrome DevTools 協定（adb forward）操作平板上「真的 Chrome」，
// 直向＋橫向各打開幾個頁面，截圖、量 LCP／CLS／有沒有橫向捲動、跑 axe（嚴重／重大的無障礙問題）。
// 手機模擬（Playwright 的 390px）用的是桌機 CPU，平板區間（768～1280px）更是幾乎沒人看過——這支補上實機。
//
// 為什麼不用 Playwright 的 _android.launchBrowser：它要在平板 Chrome 開「chrome://flags/#enable-command-line-on-non-rooted-devices」，
// 沒開就卡住不動（2026-11-30 實測）。改用 `adb forward tcp:<port> localabstract:chrome_devtools_remote`＋`chromium.connectOverCDP`，
// 不用改平板任何 Chrome 設定（chrome://inspect 也是同一條路）。
//
// 前置（只做一次）：平板「開發人員選項 → 無線偵錯」用配對碼跟桌機配對（adb pair），關掉三星的「自動封鎖程式」；
//   之後 `adb devices` 看得到平板（device）就行。平板要亮著、已解鎖、跟桌機同一個 Wi-Fi。
// 用法：node scripts/tablet-check.mjs [--base https://kbs0830.com] [--paths /,/blog] [--out <資料夾>]
//   --base：預設打正式站（平板打不到桌機的 localhost）；要驗改動，部署後再跑，或給桌機區網 IP 的測試站（要放行防火牆）
//   --paths：要檢查的路徑（逗號分隔）。預設：首頁、/blog、一篇文章、/tools、/radar、/resume
// 輸出：截圖＋results.json 放在 --out（預設 <暫存資料夾>/kbs0830-tablet/<時間>），終端機印每頁一行摘要。
// 做完會把平板的自動旋轉、螢幕常亮設定還原，並關掉自己開的分頁、移除 adb forward。不會裝任何東西到平板、不碰別的 App。

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const base = arg("base", "https://kbs0830.com").replace(/\/$/, "");
const paths = arg("paths", "/,/blog,/blog/task-scheduler-72-hours,/tools,/radar,/resume").split(",");
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const out = arg("out", path.join(os.tmpdir(), "kbs0830-tablet", stamp));
const PORT = 9223;
fs.mkdirSync(out, { recursive: true });

// adb：環境變數 ADB > Android SDK 預設位置 > PATH
const sdkAdb = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Android", "Sdk", "platform-tools", "adb.exe") : "";
const ADB = process.env.ADB || (sdkAdb && fs.existsSync(sdkAdb) ? sdkAdb : "adb");
const adb = (...args) => execFileSync(ADB, args, { encoding: "utf8", windowsHide: true, timeout: 30_000 }).trim();
const shell = (cmd) => adb("shell", cmd);

const devices = adb("devices", "-l").split("\n").slice(1).filter((l) => /\sdevice\s/.test(l));
if (devices.length === 0) {
  console.error("找不到平板：先 `adb devices` 確認有一行 device（沒有的話重做無線偵錯的配對／連線）。");
  process.exit(1);
}
console.log(`裝置：${/model:(\S+)/.exec(devices[0])?.[1] ?? devices[0]}`);

const prev = {
  auto: shell("settings get system accelerometer_rotation"),
  rot: shell("settings get system user_rotation"),
  stay: shell("settings get global stay_on_while_plugged_in"),
};
const restore = () => {
  for (const cmd of [
    `settings put system user_rotation ${prev.rot === "null" ? 0 : prev.rot}`,
    `settings put system accelerometer_rotation ${prev.auto === "null" ? 1 : prev.auto}`,
    `settings put global stay_on_while_plugged_in ${prev.stay === "null" ? 0 : prev.stay}`,
  ]) {
    try {
      shell(cmd);
    } catch {}
  }
  try {
    adb("forward", "--remove", `tcp:${PORT}`);
  } catch {}
};

// 充電中保持螢幕常亮（測試期間不要自己休眠）；平板要先由你解鎖——鎖定密碼我不會也不能輸入
shell("settings put global stay_on_while_plugged_in 7");
shell("input keyevent KEYCODE_WAKEUP");
if (!shell("dumpsys power").includes("mWakefulness=Awake")) {
  console.error("平板螢幕是關的：先解鎖、保持亮著，再跑一次。");
  restore();
  process.exit(2);
}
// Chrome 要在前景、而且已經在跑（DevTools 的 socket 才存在）
shell("am start -a android.intent.action.VIEW -d about:blank com.android.chrome");
await sleep(2500);
adb("forward", `tcp:${PORT}`, "localabstract:chrome_devtools_remote");

const rows = [];
let browser;
try {
  browser = await chromium.connectOverCDP(`http://localhost:${PORT}`, { timeout: 20_000 });
  const context = browser.contexts()[0];
  shell("settings put system accelerometer_rotation 0"); // 先關自動旋轉，才能用 user_rotation 指定方向
  for (const [orientation, rot] of [["portrait", 0], ["landscape", 1]]) {
    shell(`settings put system user_rotation ${rot}`);
    await sleep(2000);
    for (const p of paths) {
      const page = await context.newPage();
      const row = { orientation, path: p };
      try {
        await page.addInitScript(() => {
          window.__vitals = { lcp: 0, cls: 0 };
          new PerformanceObserver((l) => {
            for (const e of l.getEntries()) window.__vitals.lcp = Math.round(e.startTime);
          }).observe({ type: "largest-contentful-paint", buffered: true });
          new PerformanceObserver((l) => {
            for (const e of l.getEntries()) if (!e.hadRecentInput) window.__vitals.cls += e.value;
          }).observe({ type: "layout-shift", buffered: true });
        });
        await page.goto(base + p, { waitUntil: "load", timeout: 45_000 });
        await sleep(2500);
        Object.assign(
          row,
          await page.evaluate(() => ({
            width: window.innerWidth,
            height: window.innerHeight,
            dpr: window.devicePixelRatio,
            overflowX: document.documentElement.scrollWidth - window.innerWidth,
            lcp: window.__vitals?.lcp ?? 0,
            cls: Math.round((window.__vitals?.cls ?? 0) * 1000) / 1000,
          })),
        );
        const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("canvas").analyze();
        row.axe = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}×${v.nodes.length}`);
        // 不用 fullPage：Android Chrome 的整頁截圖會把 position:fixed 的 Hero 背景每一格都重畫（2026-11-30 實測：首頁變成 10 個 Hero 疊在一起，
        // 不是網站的問題）。改成一個螢幕高度一張、往下捲，最多 8 張
        const slug = p === "/" ? "home" : p.replace(/^\//, "").replace(/[^\w-]+/g, "_");
        const total = await page.evaluate(() => document.documentElement.scrollHeight);
        const shots = [];
        for (let y = 0, i = 1; y < total && i <= 8; y += row.height, i++) {
          await page.evaluate((top) => window.scrollTo(0, top), y);
          await sleep(600);
          const name = `${orientation}-${slug}-${String(i).padStart(2, "0")}.png`;
          await page.screenshot({ path: path.join(out, name), timeout: 60_000 });
          shots.push(name);
        }
        row.shots = shots;
        row.pageHeight = total;
      } catch (e) {
        row.error = String(e.message ?? e).slice(0, 160);
      } finally {
        await page.close().catch(() => {});
      }
      rows.push(row);
      console.log(
        `${orientation.padEnd(9)} ${p.padEnd(36)} ${row.error ? "✗ " + row.error : `${row.width}×${row.height} LCP ${row.lcp}ms CLS ${row.cls} 橫向溢出 ${row.overflowX}px axe ${row.axe.length ? row.axe.join(",") : "OK"}`}`,
      );
    }
  }
} finally {
  await browser?.close().catch(() => {}); // connectOverCDP 的 close 只斷線，不會關平板上的 Chrome
  restore();
}

fs.writeFileSync(path.join(out, "results.json"), JSON.stringify({ base, rows }, null, 2));
console.log(`\n截圖與 results.json：${out}`);
const bad = rows.filter((r) => r.error || r.overflowX > 0 || r.axe?.length);
if (bad.length) {
  console.log(`⚠️ ${bad.length} 項有問題（出錯、橫向溢出、或嚴重的無障礙問題）`);
  process.exitCode = 1;
}
