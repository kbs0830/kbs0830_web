// 手機實機的按鈕／動畫檢查（2026-11-30，使用者：「連黑暗模式跟各個按鈕動畫都要測試」）。
// phone-check.mjs 量的是「載入＋捲動」；這支在 Galaxy A21s 的真 Chrome 上，用真的觸控（CDP Input.dispatchTouchEvent）一顆一顆按：
// 選單、Ctrl+K 快速跳轉、主題切換（整頁 View Transition 圓形擴散）、About 技能展開、作品篩選、返回頂端、作品卡進詳細頁、
// 記事的主題／系列展開、搜尋、子頁選單、文章目錄、下一篇（方向動畫）、選舉地圖切資料集與底部抽屜。
// 步驟清單跟「怎麼跑、每一步記什麼」在 scripts/lib/interact.mjs（2026-12-01 搬出去，桌機版 desktop-interact.mjs 跑同一份）；這支只剩手機這一層：adb、SurfaceFlinger、觸控。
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
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { pickDevice, unstickEmptyTabs } from "./lib/android.mjs";
import { arg, flag } from "./lib/cli.mjs";
import { readInteractOptions, runInteract, summary } from "./lib/interact.mjs";
import { localBaseOk, openTab } from "./lib/page-check.mjs";

const o = readInteractOptions({ outRoot: "kbs0830-phone" });

let dev;
try {
  dev = pickDevice({ serial: arg("serial"), model: arg("model", flag("serial") ? undefined : "SM-A217F") });
} catch (e) {
  console.error(e.message);
  process.exit(2);
}
const busy = dev.busy();
if (busy.length) {
  console.error(`別的程式正連著這支手機的 Chrome DevTools（${busy.map((b) => `tcp:${b.port} ← PID ${b.pids.join("/")}`).join("、")}），等它跑完再來。`);
  process.exit(3);
}
dev.keepAwake(); // 測試期間不休眠；預設結束不關螢幕（全部量完那一支加 --screen-off，或跑 phone-done.mjs；A21s 有密碼，關了就要人解鎖）
const awake = dev.awake();
if (!awake.ok) {
  console.error(`手機${awake.why}：先解鎖、保持亮著，再跑一次。`);
  process.exit(2);
}
if (!dev.chromeFocused()) {
  dev.shell("am start -n com.android.chrome/com.google.android.apps.chrome.Main");
  await sleep(2500);
}

let reverse;
if (o.local) {
  if (!(await localBaseOk(o))) {
    console.error(`桌機的 ${o.base} 沒有回應：先 \`node scripts/test-server.js start\`。`);
    process.exit(1);
  }
  reverse = dev.reverse(o.local);
}

// 手機這一層（lib/interact.mjs 的 InteractTarget）：真的觸控事件、螢幕影格讀 SurfaceFlinger
/** @type {import("./lib/interact.mjs").InteractTarget} */
const target = {
  kind: "phone",
  newTab: (context) => openTab(context, { settleMs: 800 }),
  frames: () => dev.frames(),
  // connectOverCDP 的預設 context 沒有 hasTouch，locator.tap() 會丟錯 → 自己送 touchStart／touchEnd
  input(page, cdp) {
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
    return h;
  },
};

const fwd = dev.forwardDevtools();
let results = [];
let browser;
try {
  await unstickEmptyTabs(fwd.port);
  browser = await chromium.connectOverCDP(`http://localhost:${fwd.port}`, { timeout: 60_000 });
  results = await runInteract(browser.contexts()[0], o, target);
} finally {
  await browser?.close().catch(() => {});
  fwd.remove();
  reverse?.remove();
}

fs.writeFileSync(path.join(o.out, "results.json"), JSON.stringify({ base: o.base, dark: o.dark, results }, null, 2));
fs.writeFileSync(path.join(o.out, "summary.md"), summary(results, { title: "手機按鈕／動畫檢查", stamp: o.stamp, base: o.base, dark: o.dark, kind: "phone" }));
const bad = results.filter((r) => !r.ok || r.errors?.length);
console.log(`\n${results.length} 步，${bad.length ? `⚠️ ${bad.length} 步有問題` : "全部正常"}。截圖、results.json、summary.md：${o.out}`);
if (bad.length) process.exitCode = 1;
