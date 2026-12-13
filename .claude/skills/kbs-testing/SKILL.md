---
name: kbs-testing
description: kbs0830_web 測試規則：Playwright E2E（gotoReady、port 3100 留給 CI、workers 3、a11y 與全站掃描、現有測試清單）、Vitest 單元測試（Git Bash 報 reading 'config' 要改用 PowerShell）、元件／hook 的 Vitest 瀏覽器模式測試（*.browser.test.tsx）、正式站目錄的 next build 注意事項，以及 test-server.js 的 build／E2E 排隊與加速（--changed、--merge、E2E 很慢、排隊「前面還有 N 個」、build 卡住）。寫或改 e2e/*.spec.ts、src/**/*.test.ts，要跑測試或看 a11y 失敗原因時讀。真手機、桌機真 Chrome、真 iPhone 檢查在 kbs-device-check；實際起 3200 驗證流程見 kbs-test-3200；等待與卡住處理見 kbs-wait-and-recover。
---

# kbs-testing：測試規則

目錄（用 `grep -n "^### " SKILL.md` 找行號，只讀需要的小節）：
1. 下面「E2E 測試（Playwright）」「單元測試（Vitest）」「元件／hook 測試：Vitest 瀏覽器模式」「其他 E2E 守則」
2. `parts/01-queue-speed.md`：正式站目錄 `next build`、本機驗證的專屬 build 與 port、**build／E2E 排隊**（同時幾台的完整規則只在這裡）、`--if-needed`／`--changed`、build 加速實測、全站掃描 quick／full
3. 真機與真瀏覽器檢查（A21s、桌機 Chrome、iPhone、觸控範圍、落地頁效能）→ 技能 `kbs-device-check`（**平板不要動**，2026-12-01 使用者：「平板不要動，測試都用A21S」）

每次要守的規則：
- 每個測試用 `gotoReady(page, path)`，不要直接 `page.goto`；port 3100 留給 CI，手動測試一律 `node scripts/test-server.js start|e2e|stop|list`
- 單元測試在 Git Bash 報 `reading 'config'` 就改用 PowerShell 跑
- build／E2E 排隊中印「前面還有 N 個」是正常的，不要中斷、不要繞過；等待與卡住怎麼處理見 `kbs-wait-and-recover`
實際起 3200～3299 驗證的流程見使用者層技能 `kbs-test-3200`。

### E2E 測試（Playwright）

`e2e/*.spec.ts`，`pnpm test:e2e` 執行（`playwright.config.ts` 會自動起一個 `next dev`
在 port 3100，跑完關掉；本機開發中已經有 dev server 在跑的話會直接重用，不會衝突）。
`workers: 3` 是刻意的：全部測試共用一個 dev server，開 React Compiler 之後 dev 首次編譯變慢，
worker 開到預設的 CPU 核心數會讓計時類測試隨機失敗（production build 平行跑是穩定的）。
**每個測試都用 `e2e/helpers.ts` 的 `gotoReady(page, path)`，不要直接 `page.goto`**：`load` 事件
不代表 React hydration 完成，goto 完馬上按鍵/點擊，事件會比監聽器先到、直接被丟掉（開 trace 時
頁面變慢，就會穩定重現）。`gotoReady` 等的是 `KeyboardShortcuts` 掛好監聽後在 `<html>` 加的
`data-hydrated`。
**本機用 port 3100 跑 `next start` 測 production build 時**，重新 build 之前一定要先把舊的
`next start` 關掉——舊 process 會拿舊 manifest 去讀新的 `.next`，所有 chunk 都 500（跟 2026-07
正式站那次同一個原因），測試結果完全不能看。
⚠️ 關 3100 時**不要**用 `Get-NetTCPConnection -LocalPort 3100 -State Listen`：Windows 會把
`next start` 的 dual-stack socket 回報成 `Closed`，`-State Listen` 什麼都抓不到、等於沒關（2026-11
因此一個舊 server 活了十分鐘，新 build 測起來全 500，還誤以為是重構壞掉）。用
`Get-NetTCPConnection -LocalPort 3100 | Select -Expand OwningProcess -Unique | % { Stop-Process $_ -Force }`，
起完再確認 `OwningProcess` 是自己剛起的那個 PID。另外 CI 的 `e2e.yml` 也在這台桌機用 3100。
**⚠️ Claude 手動測試（`next start` 看畫面、截圖）一律用 3200，3100 留給 CI**：2026-11-09 手動開的 3100 server 沒關，
同時段 push 觸發的 CI E2E 開不起自己的 server，連續失敗、寄了一堆失敗通知給使用者。用完一定要關。
目前測：作品卡片 → 詳細頁換頁（View Transition 後標題可見）、NavBar 捲動變色、NavBar 錨點連結、Email 複製 toast、暗色模式切換＋重新整理
後記住選擇、終端機模式（`` ` `` 呼出、指令輸出、clear/exit）、鍵盤快捷鍵（`?` 提示浮窗、
`1/2/3` 跳轉、isTyping 防呆）、Konami Code 彩蛋、About 分頁（點擊／方向鍵切換、收起來的內容仍在 HTML）、
Hero 名字滑鼠解碼（reduced-motion 時不播）、首頁 WebGPU 版的玩法（`hero-webgpu.spec.ts`，真顯卡，見 Hero 章節）、本名不在畫面上（`privacy.spec.ts`）、分享卡片跟著頁面走＋文章分享圖＋RSS（`share-meta.spec.ts`）、
sitemap 每個網址都 200（`sitemap.spec.ts`）、**無障礙（`a11y.spec.ts`，2026-11-09）**：axe-core 掃 8 頁 × 淺色／深色，
WCAG A／AA 只擋 serious／critical；首頁 About 每個分頁都切過去掃（沒選到的面板是 hidden，axe 看不到）。
⚠️ 第一次跑就抓到全站「灰字 `text-(--muted)` 再疊 `opacity-50/60/70`」對比不足（約 20 處）——**灰字不要再加 opacity**（包括灰字裡面的子元素 `<span className="opacity-60">`，第一輪只搜同一行漏掉了 `/stats` 的百分比，CI 用真實資料才抓到），
要更淡的層次用字級；深色架構圖的線上標籤底色（`mermaid-config.ts` 的 `edgeLabelBackground`）；Hero 副標的 `<p aria-label>`
（`<p>` 不能放 aria-label，改 `sr-only` 文字＋打字動畫 `aria-hidden`）`TerminalMode.tsx` 的輸出區塊有一個
`data-testid="terminal-output"`，純粹是給這批測試定位用的——輸出文字（例如「PINGWEI
LI」）會跟 Hero/About 既有內容撞字，`getByText` 會抓到多個元素，用 testid 才能精準
scope 到終端機自己的輸出。CI 是獨立的 `.github/workflows/e2e.yml`，push 到 main 時跟
`deploy.yml` 平行跑，**不會**擋部署——`deploy.yml` 是已經很小心調過的正式站部署關鍵路徑
（見上方「Action 必須直接執行 node.exe」），E2E 測試本身跑瀏覽器比較慢也比較容易不穩，
故意不掛在同一條 pipeline 上，測試結果純粹是給你看的訊號。`e2e.yml` 自己有一步
`git pull origin main`（跟 `deploy.ps1` 同一招），不依賴 `deploy.yml` 先跑完就先幫忙把
working directory 同步到最新 commit，兩個 workflow 誰先跑都測得到對的版本。

**Playwright 升版要另外裝瀏覽器**（2026-11-29，1.64.1 → 1.65.1 要 Chromium build 1255／159.0）：每一版 Playwright 綁一個 Chromium build，
`e2e.yml` 每次會自己 `node node_modules/playwright/cli.js install chromium`；手動用 `test-server.js e2e` 或架構圖腳本（`render-diagrams.mjs`）
之前，在裝了新版的那份 node_modules 旁邊跑同一個指令（裝到 `%LOCALAPPDATA%\ms-playwright\chromium-<build>`，各版共用）。
要哪個 build 看 `node_modules/.pnpm/playwright-core@<版本>/node_modules/playwright-core/browsers.json`。
新 Chromium 量字寬會差一點：架構圖全部重畫的話，標籤寬度會有零點幾到幾 px 的差別（不影響畫面）。

**Playwright 量不到上一頁快取（bfcache）——不是 headless 的關係，是它預設帶 `--disable-back-forward-cache`**（2026-12-01，新技術第五輪 A1）：
`playwright-core` 的 `chromiumSwitches` 一律加這個旗標（註解說是為了 `page.goBack()` 時主文件請求攔得到），`notRestoredReasons` 會是 `null`、永遠 `persisted=false`。
要量就 `launch({ ignoreDefaultArgs: ["--disable-back-forward-cache"] })`。還原時不會觸發 `load`：`page.goBack({ waitUntil: "commit" })`，再等 `pageshow`。
要讓頁面變 hidden（觸發 web-vitals 在 visibilitychange 才送的 CLS／INP）在有畫面的 Playwright 裡試過 `bringToFront` 另一個分頁、CDP `Browser.setWindowBounds` 最小化，`visibilityState` 都還是 visible（沒找到方法 (?)）；
站內換頁的話不用 hidden：下一次換頁時上一頁的 LCP／CLS／INP 就會送出。
腳本在 2026-12-01 那個 session 的 scratchpad `softnav/measure.mjs`

**短動畫、每幀才更新的東西，不要「做完動作再檢查」**（2026-12-01，全套 E2E 兩支 Hero 測試失敗、單獨跑時好時壞）：
- `hover()`／`click()` 回來之前要等元素停下（`enter-up` 進場動畫）、trace（`retain-on-failure` 一直在錄）還要拍 DOM 快照，
  首頁上量到 pointerover 之後 0.2～1 秒才回來。Hero 名字亂碼只播約 0.4 秒，回來再 `expect(...).not.toHaveText` 已經解回去了。
  做法：動作**之前**先掛 `MutationObserver`，看到變化就在元素上設 `data-*`，之後 `toHaveAttribute` 檢查（`about-tabs.spec.ts`）
- canvas／WebGPU 這種每幀照游標位置算的：全套並行時 CPU 很忙、一幀要很久，連續 `mouse.move` 可能一兩幀就跑完。
  每移一段就 `await page.evaluate(() => new Promise(requestAnimationFrame))` 等一幀（`hero-webgpu.spec.ts` 拖曳畫星點）
- 驗證這類修正：把會互相搶資源的幾支一起跑、連跑幾次（例：`about-tabs`＋`hero-webgpu` 並行 3 次都過），單獨跑一次過不算數

**測試站預設沒有雷達資料，正式站一直有**（2026-12-08，首頁改版第二輪）：`RadarBadge`（首頁自介的「自家雷達」小卡）只在 `/api/radar` 有資料時才畫，
CI 跟一般 `test-server.js start` 都是空的 data，所以小卡從沒進過 E2E——圓點沒置中（`alignment` 的 icons 檢查掃**整頁**，不只 scope）、
/about 兩個 /radar 連結（`about-tabs`）一直沒抓到，origin/main 放了雷達資料一跑就 13 個失敗。改到首頁自介、雷達小卡、/about 時要用有雷達資料的狀態再跑一次：
- 開站時帶 `--real-data`（複製正式站 `data/*.json`，含 `radar.json`），或開好之後只複製一個檔：
  `cp "$HOME/Desktop/kbs0830_web-master/data/radar.json" "$TEMP/kbs0830-test/<port>/data/"`（部署時間也要的話再複製 `logs/deploy.log` 到 `.../<port>/logs/`）
- 確認有吃到：`curl -s localhost:<port>/api/radar` 開頭是 `{"configured":true`。測試站的 `RADAR_HOST` 是空的，不會去讀真的雷達、也不會覆寫這份檔
- 每次 `start` 都會清空那台的 data／logs，重開後要再複製

### 單元測試（Vitest）

> **文章 MDX 編譯檢查**（2026-11-30）：`src/features/blog/lib/mdx-compile.test.ts` 用文章頁同一份設定（`features/blog/lib/mdx-options.ts`）把 `content/blog/*.mdx`、`content/drafts/*.mdx`（有才掃，worktree 會看正式站那份）各編譯＋render 一次，解析失敗、`{…}`／行首 import 會被 next-mdx-remote 默默拿掉的，都報「檔名:行:欄」。發布文章跑的 `vitest lib/content` 就會跑到。起因：1cb72e4 單反引號包反引號，部署 build 才失敗。next-mdx-remote 的錯誤沒有行號（讀 `error.position`，vfile-message 4 只有 `place`／`line`），失敗時改從它底下的 `@mdx-js/mdx` 再編一次拿行號。文章（草稿）：`mdx-compile-check-before-deploy`

`src/**/*.test.ts`，`pnpm test:unit` 執行（`vitest.config.mts`，node 環境、`@/*` alias
跟 `tsconfig.json` 對齊）。⚠️ Claude 的 Git Bash 有時會讓**所有**測試檔都報
`Cannot read properties of undefined (reading 'config')`（0 tests）——環境問題不是程式壞掉，改用 PowerShell 跑就正常（2026-11-12）。跟 Playwright 分開維護：Vitest 測純函式跟 API route 的邏輯
分支，不需要真的開瀏覽器。目前測：
- `src/features/blog/lib/blog.ts` 的 `getAllPosts()`／`getPostBySlug()`——直接讀 `content/blog/*.mdx`
  真實文章，不 mock fs（三篇文章目前 date 剛好都相同，正好覆蓋排序 comparator 對
  「相同日期」的處理）
- `src/features/travel/lib/aircraft.ts` 的 `formatFlightCode()`——原本這段「代碼 → 代碼(機型)」的格式化
  邏輯是寫死在 `AboutSection.tsx` 裡的一行 inline expression，沒東西可以獨立測，抽成
  export function 之後才有辦法補單元測試，行為完全沒變
- `src/app/api/visitor-stats/route.ts`——用 `VISITOR_STATS_FILE` 環境變數指到暫存檔
  + `vi.resetModules()` 隔離每個測試，蓋掉 bot UA 過濾、read-modify-write 累加、
  XX（無法辨識國家）不計入 summarize 這些分支，不會動到正式的 `data/visitor-stats.json`
- `src/app/api/spotify/now-playing/route.ts`——`vi.stubGlobal("fetch", ...)` mock 掉
  對 Spotify API 的呼叫，蓋掉環境變數缺漏／token 失效／換 token 時連不上（2026-12-01）／正在播放／fallback 到最近播放／
  網路錯誤這幾個分支；route 開頭有 `await connection()`，所以也 `vi.mock("next/server")`。快取／限流的測試用
  `vi.useFakeTimers({ toFake: ["Date"] })`＋`vi.setSystemTime` 推時間（只假 Date，`AbortSignal.timeout` 照常），每個測試 `vi.resetModules()` 清掉 module 層的快取；
  共用的 token 快取、429 暫停在 `src/features/now/lib/spotify.test.ts`

### 元件／hook 測試：Vitest 瀏覽器模式（2026-11-30，新技術第三輪 C1）

一般單元測試是 node 環境、沒有 DOM；**要 render、點、看焦點、用 `classList`／`parentElement` 的，寫成 `src/**/*.browser.test.tsx`**，
在真的 Chromium 裡跑（`vitest.browser.config.mts`：`@vitest/browser-playwright`、headless、用 E2E 同一份 Playwright 瀏覽器，不用起網站）。
- 跑：`node node_modules/vitest/vitest.mjs run --config vitest.browser.config.mts`（`pnpm test:browser`；worktree 用 `..\..\..\node_modules\vitest\vitest.mjs`，一樣要從 PowerShell 跑）。
  兩個檔案、13 個測試約 2 秒。**不在 pre-commit、也不在 `test:unit` 裡**，改到有瀏覽器測試的檔案時自己跑
- 寫法：`import { render } from "vitest-browser-react"`（`await render(<X />)`、`await screen.rerender(...)`、`screen.getByText`）、
  `import { userEvent } from "vitest/browser"`（`click`、`keyboard("{Escape}")`）；非同步的狀態用 `vi.waitFor`。
  `tsconfig` 的 `jsx: preserve` 是給 Next 的，設定檔裡 `oxc.jsx.runtime: "automatic"` 讓 Vite 自己轉
- 失敗時截圖寫在 `.vitest/attachments/`（gitignore）
- 目前測：`shared/client/menu-dismiss`（焦點、Esc、點外面、捲動；**onClose 換成新函式不會把焦點拉回第一個連結**——故意改回「onClose 放進 effect 依賴」的舊寫法，這條實測會失敗；2026-12-01 加 CloseWatcher 三條：測試按不到 Android 返回鍵，就換掉 `globalThis.CloseWatcher` 抓到選單建立的那個、呼叫 `requestClose()`（跟返回鍵同一條路），要測不支援的瀏覽器就 `delete globalThis.CloseWatcher`、`afterEach` 放回去。真的返回鍵用 A21s：`adb shell input keyevent KEYCODE_BACK`）、
  `features/stats/lib/vitals-target`（Web Vitals 元素選擇器：Tailwind 的 `sm:`、`w-1/2`、`mt-0.5` 跳過、5 層、SVG、**前端組出來的一定過得了 API 的檢查**）
- 套件是使用者在 worktree 跑 `pnpm install --lockfile-only` 產生 lockfile、push 後 deploy.ps1 裝的（`block-package-install` 擋 Claude 自己裝）；
  部署那次停站約 37 秒（22:38:20 → 22:38:57）


**其他 E2E 守則（2026-11-27）**：
- `e2e/visual-guard.spec.ts`：樣式防呆（CSS 裸 `--變數`、方括號變數 class、強調色底透明、內文對比）；不做像素截圖比對（首頁有即時內容，桌機跟 A14 渲染不同）
- `e2e/perf-budget.spec.ts`：效能預算（傳輸量 KB、請求數、LCP），**只在正式 build 有意義**，預設跳過；驗證時 `PERF_BUDGET=1 node node_modules/@playwright/test/cli.js test -c <本機 config> perf-budget`。預算＝正式 build 量到的數字放寬約 30%，要調大請寫理由。CI 的 E2E 跑 `next dev`（沒壓縮、沒 minify），不能跑這支
- `e2e/overflow-320.spec.ts`（2026-11-30）：sitemap 每一頁在 **320px** 寬不能橫向溢出（`<html>` scrollWidth > clientWidth），拆 3 份平行跑。失敗訊息會列出「沒被祖先 overflow 裁掉、右緣超出視窗」的元素，照著找就好；常見修法：flex／grid 子項 `min-w-0`、grid 用 `minmax(0, 1fr)`、長網址 `wrap-anywhere`＋`<wbr>`、不換行的列加 `flex-wrap`。新增頁面（尤其有橫向捲動的篩選列、長選項的 select）先在 320px 看一次。加進去當天就抓到剛上線的 `/tools/kaohsiung-accidents`（+26px，原因是「嚴重度」兩顆按鈕不換行）。⚠️ **失敗訊息列的是「被撐寬的元素」，不一定是兇手**：同一個 grid 欄裡的列會一起被撐寬、右緣都一樣，排第一的那時是年份列，結果在它加的 `min-w-0` 是多餘的（`overflow-x-auto` 的捲動容器，flex 自動最小寬度本來就是 0）。要確定原因就在頁面上把修法一個一個拿掉量 scrollWidth。文章 `overflow-320-every-page`（草稿，2026-11-30）。**每次部署後自動跑**（2026-11-30，`scripts/overflow-check.ps1`，部署成功後背景對正式站 3000 跑、有溢出寄信，細節在 kbs-ops `parts/03.md`）——但那是上線之後才抓到，**新增或改版面的 session 上線前還是自己跑** `node scripts/test-server.js e2e e2e/overflow-320.spec.ts`。`e2e.yml` 仍是手動觸發（使用者 11/29：「不要跑 E2E 直接部署」）
- **掃整份 sitemap 的測試不要用 `gotoReady`**：它等的 `data-hydrated` 是首頁的 `KeyboardShortcuts` 設的，其他頁永遠等不到；用 `page.goto`＋`networkidle`（最多 15 秒）
- `e2e/csp.spec.ts` 會逐頁開 sitemap 全部頁面，頁數增加時時間上限要跟著放寬（11/27 CI 因頁數增加在 240 秒逾時，已改 600 秒）
- 新增文章加進既有系列時，`src/features/blog/lib/blog.test.ts` 裡寫死的系列篇數要跟著改

