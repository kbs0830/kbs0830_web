// 桌機實機的按鈕／動畫檢查（2026-12-01，使用者：「手機都可以跑測試了，電腦是不是也可以跑同一套東西？」）。
// 跟 phone-interact.mjs 跑的是同一份步驟（scripts/lib/interact.mjs），裝置換成這台桌機的 Chrome：用真的滑鼠、鍵盤事件一顆一顆按。
// 手機那 23 步裡桌機版面有的都照做（選單、快速跳轉、主題切換、About 分頁、作品篩選、返回頂端、作品卡、記事、文章、選舉地圖），
// 另外加桌機才有的：
//   - Hero 名字滑鼠移上去解碼、Hero 背景跟著滑鼠（這段時間 Hero 有沒有一直在畫）
//   - 鍵盤：? 快捷鍵提示、Ctrl+K 快速跳轉＋打字搜尋＋Esc、1／3 跳到區塊、導覽列連結
//   - 滑鼠移上去有沒有回饋（hover 前後整個元素的樣式有沒有變）：導覽列、按鈕、分頁、篩選標籤、作品卡、連結…
//   - Tab 鍵走 15 個元素：每一個都看得到對焦框、沒有跑到畫面外
// 每一步記什麼見 lib/interact.mjs 開頭；怎麼開 Chrome、螢幕影格怎麼量見 lib/desktop.mjs。
//
// 用法：node scripts/desktop-interact.mjs [--base https://kbs0830.com] [--size 1366x768] [--cpu 4] [--dark] [--only 選單,hover] [--headed] [--out <資料夾>]
//   --cpu N：主執行緒放慢 N 倍——這台太快，不放慢的回應時間幾乎都 <16ms；4 大約是便宜筆電，按下去的回應（INP）要看這個
//   --only：只跑名稱含這些字的步驟（逗號分隔）；--dark：整輪用深色模式（只在腳本的分頁裡生效）
//   --base http://localhost:<port>：測還沒部署的版本，先 `node scripts/test-server.js start`
//   --size、--headed、--profile、--channel、--priority：同 desktop-check.mjs
// 輸出：--out（預設 <暫存>/kbs0830-desktop/interact-<時間>）裡的截圖、results.json、summary.md。

import fs from "node:fs";
import path from "node:path";
import { openDesktop, readDesktopOptions } from "./lib/desktop.mjs";
import { readInteractOptions, runInteract, summary } from "./lib/interact.mjs";
import { localBaseOk } from "./lib/page-check.mjs";

const o = readInteractOptions({ outRoot: "kbs0830-desktop" });
let d;
try {
  d = readDesktopOptions();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
if (!(await localBaseOk(o))) {
  console.error(`桌機的 ${o.base} 沒有回應：先 \`node scripts/test-server.js start\`。`);
  process.exit(1);
}

let desk;
try {
  desk = await openDesktop(d);
} catch (e) {
  console.error(e.message);
  process.exit(3);
}
const { info } = desk;
console.log(`裝置：${info.model}，${info.channel} ${info.chrome}${info.headless ? "（headless）" : ""}，${info.viewport}${d.cpu > 1 ? `，CPU 放慢 ${d.cpu} 倍` : ""}${o.dark ? "，深色" : ""}`);

let results = [];
try {
  results = await runInteract(desk.context, o, desk.target);
} finally {
  await desk.close();
}

fs.writeFileSync(path.join(o.out, "results.json"), JSON.stringify({ base: o.base, dark: o.dark, device: info, results }, null, 2));
fs.writeFileSync(
  path.join(o.out, "summary.md"),
  summary(results, {
    title: "桌機按鈕／動畫檢查",
    stamp: o.stamp,
    base: o.base,
    dark: o.dark,
    kind: "desktop",
    notes: [`裝置：${info.model}，${info.channel} ${info.chrome}${info.headless ? "（headless）" : "（有視窗）"}，網頁大小 ${info.viewport}；${d.cpu > 1 ? `主執行緒放慢 ${d.cpu} 倍` : "CPU 沒有放慢（回應時間偏好看）"}`],
  }),
);
const bad = results.filter((r) => !r.ok || r.errors?.length);
console.log(`\n${results.length} 步，${bad.length ? `⚠️ ${bad.length} 步有問題` : "全部正常"}。截圖、results.json、summary.md：${o.out}`);
if (bad.length) process.exitCode = 1;
