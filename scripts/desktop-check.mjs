// 桌機實機檢查（2026-12-01，使用者：「手機都可以跑測試了，電腦是不是也可以跑同一套東西？就跟手機一樣跑本地端測試！」）。
// 跟 phone-check.mjs 跑的是同一套（scripts/lib/page-check.mjs），只是裝置換成這台桌機：系統裝的 Chrome＋真的顯卡（RTX 3070）、桌機寬度、滾輪捲動。
// 補的是 E2E 沒在量的：每一頁的 LCP／CLS／捲動順不順／錯誤／截圖，全站淺色、深色各掃一次；E2E 用的是 Playwright 內建的 Chromium，測的是功能。
//
// 每頁量什麼見 lib/page-check.mjs 開頭；裝置那一層（怎麼開 Chrome、螢幕影格怎麼量）見 lib/desktop.mjs。
//
// 用法：node scripts/desktop-check.mjs [--base https://kbs0830.com] [--paths /,/blog] [--size 1366x768] [--cpu 4] [--dark] [--axe] [--cold] [--quick] [--sitemap] [--shots 3] [--headed] [--out <資料夾>]
//   --size：視窗裡網頁的大小，預設 1366x768（筆電；Tailwind 的 xl 版面）。1920x1080 是 2xl 版面，兩種版面不同，改版面兩個都跑
//   --cpu N：主執行緒放慢 N 倍（CDP）。這台是 i7-12700，不放慢的數字比一般訪客好看太多：4 大約是便宜筆電。
//            水合晚到造成的版面位移（CLS）要放慢才看得到——2026-12-01 工具頁的 CLS 就是 A21s 先抓到、桌機 6 倍降速才重現
//   --headed：開看得到的視窗（照螢幕真的更新率跑）。預設 headless：沒有視窗、不會搶滑鼠，vsync 是模擬的（這台量到約 105～120Hz）
//   --sitemap --quick --axe --shots 4：全站巡一次（不量待機／捲動，只量載入、錯誤、溢出、截圖、UX、axe），一頁約 5 秒
//   --cold、--dark、--axe、--css、--reduced-motion、--as-visitor、--shots、--out：跟 phone-check.mjs 一樣
//   --base http://localhost:<port>：測還沒部署的版本，先 `node scripts/test-server.js start`（不要用 3100，那是 CI 的）
//   --paths：逗號分隔（Git Bash 會把開頭是 / 的參數改成 C:/Program Files/Git/…，用 PowerShell 跑或加 MSYS_NO_PATHCONV=1）
//   --profile <資料夾>、--channel msedge、--priority normal：見 lib/desktop.mjs
// 桌機才有的：Hero 是 three.js 的 WebGL 版（待機每秒畫幾次會列出來）；預設多量一頁 /?hero=webgpu（WebGPU 版，平常不自動啟用）。
// 小字的門檻是 10px（手機 11px）：桌機的小標設計上就是 10px。
// 這台同時是正式站：預設低優先順序、打正式站時遇到部署會等。輸出：--out（預設 <暫存資料夾>/kbs0830-desktop/<時間>）裡的截圖、results.json、summary.md。

import fs from "node:fs";
import path from "node:path";
import { openDesktop, readDesktopOptions } from "./lib/desktop.mjs";
import { DEFAULT_PATHS, badRows, chromeGpu, localBaseOk, readPageOptions, runPages, summaryTable } from "./lib/page-check.mjs";

const o = await readPageOptions({ outRoot: "kbs0830-desktop", defaultPaths: DEFAULT_PATHS.replace(/^\/,/, "/,/?hero=webgpu,") });
let d;
try {
  d = readDesktopOptions();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
if (!(await localBaseOk(o))) {
  console.error(`桌機的 ${o.base} 沒有回應：先 \`node scripts/test-server.js start\`，用它印出來的 port。`);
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
console.log(`裝置：${info.model}（${info.cores} 執行緒、RAM ${info.ramGB} GB、${info.os}），${info.channel} ${info.chrome}${info.headless ? "（headless）" : ""}，${info.viewport}${d.cpu > 1 ? `，CPU 放慢 ${d.cpu} 倍` : ""}`);

let rows = [];
let caps = null;
try {
  caps = { gpuPage: o.quick ? null : await chromeGpu(desk.context, desk.target) };
  const r = await runPages(desk.context, o, desk.target);
  rows = r.rows;
  caps.page = r.pageCaps;
} finally {
  await desk.close();
}

const c = caps?.page ?? {};
const g = caps?.gpuPage?.status ?? {};
fs.writeFileSync(path.join(o.out, "results.json"), JSON.stringify({ base: o.base, device: info, caps, rows }, null, 2));
fs.writeFileSync(
  path.join(o.out, "summary.md"),
  `# 桌機實機檢查 ${o.stamp}

- 網站：${o.base}（${o.cold ? "第一次造訪：不用快取、不經過 service worker" : "回訪：用測試設定檔現有的快取"}${o.dark ? "；深色模式" : ""}）
- 裝置：${info.model}（${info.cores} 執行緒、RAM ${info.ramGB} GB），${info.os}，${info.channel} ${info.chrome}${info.headless ? "（headless）" : "（有視窗）"}，網頁大小 ${rows[0]?.width ?? "?"}×${rows[0]?.height ?? "?"}（DPR ${rows[0]?.dpr ?? "?"}）
- CPU：${d.cpu > 1 ? `主執行緒放慢 ${d.cpu} 倍（模擬比較慢的電腦）` : "沒有放慢（這台比一般訪客的電腦快很多，數字偏好看）"}；優先順序 ${info.priority}
- 顯示卡：${c.glRenderer ?? "?"}；WebGPU：navigator.gpu ${c.webgpuApi ? "有" : "沒有"}、adapter ${c.webgpuAdapter ? "拿得到" : "拿不到"}${c.webgpuInfo?.fallback ? "（軟體模擬）" : ""}；chrome://gpu：WebGPU「${g.WebGPU ?? "?"}」、WebGL2「${g.WebGL2 ?? "?"}」
- 螢幕影格：Chrome 合成器每一格的結算（trace 的 PipelineReporter），掉格＝Chrome 判定會影響順暢度的格數；更新率約 ${rows.find((r) => r.scroll?.screen)?.scroll.screen.refreshHz ?? "?"}Hz

${summaryTable(rows, { minFontPx: desk.target.minFontPx })}`,
);
if (!o.quick) console.log(`\n顯示卡：${c.glRenderer ?? "?"}；WebGPU adapter ${c.webgpuAdapter ? "拿得到" : "拿不到"}；chrome://gpu：WebGPU「${g.WebGPU ?? "?"}」`);
console.log(`截圖、results.json、summary.md：${o.out}`);
const bad = badRows(rows);
if (bad.length) {
  console.log(`⚠️ ${bad.length} 頁有問題（出錯、橫向溢出、console 錯誤或頁面例外）`);
  process.exitCode = 1;
}
