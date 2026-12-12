---
name: kbs-testing
description: kbs0830_web 測試規則全文：Playwright E2E（gotoReady、port 3100 留給 CI、workers 3、a11y 掃描、現有測試清單）、Vitest 單元測試（Git Bash 報 reading 'config' 要改用 PowerShell 跑）、元件／hook 的瀏覽器模式測試（*.browser.test.tsx、vitest-browser-react）、正式站目錄裡 next build 的注意事項、Android 實機測試（**只用 Galaxy A21s**，2026-12-01 起平板 Tab S9+ 不要動；A21s 低階手機 phone-check.mjs：adb 無線偵錯＋CDP，量真機 LCP／捲動 fps／WebGPU／深色模式 axe；phone-interact.mjs：真觸控按每顆按鈕、量動畫與回應時間）。iPhone 實機檢查（2026-12-08，iphone-check.mjs：BrowserStack 真 iPhone Safari，Playwright webkit.connect，沒有 CDP／addInitScript／emulateMedia 的限制與繞法、Temporal 等功能偵測）、桌機實機檢查（2026-12-01，desktop-check.mjs／desktop-interact.mjs：系統 Chrome＋真顯卡跑同一套，--cpu 降速、hover／鍵盤／Tab 對焦框；檢查內容在 scripts/lib/page-check.mjs、interact.mjs，手機桌機共用）、襯線後備字型校準（serif-fallback-check.mjs）。寫或改 e2e/*.spec.ts、src/**/*.test.ts，要跑測試、看 a11y 失敗原因，或要在真手機（只用 A21s，平板不要動）／桌機真 Chrome 上看畫面、量效能時先讀。實際起 3200 驗證流程見 kbs-test-3200。
---


# kbs-testing：測試規則

目錄（用 `grep -n "^### " SKILL.md` 找行號，只讀需要的小節）：
1. E2E 測試（Playwright）：gotoReady、port 3100 留給 CI、workers 3、a11y、本機驗證的專屬 build 與 port、**build／E2E 排隊**（預設各 1 台）、`--if-needed`／`--changed`
2. 單元測試（Vitest）：Git Bash 報 `reading 'config'` 要改用 PowerShell
3. 元件／hook 測試：Vitest 瀏覽器模式（`*.browser.test.tsx`）
4. 平板實機檢查（**2026-12-01 起不要用**，只留歷史紀錄）
5. 手機實機檢查（Galaxy A21s：`phone-check.mjs`、`phone-interact.mjs`；測試中不關螢幕、量完才關）
6. 桌機實機檢查（`desktop-check.mjs`、`desktop-interact.mjs`）
7. iPhone 實機檢查（`iphone-check.mjs`，BrowserStack 真 iPhone Safari：連線寫法、限制、額度）
8. 手機落地頁效能量測（`perf-landing.mjs`）
實際起 3200～3299 驗證的流程見使用者層技能 `kbs-test-3200`。使用者偏好的原話在記憶 `feedback-device-testing-a21s`。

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

**正式站目錄裡跑 `next build`（2026-11 起）**：正式站跑的是 `.next-a`／`.next-b`（見「CI/CD」雙槽部署），
手動 `next build` 只會寫 `.next`，**不再影響線上**，可以在這裡 build + `next start -p 3100` 測。
（2026-07 正式站還直接用 `.next` 時，在這裡連續 build 曾讓線上 process 的 build 對不上、chunk 500。）
例外：`pnpm install` 還是會動到線上在用的 `node_modules`，不要在這裡手動跑，交給 deploy.ps1。

**本機驗證要用自己專屬的 build 資料夾＋port（2026-11-27）**：多個 Claude session 同時在這個 repo 工作時，大家都 build 到 `.next-test`、都開 3200，會互相蓋掉 chunk
（我的 E2E 因此一次 22 項假失敗：頁面沒樣式、chunk 500）。**2026-11-29 起一律用 `node scripts/test-server.js start|e2e|stop`**：
自動挑空 port、build 到 `.next-test-<port>`、暫存的 data／logs、低 CPU 優先順序、正在部署就先等、2 小時自己關，`stop` 會刪 build 資料夾（細節見 `kbs-test-3200`）。

**build／E2E 排隊（2026-12-02，`scripts/lib/build-queue.js`）**：總機同時派十個工人，12/02 凌晨 7 台 test-server 一起 build＋E2E，CPU 連續 100%、RAM 85%、138 個 node 行程，
同一段時間正式站部署的「產生靜態頁」從 7.6 秒變成 111 秒（`next build` 一台就開 19 個 worker 吃滿 i7-12700）。使用者：「讓他們 10 個人跑程式，編譯少一點人排隊不錯！」所以：
- `start` 的 build、`e2e` 各自排隊：同時最多 **build 2 台**（12/02 曾從 2 收到 1：使用者說電腦很卡，CPU 90%、部署從 66 秒拖到 206 秒；**12/08 使用者：「Build跟e2e下限兩台，避免一台卡住整個進度」改回 2、下限 2**，第二台開始前看可用記憶體 ≥ `TEST_BUILD_MEM_MIN_GB`（預設 6 GB）；`TEST_BUILD_SLOTS` 只能調高），**E2E 依 CPU**（見下一條）。E2E 的 Playwright 跟它開的 Chrome 一樣壓成 BelowNormal（spawn 後明確 `os.setPriority`，不只靠繼承），拿到名額後量 3 秒 CPU：>70% worker 降成 2、>85% 降成 1（`TEST_E2E_WORKERS` 強制指定；`scripts/lib/cpu-load.js`）。**但不被暫時尖峰拖低（`settleWorkers`，12/08）**：偏忙時先看是誰（queue 裡在跑的 build／其他 E2E 的 port）——其他 E2E 在跑 ≥2 台＝真的忙，立刻降；否則每 3 秒重量、最多等 60 秒（`TEST_CPU_SETTLE_MS` 調，0＝不等），掉下來就用滿 base；等完還忙，若旁邊有 build（BelowNormal）＝CPU 是 build 造成的，門檻放寬成 >85% 降 2、>95% 降 1；沒有 build 也沒有其他 E2E＝test-server 以外的東西在吃，照原門檻降。降或不降 log 都寫原因。實例：12/08 16:20 總機合併 E2E 開跑瞬間旁邊 build 在跑 CPU 73% → 8 降成 2，之後 CPU 掉到 5% 也維持 2，708 項跑 40 分鐘以上（10 worker 時 10.8 分）；改後同情境等一輪就維持 8；已經開著讓人看的 server、`start --no-build` 不佔名額
- **E2E 名額依 CPU（2026-12-07，使用者：「一次只能跑一台 E2E改成照CPU性能」；`cpu-load.js` 的 `e2eSlotsFor`／`createLoadGate`、`build-queue.js` 的 `decide`）**：
  - 上限 `clamp(floor(os.availableParallelism()/6), 1, 4)`：桌機 20 執行緒＝**3 台**、A14 若 12 執行緒＝2 台。`TEST_E2E_SLOTS` 有設＝硬上限（直接用它）
  - 排在名額內、**而且已經有別台 E2E 在跑**時，開始前量 3 秒 CPU（`os.cpus()` 差值）＜`TEST_E2E_CPU_MAX`（預設 70%）、`os.freemem()`＞`TEST_E2E_MEM_MIN_GB`（預設 4）兩個都過才開始，沒過就下一輪（2 秒後）再量；**沒有任何 E2E 在跑時一律放行、根本不量**（不會因為 build 吃滿 CPU 就永遠等）。部署優先照舊
  - 等的原因寫進號碼牌（`wait`）：終端、`list`、看板都看得到「CPU 82%，等降到 70% 以下」「可用記憶體 3.2 GB，等到 4 GB 以上」
  - **總機模式（`--merge`／`dispatch-merge`）優先＋下限兩台（12/08 從「獨佔」改）**：在跑的剩 ≤1 台就開始（不用等全部跑完）；它在跑時旁邊最多再開 1 台工人的；它在排時排在後面的工人先不開始。E2E 名額 floor(執行緒/6) 夾在 **2～4**（下限 1→2）。以前完全獨佔，一台卡住全部卡住
  - 單元測試 `scripts/lib/e2e-slots.test.ts`（CPU／記憶體量法都用注入的假函式）
  - **實測（2026-12-07 07:17，BIOS PL1 125W、排程原則「所有處理器」之後；工人模式 `e2e --changed`，11 支 spec／192 項，兩個測試站各跑一台）**：
    單跑 29.6 秒（Playwright 25.6 秒），整機 CPU 平均 42%、尖峰 82%；**兩台並跑 38.1／43.3 秒**（Playwright 33.9／35.8 秒），整機平均 68%、尖峰 99%。
    兩台排隊依序跑要 59 秒，並跑 43 秒做完（省 27%），單台看慢 1.3～1.5 倍；兩台都 188 過、4 跳過，沒有 flaky。每核：P 核平均 69%、E 核 68%（P 4.42 GHz、E 3.40 GHz），沒有被塞到 E 核
  - 假 E2E 實測（`TEST_QUEUE_DIR=<暫存> TEST_SERVER_FAKE_E2E=25`，同時開 4 台）：3 台一起跑、第 4 台排 27 秒；`--merge` 那台等第 1 台跑完才單獨跑，後面兩台等它跑完才一起開始；`TEST_E2E_CPU_MAX=1` 時第 2 台印「CPU 48%，等降到 1% 以下」，第 1 台跑完（沒人在跑）就放行
- 排隊中每 30 秒印一次「排隊等 E2E（同時最多 3 台（依 CPU：20 執行緒），現在 CPU 82%、可用記憶體 12.3 GB，已等 2 分鐘）：CPU 82%，等降到 70% 以下；前面還有 0 個…」；build 是「排隊等 build（同時 1 台，已等 3 分鐘）：前面還有 2 個，在跑的 :3203、:3205，大約再等 6 分鐘」——**是在排隊不是卡住**，不要 Ctrl+C 重來（重來會排到最後）
- 估計時間＝最近 10 次實際 build／E2E 時間的中位數（`%TEMP%\kbs0830-test\queue\history.json`；沒紀錄時 build 3 分、E2E 5 分）
- 部署優先：`data/deploying.lock` 在的時候還沒開始的一律等（已經在跑的不打斷）
- **stop 跟 start 搶同一個 port（2026-12-07，`scripts/lib/test-registry.js`）**：A `stop` 3200（殺 server → port 空出來 → 刪 `%TEMP%\kbs0830-test\3200`），B 同時 `start` 挑到 3200、清掉重建資料夾開始 build，A 收尾時把 B 的 data／logs／build.log 一起刪了（B 的 tsc.log ENOENT）。兩道防線：
  1. stop 殺 server **之前**在資料夾放 `stopping.json`；start 自動挑 port 時跳過「有人正在停」的（放標記的行程活著、不到 2 分鐘，停的人被硬砍也不會永遠佔著），印「跳過正在關的 port：:3200」；`--port 3200` 指定時直接報錯請你等幾秒
  2. start 一建好資料夾就寫 `reserve.json`（start 行程 pid），server 開好寫 `state.json` 後拿掉；stop 刪資料夾前再讀一次，pid 不是要停的那一台、或讀不到就**不刪**（build 資料夾也不刪：接手的可能是同一個 worktree），印「3200 已被新的測試站接手，不刪它的資料夾」
  - 沒選「每次 start 用唯一資料夾（3200-<pid>）」：`<tmp>/kbs0830-test/<port>` 被 `e2e/admin-workers.spec.ts`（從 baseURL 的 port 找測試站 data／queue）、`host-health.js`、維修旗標說明寫死，改名要動一串，上面兩道已經把競態關掉
  - 實測（假 server 佔 :3204、A stop 同時 B `TEST_SERVER_FAKE_BUILD=8 start`）：撞到的那次 B 印「跳過正在關的 port：:3204」改挑 :3205、A 印「已被新的測試站接手」；其餘幾次 A 先停完 B 才挑到 :3204，資料夾都在。交錯順序由 `scripts/lib/test-registry.test.ts` 固定
- **`list` 列孤兒**：在聽 3200～3299、但沒有登記的 port（沒有 state.json／reserve.json／排隊號碼牌對得上 port＋pid），附行程名稱與開始時間；**只列不砍**（例：pid 49988 從 03:24 起佔著 :3203）。舊版 test-server（沒有 reserve.json）build 中佔著 port 時，靠號碼牌上的 port＋pid 認，不會被當孤兒
- 等超過 30 分鐘放棄（`TEST_QUEUE_TIMEOUT_MIN` 可調），錯誤訊息會列出誰在跑、跑了多久；`node scripts/test-server.js list` 也會列出在跑跟在排的
- 做法：`%TEMP%\kbs0830-test\queue\<build|e2e>\<序號>.json` 號碼牌（獨佔建檔拿號、序號小的 N 張可以跑），持有者每 10 秒心跳；
  pid 不在或心跳 2 分鐘沒更新就自動清掉（行程被硬砍也不會卡死別人，實測 1 秒內接上）。Ctrl+C 會正常刪牌子
- **工人模式 vs 總機模式（2026-12-07，使用者：「工人改完先不排全站 E2E」「同一時間只准跑一台」）**：沒帶 `--merge` ＝工人模式；帶 `--merge`、或 repo 資料夾名叫 `dispatch-merge` ＝總機模式（總機的 E2E 獨佔，見上面「E2E 名額依 CPU」）。
  - 工人：`e2e --changed` **永遠不跑整套**（改到 `e2e/helpers.ts`／playwright 設定也只跑對照表挑到的 spec＋smoke，印「整套留給總機」）；全站掃描（csp、a11y-sitemap、overflow-320）固定 quick＝抽樣＋改到的頁，改到全域樣式／layout／共用元件也**不升 full**，印「全站掃描留給總機」；`--full` 照舊可手動強制。實測同一份 diff（改 `ui/Modal.tsx`＋`e2e/helpers.ts`）：工人 10 支 spec、掃描 quick；`--merge` 整套（86 支）、掃描 full
  - 總機：`node scripts/test-server.js e2e --changed --merge`，整套＋共用元件自動全掃（合併多個工人之後統一跑一次）；`start --if-needed` 同一套規則
- **E2E 卡住自動放行（2026-12-07）**：有一支 E2E 卡了 44 分鐘，底下早就沒有 Playwright 子行程卻一直佔名額，全隊排到逾時。現在拿到 E2E 名額後每 30 秒（`TEST_E2E_CHECK_SEC`）檢查，任一條成立就判定卡住：(a) Playwright 子行程不在了但還沒結束 (b) 自己的測試 server 連續兩次沒回應 (c) 連續 `TEST_E2E_STALL_MIN`（預設 16）分鐘 line reporter 沒有新輸出——全站掃描三支各是一個 10～15 分鐘的長測試、中間不印新行，門檻低於 15 分鐘會誤殺；子行程消失那種卡死靠 (a) 30 秒內就抓到。
  判定後只砍**自己 spawn 的那棵行程樹**（Windows 用 `/T /F /PID <子行程 pid>`，絕不按名稱砍 node.exe）、放掉名額、exit 1 並印原因。排隊端本來就會把「持有名額但 pid 已不在」的牌子立刻當過期（`build-queue.test.ts` 有測）。
  模擬：`TEST_QUEUE_DIR=<暫存> TEST_SERVER_FAKE_E2E=60 TEST_E2E_CHECK_SEC=3 TEST_E2E_FAKE_GHOST=2`（子行程 2 秒後被砍，實測 4 秒內放行、exit 1、牌子 0 張）；`TEST_E2E_FAKE_SILENT=1 TEST_E2E_STALL_MIN=0.1`（不輸出，實測 7 秒放行）
- **E2E 進度寫在號碼牌上（2026-12-07）**：`runWatched` 解析 line reporter 的 `[n/N]`，最多每 5 秒寫進自己的牌子（`progress`），跑完把項數記進 `history.json` 的 `runs`；`list` 會印 `130/604`，工人看板畫進度條（細節在 kbs-site `parts/15.md`）。不是 line reporter（`TEST_E2E_REPORTER=json`）就沒有進度，其他照常。假 E2E 加 `TEST_E2E_FAKE_TOTAL=<項數>` 會印 `[n/N]`
- 只想測排隊本身：`TEST_QUEUE_DIR=<暫存資料夾> TEST_SERVER_FAKE_BUILD=<秒> node scripts/test-server.js start`（build 換成等幾秒、不開 server、不碰真的隊伍；`TEST_SERVER_FAKE_E2E=<秒> … test-server.js e2e` 同理）。單元測試 `scripts/lib/build-queue.test.ts`

**驗證變快（2026-12-02，使用者：「你有沒有辦法加速 E2E 之類的，感覺好久喔」）**：十個工人各 build 一次（約 3～4 分鐘）、各跑一次整套（360 支約 10 分鐘），全卡在排隊。三招：
- **build 快取留在 worktree 裡**：Turbopack 的編譯快取放在 `<distDir>/cache`，以前每次 `start` 都是全新的 `.next-test-<port>`、`stop` 又整個刪掉，次次冷 build。
  現在 `start` 在 build 前把這個 worktree 的 `.next-test-cache/` 搬進 `.next-test-<port>/cache`、build 成功後搬回去（同磁碟 rename，不複製），同一個 worktree 第二次以後的 build 吃得到快取。
  **不同 worktree 不共用**（程式不同；12/01 快取被污染、部署連壞 9 次）；build 失敗就把快取丟掉（跟 `deploy.ps1` 一樣）；`start --no-cache` 這次不用也不留。`.next-test-cache/` 已被 `.gitignore` 的 `/.next-test*/` 涵蓋；清掉它只是下次冷 build
- **build 還能怎麼加速——實測結論（2026-12-03，總機：「2開起來」，Next 16.4.6）**：先說結論：**沒有新的開關可開，現在的做法已經是這條路上能拿到的**。
  - Turbopack 的 build 快取（`experimental.turbopackFileSystemCacheForBuild`）**從 Next 16.3 起預設就是開的**，`next.config.ts` 不用寫；快取放 `<distDir>/cache/turbopack`，只有 `distDir` 保留住才有用——這正是上面「每個 worktree 一份 `.next-test-cache`」在做的事
  - 一次 build 的組成（1667 頁，機器很忙時量；括號內是 deploy.log 裡機器閒時的部署數字）：**編譯 冷 31.7 秒 → 熱 6～10 秒（部署 10～17）；產生靜態頁 38～45 秒（部署 20～24）不管有沒有快取都一樣**；型別檢查（TS 7）4 秒；設定載入 0.5 秒。快取只管編譯那一段，靜態頁佔了熱 build 的一半以上
  - 三種情境（`test-server.js start`，已扣掉排隊等待，CPU 53～100% 忙碌時量）：冷 build（`--no-cache`）**103 秒**、冷 build 並存快取 93 秒、熱·沒改檔 **70～78 秒**、熱·改一個檔 **77 秒**（編譯 7.8 秒）；後來機器沒那麼忙時熱 build 量到 **51～61 秒**。同樣是熱 build，忙／閒差到 25 秒，所以「build 變慢」多半是別的工人在跑、不是快取失效
  - **快取會不會讓 build 結果錯**：在 `Eyebrow.tsx` 加一個標記字串、熱快取 build → 標記出現在 39 個輸出檔；還原再 build → 0 個。另外同 commit 的兩個 worktree（一個冷 build、一個吃別人的快取）產出的 `static/chunks` 191 個檔名完全相同。改檔後快取有正確失效、沒有看到污染
  - **跨 worktree 共用快取（把 A 的快取複製給 B 當種子）：沒有用、不要做**。B 吃了 A 的快取，編譯 **44 秒（比冷 build 的 31 秒還慢）**、快取資料夾從 259 MB 脹到 537 MB（兩份都留著）。原因：`next.config.ts` 在 worktree 裡把 Turbopack root 拉到正式站資料夾，原始檔路徑含 `.claude/worktrees/<名字>/`，每個 worktree 的 key 都不同，只有 node_modules 那一小部分對得上
  - **正式站部署的快取當種子（2026-12-13 再量一次，Next 16.5.1）：也沒用、不要做**。新 worktree 第一次 build 前把 `.live/<線上那槽>/cache/turbopack` 複製（330 MB、0.5～0.7 秒）進來：冷 build 136／120／87 秒、種子 129／117 秒，編譯 54／25／19 vs 26／35 秒——差距小於負載造成的起伏（同 worktree 熱 build 編譯 5.7 秒那次總共也要 104 秒、另一次 174 秒）。原因同上：key 含路徑。
    **安全性有確認**：7 次 build（冷 3、種子 2、熱 2）的路由表 343 行、`static/chunks` 242 個檔名完全相同；1374 頁 HTML 去掉 build id 後 6 次相同，1 次熱 build 有 47 頁航線頁不同——那些頁 build 時抓天氣／日幣（`"use cache"`），其他 6 次天氣都被 open-meteo 回 429、卡片沒出來（推測那次有抓到，HTML 已刪無法逐字確認 (?)）
  - **歷史裡 2～3 秒的 build 是失敗的 build**（產生靜態頁就要 20 秒以上，不可能是成功的熱 build）：2026-12-13 起失敗的 build 不記進 `history.json`，看板的「平常約 N 秒」不會被拉低
  - **磁碟**：每個 worktree 的 `.next-test-cache` 約 **260 MB**，每多 build 一次約 +3 MB（5 次 256 → 273）；`.next-test-<port>` build 資料夾另外 300～800 MB，`stop` 會刪。20 個 worktree 同時存在約 5 GB 快取，worktree 刪掉就跟著沒了
  - **`turbopackGc`（實驗功能，清掉沒用到的快取）沒開**：文件預設 `false`、閒置 3 天才會清，單一 worktree 的快取幾個 build 只長幾 MB，沒有要解的問題
  - **Next 16.5.0（2026-12-02 發布，npm latest）查過 release notes＋比對 16.5 套件裡的文件（沒安裝、沒升級）**：build 快取**沒有改名、沒有轉正式**，`experimental.turbopackFileSystemCacheForBuild`／`ForDev` 仍是預設 `true`，文件跟 16.4.6 逐字相同（只差連結寫法）。
    唯一相關的變動是 **`turbopackGc` 預設從 `false` 改成 `true`**（v16.5.0 版本紀錄、release note「Make it possible to disable turbopackGc」#100067）：升級後 Turbopack 會自動清沒用到的快取項目，可用 `turbopackGc: false` 關掉。對我們是好事（快取不會越長越大），但**升級後要再量一次熱 build**：GC 若清掉太多會讓下次 build 變冷。其他 16.5 的 build 相關項目：`perf(build): avoid O(pages²) original app path scan`（#100615，我們 1667 頁可能有一點幫助）、`Turbopack: add minServerChunkSize and maxMergeServerChunkSize`（#100712）、minify-before-chunking 實驗（#98760，站內另有文章 `next-16-5-rc-vs-16-4-6` 量過 RC：build 時間沒差）。
    結論：**不用等 16.5 才能開快取**（16.4.6 已經開著）；升級走 Renovate 後只要確認熱 build 時間沒退步、`.next-test-cache` 大小沒異常，部署不必因為 16.5 另外改設定
  - **型別檢查跟 build 平行：不做**。省的上限是 tsc 的 4 秒（占 5%），而且 tsc 要等 build 寫出 `<distDir>/types` 才準，CPU 本來就滿載時平行也不會快
  - **E2E workers 在機器閒時自動提高：不做**。12/02 量過 3→5.7 分、5→3.8 分、6→3.7 分，5 以上幾乎不再變快；現在的瓶頸是 E2E 名額只有 1 個，排隊 20 分鐘以上，不是 worker 數。`a11y-sitemap` 等三支全站掃描平常已經只抽樣、每晚全掃（見下）
  - **唯一還有空間的是靜態頁數量**（要動程式、沒做）：1667 頁裡 `/md` 258、`/blog/*/opengraph-image` 91＋`/en` 64＋作品 32、`/api/v1/posts` 91＋專案 16、`airport-distance` 三語 228、九個城市天氣×三語×13 個月 351。測試 build 少產生幾組可以省十幾秒，但動態路由有 `ensureStatic = "navigation"`、sitemap 掃描也會逐頁開，少產生等於測不到那些頁（會變成 404 或改走即時渲染），要做先跟使用者確認。
- **只跑改到的**：`node scripts/test-server.js e2e --changed`（`--base <ref>` 換比對基準，預設 `origin/main`；`--list` 只印要跑哪些、不跑也不需要測試站）。
  依 `git diff origin/main...HEAD`＋還沒 commit 的改動＋新檔案，查 `scripts/lib/e2e-map.json` 挑 spec：改到哪個工具頁就跑那頁的 spec、改共用元件（layout／ui／全域 CSS）跑「共用組」、改首頁區塊跑「首頁組」、改文章跑文章組；
  **固定再加 smoke**（privacy、i18n、a11y、theme；只因 smoke 被挑到時用精簡模式 `E2E_PRIVACY_SMOKE`／`E2E_I18N_SMOKE`／`E2E_A11Y_SMOKE`，185 → 39 項（實跑 181 → 35 passed，Playwright 19.2／19.9 秒 → 8.9／13.9 秒，workers 5），2026-12-13；被規則挑到或改到 spec 本身就完整跑）；只改文件／技能檔／scripts／單元測試＝一個都不跑；沒有規則涵蓋的 `src/` 檔也是 smoke；改 `e2e/helpers.ts` 或 `playwright.config.ts` 跑整套。印出每支 spec 為什麼被挑到。
  **對照規則是資料不是程式**：新增頁面或 spec 時改 `e2e-map.json`（`scripts/lib/e2e-select.test.ts` 會擋「提到的 spec 不存在」「有 spec 沒被任何規則用到」）。
  **慣例（2026-12-07）**：改到 `src/app/{(zh),en,ja}/tools/<slug>/**`（或同名工具的 `src/features/<slug>/**`），`e2e/<slug>.spec.ts` 存在就自動加跑（`conventionSpec`，跟規則聯集）——新工具的 spec 照網址命名就不用加規則，規則只寫「同名之外還要多跑什麼」。**工人只跑 `--changed`，整套由總機每批合併後跑一次**（見 kbs-dispatch）
- **E2E 本身**：`csp`、`a11y-sitemap` 原本各是「一個測試走完整個 sitemap」（3、5 分鐘），拆成 4 份平行跑（跟 `overflow-320` 同一招，頁面一個不少）；
- **全站掃描平常只抽樣、每晚全掃（2026-12-02，使用者：「還能再加速嗎？」）**：量過整套（607 支、9.1 分）：`csp`（616 秒）、`a11y-sitemap`（615 秒）、`overflow-320`（550 秒）各自逐頁開 458 頁，三支佔全部工作量的 72%；
  其次 `alignment`（266 秒）、`a11y`（109 秒），其餘 50 支加起來不到 10%。所以三支掃全站的改成兩種模式（`e2e/sitemap-scan.ts` 的 `pickScanPaths`），**檢查一頁都沒拿掉**：
  - **quick**（`test-server.js e2e` 預設；環境變數 `E2E_SCAN_MODE=quick`）：同模板的族（文章、作品、航線、月份；同一個父路徑底下 8 頁以上）每族 3 頁（第一、中間、最後），`/tools`、`/en/tools` 每頁是不同工具所以隔一頁掃一頁，其餘單獨頁面全掃，再加上「這批改到的頁」（`E2E_SCAN_ROUTES`，`scanScope` 看 git diff：`src/app/(zh)/tools/jpy/**` → `/tools/jpy`、`content/blog/foo.mdx` → `/blog/foo`＋`/en/blog/foo`、`src/features/home/components/**` → `/`＋`/en`）。458 頁掃 91 頁左右
  - **改到元件也會加掃用到它的頁（2026-12-12，JaOutfitGuide 事故）**：以前只認「路由檔」，`src/features/**` 的元件改了對不到頁——第五批改 `JaOutfitGuide.tsx`（日文城市天氣＋每月頁）時全站掃描只掃抽樣，color-contrast 違規帶上線、下一批全掃才發現（a11y-sitemap 一頁有違規會重掃 10 次，4 個 shard 都 15 分鐘逾時）。
    現在 `scanScope` 對 `e2e-map.json` 的 `scanImporters`（目前 `src/features/**`）沿反向 import 往回找（`scripts/lib/import-graph.js`：簡單正則解析 `@/…`、相對路徑、`import()`；`import type` 不算；檔案層級、寧可多不可少），找到 `src/app` 的 page／layout／template，
    再拿最新 build 的 `sitemap.xml.body`（測試站自己的 `.next-test-<port>`，或正式站 `.live/.next-a|b`）展開動態參數成實際網址，用 `=<網址>`（只有那一頁）放進 `E2E_SCAN_ROUTES`。log 會印 `元件 X → 加掃 N 頁（路由 a、b…）`。
    全部元件加起來超過 `scanAffectedMax`（150）頁：**總機 `--merge` 直接改全站掃描**，工人不加這些頁、印「留給總機」。實例：`JaOutfitGuide.tsx` → 93 個路由檔、588 頁（CityWeatherPage／CityMonthPage 三語共用，台灣三城也 import 同一檔）→ 全站掃描。
    找不到 sitemap 時退回路由前綴、用路由檔數估（> 15 個算超過）。新的功能資料夾不用維護任何對照
  - **full**（沒設環境變數的預設，所以直接 `playwright test`、CI 的 e2e.yml、部署後的 overflow-check 都照舊每頁掃；或 `test-server.js e2e --full`）：每一頁。**改到全域樣式／layout／共用元件／i18n／依賴（`e2e-map.json` 的 `scanFull`）會自動改成 full**
  - **每晚完整掃描**：watchdog 掛 `scripts/nightly-scan.ps1`，03:00～06:00 對正式站跑三支的 full，有問題寄信（細節在 kbs-ops `parts/05.md`）。所以平常抽樣漏掉的頁，最晚隔天早上就會被抓到
  - **只改文件／scripts／.claude／單元測試時不用排 build**：`node scripts/test-server.js start --if-needed`（可加 `--base`）先看這批要不要跑 E2E，沒有就直接結束、不 build、不開站。排隊時每 30 秒本來就會印「前面還有 N 個，大約等 M 分鐘」（依歷史平均）
  - `alignment.spec.ts` 的「同排卡片頂端對齊（靜止）」併進「左緣格線、內距間距、圖示置中」那支（量的是同一個 rows、同範圍同容差，是它的子集），少 44 支、約 90 秒工作量；`a11y.spec.ts` 切分頁後的固定 300 毫秒改成等轉場播完
  `test-server.js e2e` 產生的暫時 config 預設 `trace: "off"`（base config 是 retain-on-failure，每個測試都在錄）——要看失敗細節 `TEST_E2E_TRACE=1`，或單獨重跑那支；`TEST_E2E_WORKERS=<n>` 調 worker 數；`TEST_E2E_REPORTER=line,json`＋`PLAYWRIGHT_JSON_OUTPUT_NAME=<檔>` 量每支 spec 花多久。
  `terminal-mode.spec.ts` 機器忙時逾時：終端機是按 ` 才載入的 chunk，預設 5 秒的等待放寬成 20 秒（等的是特定元素，通過時一樣立刻往下走）

**其他 E2E 守則（2026-11-27）**：
- `e2e/visual-guard.spec.ts`：樣式防呆（CSS 裸 `--變數`、方括號變數 class、強調色底透明、內文對比）；不做像素截圖比對（首頁有即時內容，桌機跟 A14 渲染不同）
- `e2e/perf-budget.spec.ts`：效能預算（傳輸量 KB、請求數、LCP），**只在正式 build 有意義**，預設跳過；驗證時 `PERF_BUDGET=1 node node_modules/@playwright/test/cli.js test -c <本機 config> perf-budget`。預算＝正式 build 量到的數字放寬約 30%，要調大請寫理由。CI 的 E2E 跑 `next dev`（沒壓縮、沒 minify），不能跑這支
- `e2e/overflow-320.spec.ts`（2026-11-30）：sitemap 每一頁在 **320px** 寬不能橫向溢出（`<html>` scrollWidth > clientWidth），拆 3 份平行跑。失敗訊息會列出「沒被祖先 overflow 裁掉、右緣超出視窗」的元素，照著找就好；常見修法：flex／grid 子項 `min-w-0`、grid 用 `minmax(0, 1fr)`、長網址 `wrap-anywhere`＋`<wbr>`、不換行的列加 `flex-wrap`。新增頁面（尤其有橫向捲動的篩選列、長選項的 select）先在 320px 看一次。加進去當天就抓到剛上線的 `/tools/kaohsiung-accidents`（+26px，原因是「嚴重度」兩顆按鈕不換行）。⚠️ **失敗訊息列的是「被撐寬的元素」，不一定是兇手**：同一個 grid 欄裡的列會一起被撐寬、右緣都一樣，排第一的那時是年份列，結果在它加的 `min-w-0` 是多餘的（`overflow-x-auto` 的捲動容器，flex 自動最小寬度本來就是 0）。要確定原因就在頁面上把修法一個一個拿掉量 scrollWidth。文章 `overflow-320-every-page`（草稿，2026-11-30）。**每次部署後自動跑**（2026-11-30，`scripts/overflow-check.ps1`，部署成功後背景對正式站 3000 跑、有溢出寄信，細節在 kbs-ops `parts/03.md`）——但那是上線之後才抓到，**新增或改版面的 session 上線前還是自己跑** `node scripts/test-server.js e2e e2e/overflow-320.spec.ts`。`e2e.yml` 仍是手動觸發（使用者 11/29：「不要跑 E2E 直接部署」）
- **掃整份 sitemap 的測試不要用 `gotoReady`**：它等的 `data-hydrated` 是首頁的 `KeyboardShortcuts` 設的，其他頁永遠等不到；用 `page.goto`＋`networkidle`（最多 15 秒）
- `e2e/csp.spec.ts` 會逐頁開 sitemap 全部頁面，頁數增加時時間上限要跟著放寬（11/27 CI 因頁數增加在 240 秒逾時，已改 600 秒）
- 新增文章加進既有系列時，`src/features/blog/lib/blog.test.ts` 裡寫死的系列篇數要跟著改

### 平板實機檢查（TODO T2，2026-11-30）：`node scripts/tablet-check.mjs`

> **2026-12-01 起不要用平板**（使用者：「平板不要動，測試都用A21S」）：不跑 `tablet-check.mjs`、不 adb 連平板、不改它的設定，也不要請使用者去平板上改東西。腳本本身要加 `--tablet-ok` 才會跑（使用者明確說要用平板時才加）。平板寬度的版面用桌機 Chromium 模擬（`ui-scan.mjs --width 824`）。下面是當時的紀錄，留著參考。
- 用 Tab S9+（SM-X810，螢幕 1752×2800、密度 340dpi → **CSS 寬度直向 824px、橫向 1317px**，Chrome 158、Android 16）的**真 Chrome**直向＋橫向各檢查：LCP／CLS、有沒有橫向溢出、axe 嚴重問題，每頁往下捲截最多 8 張螢幕大小的圖（輸出在 `<暫存>\kbs0830-tablet\<時間>\`＋`results.json`）。預設打正式站（平板打不到桌機的 localhost）：改版**部署後**再跑，或 `--base` 指桌機區網 IP 的測試站（要放行防火牆）。路徑含 `/` 的參數在 Git Bash 會被轉成 `C:/Program Files/Git/…`，用 PowerShell 或加 `MSYS_NO_PATHCONV=1`。
- **前置（一次）**：平板開發人員選項 → 無線偵錯 → 配對碼配對（`adb pair`）；**三星的「自動封鎖程式」要先關**（開著會擋開發人員模式／無線偵錯）；`adb` 在 `%LOCALAPPDATA%\Android\Sdk\platform-toolsdb.exe`（不在 PATH）。每次跑：平板要**亮著、已解鎖**、跟桌機同一個 Wi-Fi（鎖定密碼我不會也不能輸入；螢幕是關的腳本會直接停）。重開機或換網路後連線埠號會變，但 mDNS（`adb mdns services`）找得到、已配對的話 adb 會自動連。
- **為什麼用 `adb forward` ＋ `chromium.connectOverCDP`，不用 Playwright 的 `_android.launchBrowser`**：後者要平板 Chrome 開 `chrome://flags/#enable-command-line-on-non-rooted-devices`，沒開就**無聲卡住**（2026-11-30 實測）；前者走 `localabstract:chrome_devtools_remote`（chrome://inspect 同一條路），不改平板任何設定。
- **不要用 `fullPage` 截圖**：Android Chrome 會把 `position:fixed` 的 Hero 背景每一格都重畫，首頁變成 10 個 Hero 疊在一起（不是網站的問題）；腳本改成一個螢幕高度一張、往下捲。
- 腳本會暫時關自動旋轉（用 `user_rotation` 指定直／橫向），**結束後還原**（`finally`；被強制中斷就不會還原，手動：`adb shell settings put system accelerometer_rotation 1`）。螢幕常亮交給 `dev.keepAwake()`（見下方手機段「測試完一定關螢幕」）。LCP 偶爾量到 0（頁面載入太快沒觸發觀察器），看趨勢不看單次。
- 2026-11-30 第一次實測（正式站，首頁／文章／工具／雷達／履歷／記事列表，直向＋橫向）：全部沒有橫向溢出、沒有嚴重無障礙問題、LCP 340～840ms（平板晶片很快，代表「好手機」）、CLS ≤ 0.001。
- 跟 A21s 同時連著時要分得出是哪台：腳本預設挑型號 `SM-X` 開頭的，或 `--serial` 指定（共用 `scripts/lib/android.mjs`，見下一節）。

### 手機實機檢查（2026-11-30）：`node scripts/phone-check.mjs`
> 2026-12-01：「每頁量什麼、按哪些按鈕」的程式搬到 `scripts/lib/page-check.mjs`、`scripts/lib/interact.mjs`（桌機版跑同一套，見最後一節「桌機實機檢查」）；
> `phone-check.mjs`／`phone-interact.mjs` 只剩手機這一層（adb、SurfaceFlinger、觸控）。要改檢查內容去改 lib，兩邊一起生效。
> 2026-12-01：phone-check／phone-interact／tablet-check 開分頁時都 `page.route("**/api/web-vitals", abort)`——打正式站時回報會被當成真實訪客，
> 11/30 的快速跳轉 600ms、捲到底的 LCP 6.2 秒就這樣混進 `/stats` 跟元素歸因。新寫的裝置腳本也要擋。

使用者：「我有一格A21S閒置的可以做手機測試!」——Galaxy A21s（SM-A217F）當**低階手機**的測試機，補 Playwright 390px 模擬量不到的：模擬用的是桌機 CPU，A21s 是真的慢 CPU、真的手機 GPU、真的觸控捲動。平板（上一節）代表「好手機」，這支代表「便宜手機」。

**接法比較（2026-11-30 查過、實際用的是第 1 種）**：
| 接法 | 能做什麼 | 你要做什麼 |
|---|---|---|
| 1. **無線偵錯＋`adb forward`＋CDP（腳本用這個）** | 自動化：開頁、截圖、量 LCP／fps／console、觸控捲動；不用插線 | 一次：開發人員選項 → 無線偵錯 → 用配對碼配對（下面）。每次：手機亮著、解鎖、同一個 Wi-Fi |
| 2. USB 偵錯＋桌機 Chrome `chrome://inspect` | 人工看：即時畫面、console、Performance 錄製、元素檢查 | 插 USB → 手機跳「允許 USB 偵錯嗎？」→ 勾「一律允許這部電腦」→ 允許（11/30 USB 那行還是 unauthorized＝還沒按）。只開無線偵錯時 chrome://inspect 看不看得到手機 (?)：Playwright 的 Chromium 開 chrome://inspect 是「No devices detected」，但那是乾淨的自動化設定檔，不能當結論 |
| 3. Playwright `_android.launchBrowser` | 跟 1 一樣 | 手機 Chrome 要開 `chrome://flags/#enable-command-line-on-non-rooted-devices`，沒開會**無聲卡住**（平板實測）→ 不用 |
| 4. 只用手機瀏覽器開網址 | 用眼睛看正式站 | 沒有。要看桌機上**沒部署**的版本，用 1 的 `adb reverse`（不用讓測試站聽區網、不用開防火牆） |

**前置（一次，手機上你自己做）**：
1. 設定 → 關於手機 → 軟體資訊 → 連按「版本號碼」7 次（問鎖定密碼就輸入）→ 開發人員選項出現在設定最下面
2. 開發人員選項 → 打開「無線偵錯」（跟桌機同一個 Wi-Fi）→ 點進去 →「使用配對碼配對裝置」→ 桌機跑 `adb pair <畫面上的 IP:port> <6 位數配對碼>`（配對用的 port 跟連線用的不同）
3. 之後不用再配對：連線 port 每次會變，但 `adb mdns services` 找得到、adb 會自己連上（`adb devices` 看得到一行 `device`）。換 Wi-Fi 或重開機後「無線偵錯」開關可能會自己關掉，再打開就好 (?)
   - **adb 重啟過、手機明明開著無線偵錯卻找不到**（`adb devices` 空的、`adb mdns services` 也沒東西）：2026-12-01 A21s 斷線後撞到，預設的 mDNS 搜尋方式找不到手機，改用 `$env:ADB_MDNS_OPENSCREEN=1` 再 `adb kill-server`、`adb devices` 重開 adb 就找到了（A21S session 回報的做法）
4. 三星的「自動封鎖程式」開著會擋開發人員模式（平板遇過；A21s 是 Android 11，沒有這個選項 (?)）
- `adb` 在 `%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe`（Android Studio 裝的 SDK，**不在 PATH**，`where adb` 找不到不代表沒有）
- 同一支手機會出現好幾行：`IP:port`、mDNS 名稱 `adb-<序號>-xxxx._adb-tls-connect._tcp`，插著 USB 但沒按允許還有一行 `unauthorized`。這時 adb 不加 `-s` 一律報 more than one device → `scripts/lib/android.mjs` 的 `pickDevice()` 用 `ro.serialno` 把同一支併成一台再帶 `-s`

**腳本做什麼**（細節在檔案開頭）：每頁量 LCP（＋哪個元素）／CLS（＋位移的元素）、載入時間、橫向溢出；停在最上面 3 秒的 fps、Hero 背景每秒實際畫幾次（數 `.hero-scene` 畫布的 `clearRect`）、rAF 每秒花幾 ms；
觸控捲動（CDP `Input.synthesizeScrollGesture`，走 Chrome 真的觸控手勢路徑）的**兩種 fps**：螢幕實際送出的影格（SurfaceFlinger）跟主執行緒的 rAF；long-animation-frame（拆成 script／樣式版面／繪製）；console 錯誤／警告、頁面例外、失敗請求；截圖（一個螢幕高一張）。
裝置能力量一次：`navigator.gpu`＋`requestAdapter()`、WebGL2 renderer、**chrome://gpu 的 Feature Status**（內容在好幾層 shadow DOM 裡，innerText 拿不到，腳本有走訪 shadowRoot）；第一頁另外 `adb exec-out screencap` 拍真的螢幕。
- **⚠️ 2026-12-02 改：量測過程不要關螢幕，全部量完才關**（使用者：「你的自動工具不要讓她隨便關螢幕，不然我要一直解鎖」，後來講清楚是「量完關螢幕，測試過程不要關」）。
  `phone-check`／`phone-interact`／`phone-typing`／`tablet-check` 的**預設結束時不關螢幕、不動 stay_on**（也不放手機上的保底計時）；
  確定不會再用手機了，最後一支加 `--screen-off`（或 `PHONE_SCREEN_OFF=1`），或單獨跑 `node scripts/phone-done.mjs`：stay_on 設回 0＋`KEYCODE_SLEEP`。
  `--stay-on` 已經沒作用（預設就是不關）。兩輪之間、等 build、換版本的空檔也不要關。**總機派的量測做完後要記得收尾**，不然螢幕會一直亮（烙印）。
  下面兩條是舊規則（預設關、`--stay-on` 才不關），行為已反過來，其他細節（stay_on=7、保底計時只在 `--screen-off` 時放、A21s 有密碼）照舊。
- **測試完一定關螢幕（舊，2026-12-01）**（使用者：「測試手機要關螢幕，不然烙印」）：`phone-check`、`phone-interact`、`tablet-check` 都呼叫 `dev.keepAwake()`（`scripts/lib/android.mjs`）——測試期間 `stay_on_while_plugged_in=7`＋叫醒；結束（跑完、丟例外、`process.exit`、Ctrl+C）**stay_on 一律設回 0**（就算原本開著「開發人員選項 → 保持喚醒」）＋`KEYCODE_SLEEP` 關螢幕。被 taskkill／TaskStop 強制結束時 Node 的 exit handler 不會跑，所以手機上另外有一個 `nohup` 計時，3 小時後自己關、正常結束時砍掉。單元測試 `scripts/lib/android.test.ts`（子 process＋假 shell）。新的實機腳本也要用它，不要自己設 stay_on。A21s 實測（同日）：測試中 stay=7、亮著、手機上有計時（sh＋sleep）；結束後 stay=0、`getWakefulnessLocked()=Dozing`（螢幕關）、沒有殘留；taskkill /F 砍掉 Node（maxMinutes 1）→ 剛砍完還亮著，65 秒後計時自己關、stay=0。只砍 sh 的話 sleep 會變孤兒，所以先 `pgrep -P` 記下再一起砍。**那天才發現 A21s 原本就開著「保持喚醒」（stay=7）**：插著充電螢幕永遠不關，這才是烙印的原因；現在每次測完都會設回 0
- **連續跑好幾支要加 `--stay-on`（舊，已被上面取代：現在預設就不關，最後一支才加 `--screen-off`）**（同日）：A21s **有鎖定密碼**，腳本結束關螢幕就鎖住，下一支直接停在「停在鎖定畫面」（密碼我不能也不會輸入，只能請使用者解鎖）。中間那幾支加 `--stay-on`（或 `PHONE_STAY_ON=1`）：結束時不關，計時換成 10 分鐘；**最後一支不加**，跑完才關。每支開始時都會先砍掉上一支留下的計時（不然會在測到一半時關螢幕）。例：`phone-check --sitemap --quick --axe --stay-on` → `… --dark --stay-on` → `phone-interact --stay-on` → `phone-interact --dark`
- **打正式站時會等部署**（同日）：每頁（phone-interact 是每組）之前看到 `data/deploying.lock` 就先等；量到一半開始部署就部署完重量那一頁（`retried`）。起因：別的 session 幾分鐘內部署三次，`/ask` 剛好在 Next.js 重啟那幾秒，拍到錯誤頁「少々お待ちください」、console 錯誤 9——頁面本身沒壞
- Web Vitals 回報用 `route.fulfill(204)` 擋，不要 `abort()`：abort 的請求會被算成失敗請求，每頁多 5 筆（同日全站掃描每頁都是「失敗請求 5」，就是這個）
- 除了常亮，不改手機其他設定（不碰旋轉）；螢幕關著或停在鎖定畫面就直接停（鎖定密碼我不會也不能輸入）
- 預設在手機 Chrome 打開「不計入統計」（localStorage `kbs-not-me`，跟 /stats 最下面的開關同一個），測試流量不混進真人訪客；`--as-visitor` 不打開
- **有別的程式正連著這支手機的 DevTools 就停下**（`adb forward --list` 找 chrome_devtools_remote 的 port，再看 netstat 有沒有人 ESTABLISHED）。2026-11-30 實際撞到：另一個 session 正用 tcp:9333 掃 sitemap，同時 connectOverCDP 卡到逾時；就算接得上，兩邊互搶低階手機的 CPU、前景分頁互換（背景分頁 rAF 停），數字也不能用
- Android 11 的 `dumpsys power` 是 `getWakefulnessLocked()=Awake`，Android 16 是 `mWakefulness=Awake`，兩種都要認（只認後者 A21s 永遠被當成螢幕關著）

**踩過的坑（2026-11-30，都已經寫進腳本／`lib/android.mjs`）**：
- **手機上留著一個從沒導航過的空分頁（網址是空字串），`connectOverCDP` 就永遠卡住**：log 只到 `<ws connected>`，送出的 CDP 指令全部有回應——Playwright 是在等「每個既有分頁的第一次導航」（crPage 的 `_firstNonInitialNavigationCommittedPromise`）。`unstickEmptyTabs()` 連線前先用原生 CDP 把這種分頁導到 about:blank。查法：`DEBUG=pw:protocol` 看 SEND／RECV 的 id 有沒有落單，全都有回應就是在等事件
- **Android 的新分頁建好後自己會再導一次 about:blank**，`newPage()` 後馬上 `goto` 會報 interrupted by another navigation → `newTab()` 先等 load＋0.8 秒
- **捲動順不順要看螢幕、不是只看 rAF**：Android Chrome 的捲動在合成器做，主執行緒的 rAF fps 不等於畫面。螢幕實際送出的影格用 `dumpsys SurfaceFlinger --latency <圖層>` 讀，網頁內容在 **`com.android.chrome/ChromeChildSurface#0`**（chrome://gpu 的 Surface Control 開著時）；`SurfaceView - com.android.chrome/…` 那層是 0 格，不要用
- 「No available adapters.」這個 console 警告是腳本自己的 WebGPU 探測造成的（已排除）；`?_rsc=` 的 `ERR_ABORTED` 是關分頁時被中斷的 Next 預先載入（已排除）
- 不加 `--cold` 量的是回訪（有快取＋service worker），LCP 會比較好看；要「第一次造訪」加 `--cold`（只對腳本開的分頁關快取、繞過 SW，不會清手機的快取）

**用法**（PowerShell 直接跑；Git Bash 會把 `/blog` 這種參數改成 `C:/Program Files/Git/blog`，要加 `MSYS_NO_PATHCONV=1`。11/30 實測是用 Git Bash＋`MSYS_NO_PATHCONV=1` 跑的，因為當時 PowerShell 工具壞了。原因是桌機的 `pwsh.exe` 被設成「以系統管理員身分執行」，12/01 已修好）：
```powershell
node scripts/phone-check.mjs                                   # 正式站 5 頁：/、/blog、一篇文章、/radar、/tools/election-map（回訪）
node scripts/phone-check.mjs --cold                            # 第一次造訪
node scripts/phone-check.mjs --paths /,/tools --shots 5        # 指定頁、每頁 5 張
node scripts/phone-check.mjs --paths /,/ --shots 0 --css ".nav-fade::before{backdrop-filter:none!important}"   # A/B：拿掉某個效果會不會比較順（也有 --reduced-motion）
node scripts/test-server.js start                              # 測還沒部署的版本：先起測試站（3200～3299）
node scripts/phone-check.mjs --base http://localhost:3201      # 自動 adb reverse，手機的 localhost:3201 就是桌機的
node scripts/phone-check.mjs --dark --axe                      # 深色模式＋在手機上跑 axe（2026-11-30 加）
node scripts/phone-interact.mjs                                # 按鈕／動畫：真觸控一顆一顆按（見下面「按鈕與動畫」）
node scripts/phone-interact.mjs --dark --only 選單,主題          # 深色模式、只跑名稱含這些字的步驟
```
輸出在 `%TEMP%\kbs0830-phone\<時間>\`：截圖、`device-screen.png`（真螢幕）、`results.json`、`summary.md`（可以直接貼的表格）。數字會飄：同一頁跑 2～3 次（`--paths /,/,/`）看範圍，不要拿單次比較。
`adb reverse` 11/30 用一個只聽 127.0.0.1 的小 server 驗證過：手機 Chrome 開 `localhost:<port>` 拿到的是桌機那頁，跑完 reverse 有清掉。

**2026-11-30 第一次實測（正式站，A21s：Exynos 850／Mali-G52、Android 11、Chrome 142、CSS 411×804、DPR 1.75、60Hz）**：
| 頁面 | LCP 回訪／第一次 | CLS | 捲動：螢幕 fps（掉格） | 傳輸（第一次） |
|---|---|---|---|---|
| `/` | 1.2～1.4 s／1.55 s（h1 PINGWEI LI） | 0 | **44～46（20～26 格，最長 150～167ms）** | 483 KB |
| `/blog` | 0.8～1.3 s／1.04 s | 0.058（`details.group.mb-12` 主題那塊）→ **已修，見下** | 58（2） | 392 KB |
| 文章 `task-scheduler-72-hours` | 0.96～1.04 s／1.08 s | 0 | 56～57（2） | 1631 KB |
| `/radar` | 0.88 s／1.48 s | 0 | 59（2） | 444 KB |
| `/tools/election-map` | 0.98 s／1.05 s | 0.025（資料載入後 `.elx-opts` 被推動）→ **已修，見下** | 53（5） | 1107 KB |
- 全部沒有 console 錯誤、頁面例外、失敗請求、橫向溢出；LCP 都在 2.5 秒「良好」內（Wi-Fi，TTFB 0.2～0.6 秒）
- **Hero 背景（`HeroSceneLite`，Canvas 2D）**：停在最上面時每秒畫 30 次＝設計上限，rAF 每秒只花約 32ms（每幀約 1ms），主執行緒 60fps、沒有長影格；捲走後降到每秒 6 次再停。低階手機上 Hero 不是負擔
- **WebGPU：用不了**。`navigator.gpu` 有，但 `requestAdapter()` 回 null（Chrome 印「No available adapters.」），相容模式 `featureLevel: "compatibility"` 也是 null；chrome://gpu 卻寫 WebGPU「Hardware accelerated」——同一頁 **Vulkan: Disabled**，Android 的 WebGPU 要走 Vulkan。WebGL2 正常（renderer `Mali-G52`、最大貼圖 4096）。另外 **Multiple Raster Threads: Disabled**（只有一條點陣化執行緒）。手機版本來就不載 WebGPU（< 768px 一律 `HeroSceneLite`），不用改
- **首頁捲動是全站最卡的 → 已找到原因並修好（C18，同日）**：螢幕 44～46fps（其他頁 53～59）、長影格 120～160ms，但長影格裡沒有 script、樣式／版面只 1～2ms（不是 JS）。
  一開始用整段捲動 A/B（NavBar `backdrop-filter`、紙紋 `body::after`、Hero 畫布、圖片、陰影／濾鏡）全部沒差——**關鍵是分「第一遍／第二遍」**：
  同一頁捲回頂端再捲一次是 59fps、0 個慢影格，只有第一遍卡，而且慢影格都落在「新區塊從螢幕下緣進來」的時候 → 是**內容第一次出現的代價**，不是捲動本身。
  接著只看第一遍 A/B（`scripts` 外的一次性探測，每種 2 次、跟基準交錯）：換系統字型沒差（48～51）；關掉全部淡入 56～58；只關逐字標題 49～52；**只關 48 個 `[data-reveal]` 區塊淡入 57～58** → 兇手是區塊淡入。
  再拆：Chrome 142 走 `animation-timeline: view()` 的 `reveal-up` keyframes（opacity 0→1＋translate）。**起點改 opacity 0.01**：58、58fps、掉格 3、1（基準 50、51，掉格 16、12；「重新注入一模一樣的 keyframes」對照 51、51）。
  推測：起點 opacity 0 的圖層 Chrome 不先點陣化，第一次捲進畫面才臨時畫，A21s 只有一條點陣化執行緒 (?)。只有 opacity 沒有位移的版本起點 0 也不卡（原因沒查）。
  修法在 `globals.css` 的 `@keyframes reveal-up／reveal-left`。axe 掃描要開「減少動態效果」（那條路徑不用這組 keyframes，還沒捲到的維持 opacity 0）：`e2e/a11y.spec.ts` 本來就開，`tablet-check.mjs` 也補上了。
  `--reduced-motion` 反而更卡（主執行緒）是因為那條路徑改用 JS（IntersectionObserver 加 `data-shown`），主執行緒慢影格 17～18；螢幕 fps 沒差
- **逐字淡入的標題（`[data-reveal-chars]`，11 個）**：不影響螢幕，但第一遍主執行緒慢影格 7～10（關掉 2）——每個字一個 inline-block span 各自轉場。會拖慢捲動時的點擊回應，沒改（設計上的效果），要改再評估。
  同日試過把 span 起點也改 opacity 0.01（C18 那招）：主執行緒 44／41fps、>50ms 4／8，基準 44／44、5／6，螢幕都是 56 → **沒用，沒改**。剩下的慢影格固定在捲到約 370／970／2030px（逐字標題觸發、大區塊開始淡入），螢幕每遍只掉 1～2 格
- phone-check 之後每頁都會捲**第二遍**（`scroll2`），並記慢影格發生在哪個捲動位置（`slowAt`）：第一遍卡、第二遍順＝第一次出現的代價（淡入、點陣化、圖片解碼、字型）；兩遍都卡＝每一格都貴
- 首頁、/blog 的 Chrome 警告「woff2 preload 了卻幾秒內沒用到」：**被警告的是上一次建置的字型檔**，來自 **Cloudflare 快取著部署前的首頁 RSC 預取**（`/?_rsc=…`，`cf-cache-status: HIT`、age 比部署還早、裡面的 buildId 跟字型 hash 都是舊的）。
  部署後的清快取對首頁只清 `https://kbs0830.com/` 這個網址（`cloudflare-config.ps1 -Purge`），帶查詢字串的 `/?_rsc=*` 清不到；其他路徑用 prefix 清得到（同日量：都是 MISS）。
  Next 收到舊的預取會丟掉重抓（站內換頁照常、不會整頁重載），影響是多一次往返＋偶爾多下載一個舊字型（只有建置換了字型 hash 時，例如部署 build 快取被清掉從頭 build）。
  `deploymentId` 不能解：它只加 `x-deployment-id` 標頭，Cloudflare 快取 key 不看標頭，反而會讓 client 判定版本不合而整頁重載。
  **同日修好（C20，使用者選「用規則修」）**：Cloudflare 快取規則排除首頁的 `_rsc` 預取（細節在 kbs-integrations parts/03.md）。A21s 第一次造訪 /blog、首頁各 2 次，警告 0（修之前 /blog 連續 4 次每次 2 條）。
  查法：phone-check 的 consoleWarnings 看是哪個 hash；CDP `Network.responseReceived` 看 `_rsc` 回應的 `cf-cache-status`／`age`，`getResponseBody` 找 `"b":"<buildId>"` 跟 `*-s.p.*.woff2`
- 第一次造訪文章頁 1.6 MB 裡 **1.3 MB 是襯線字切片**（`/fonts/serif/*.woff2`，每片 90～108 KB，標題＋小標的字散在 6 片）；選舉地圖 1.1 MB 裡 678 KB 是字。LCP 不受影響（後備字型量過字寬、`swap`），是流量問題。2026-12-04 已改成本站用字小切片（文章頁字型 1354→359 KB，見 kbs-site details.md「全站載入成本」）
- **版面位移的兩個來源（同日修好）**：
  - /blog 0.058：搜尋框 `BlogSearch` 原本 `hidden`、水合後才 `removeAttribute`——A21s 上這一刻在載入後約 1.8 秒，冒出來把整頁往下推（桌機 Playwright 其實也量得到：1280px 0.037、411px 0.059）。改成一開始就渲染、`noscript:hidden`（`@media (scripting: none)`）
  - 選舉地圖 0.025：「年份」列資料到之前是空的（6px → 38px），手機底部抽屜也從 50px 長到 92px。`.elx-chips`、收合的 `.elx-panel` 加 `min-height`
  - 桌機上重現：Playwright 411px＋把資料 JSON 延後 1.5 秒（`page.route`），PerformanceObserver 收 layout-shift 的 `sources`（previousRect／currentRect 看誰長高了）
- 結果檔：`%TEMP%\kbs0830-phone\`（run1＝含截圖、cold1＝第一次造訪、ab-*／ab2-*＝首頁 A/B、sf2＝螢幕 fps）。文章 `content/blog/galaxy-a21s-real-phone-testing.mdx`（2026-11-30 發布）

#### 全站巡一次＋版面掃描（2026-11-30 第二輪，使用者：「再跑一次全部的東西！不要漏掉，介面有問題不好看直接修！要好的UI跟UX」）
- **手機（A21s）全站**：`node scripts/phone-check.mjs --sitemap --quick --axe --shots 8`（171 頁、一頁約 20 秒、約 1 小時；深色 `--dark --shots 3`）。
  `--quick` 不量待機／捲動，只量載入、錯誤、溢出、截圖、UX 檢查（小於 11px 的字、被裁掉的字）；axe 含 WCAG 2.2 `target-size`。
  看截圖：把每頁的 `<slug>-NN.png` 排成一列、幾頁一張總覽（0.3～0.36 倍）先找大問題，再放大看細節；手機上「標題換行」「字太小」這種問題縮圖看不出來，要靠下面的掃描
- **桌機 Chromium 手機寬度掃描**：`node scripts/ui-scan.mjs [--base http://localhost:<port>] [--dark]`，171 頁約 3 分鐘，抓：懸空的「·」（換行後掛行尾／在行首）、
  h1～h4 在詞中間斷行（`Intl.Segmenter` 切詞）、小於 11px 的字、表格／清單／按鈕的一字一行與孤字（`orphans`，2026-12-01）、axe（含 target-size）。修完重跑到「沒有問題」。字型跟 Android 不同，換行位置可能差一點，實機截圖再確認。
  只掃幾頁用 `--paths /a,/b`；**從 Git Bash 跑要先 `export MSYS_NO_PATHCONV=1`**，不然第一個 `/blog/…` 會被轉成 `C:/Program Files/Git/blog/…`（2026-12-01 踩到）。
  `<pre>` 裡的「·」不算懸空（換行是作者寫的；文章示範錯誤寫法的程式碼區塊之前會被誤報）
  看截圖抓不到、這支抓得到的例子（2026-12-01）：文章表格第一欄「長／提／示」、工具頁「臺灣桃園國際機／場」、「放範／例」按鈕；360px 跟 411px 各跑一次（`--width 360`），折行位置不一樣
- **這輪找到、修好的**（測試站 ui-scan 從「4 頁懸空點、27 個標題詞中斷行、5 種小字、6 頁 axe」→ 0）：
  - 雙語大標題「中文 · English」換行時「·」懸空（/ask/private、/airports、/accessibility）→ 27 個頁面標題改 `<DotList>`；班號清單、雷達卡片、About 現況也用它
  - 標題詞中間斷行：工具頁 h1（「東京（成／田）」「一／年」）、文章 h2／h3（17 個）、About 歷程（「智慧商／務系」）→ `<Phrase>`；Phrase 的 KEEP 加「新千歲」「那霸」
  - About 現況「歡迎」半欄放不下（「·」掛行尾）→ 最後一項落單時佔滿兩欄
  - 統計長條標籤 7rem 被截成「A320neo（A2…」→ 手機上標籤吃剩下寬度；雷達「現在收到的航班」手機上換行不截
  - 日幣比價「華南銀行（只有即／期）」→ 括號那段手機上自己一行
  - 手機小於 11px 的小標、「新」、狀態徽章、選單英文 → `text-[11px] sm:text-[10px]`（桌機不變）；分頁計數 9 → 11px
  - axe：程式碼／表格左右捲的區塊鍵盤對焦不到（/developers、METAR 兩張表、文章表格）→ `tabIndex={0}`；/travel 城市、/2026「文章 →」點擊範圍不到 24px → `py-1 -my-1`＋行距 8px
  - 記事搜尋：每打一個字都把 300 KB 全文重新轉小寫、用 split 數次數 → 小寫只算一次、indexOf 數到 10 停（桌機 0.51 → 0.10 ms／次）＋結果 `useDeferredValue`；實機有沒有比較順要部署前後量
- **工具頁的版面位移（A21s 全站掃描才看到）**：8 個工具頁＋雷達作品頁 CLS 0.016～0.081，都是 `ToolNote`（工具下面的說明）被推——工具用 `useSearchParams` 包在 Suspense 裡，
  伺服器只送 320～480px 的空白佔位，水合後換成真的工具（era 實際 726px）。桌機 CPU 快、水合在第一次繪製前做完，量不到；桌機 Playwright 用 CDP `Emulation.setCPUThrottlingRate: 6` 就重現得出來
  （數字跟 A21s 一樣）。修法：fallback 高度改成量到的實際高度（手機／桌機各一個），6 倍降速下 11 頁全部 0（jpy 0.002）
- **部署後在 A21s 上的最後驗證（2026-12-01，e8f77ea＋2efc900 上線後）**：深色全站 171 頁出錯、溢出、console 錯誤、失敗請求、CLS>0.01、axe 全部 0（LCP 中位數 0.79 s、最慢 1.43 s）；
  修過的 11 個工具頁＋雷達作品頁第一次造訪 CLS 都 0（jpy 0.002）；按鈕 23 步淺色、深色都正常；效能 5 頁回訪／第一次造訪 LCP 0.84～1.42 s、CLS 0、捲動 55～59fps。
  最後剩的兩個：/radar/zukan「珍しい」10px → 11px；選舉地圖「裁字」是 1×1 的螢幕閱讀器 caption（誤報，phone-check 改成不算 ≤1px 的元素）
- **E2E 在深夜會失敗的**：`/admin/wall`、`/demo/admin/wall` 22:00～06:00 只留一個很暗的時鐘（防烙印）→ 測試找不到數字格。測試用 `e2e/helpers.ts` 的 `fixTaiwanTime(page, "14:00")`；深夜版面另有 `admin-wall.spec`「看板深夜只留時鐘…時鐘對比夠」（23:00＋axe）。
  暗時鐘原本 opacity-40＝1.74:1（axe 擋），2026-12-01 改 opacity-70＝3.29:1（大字 AA 3:1，65％ 只有 2.96）。
  `tools-travel.spec` 的 `getByText(/舊制/)`、`/約 83%/` 也會比到下方說明段落（strict mode）→ 改找結果那句。`hero-webgpu` 全套平行跑偶爾失敗（GPU 被搶），單獨跑會過

#### 深色模式與按鈕動畫（2026-11-30，使用者：「連黑暗模式跟各個按鈕動畫都要測試」）
- **`--dark`**（phone-check、phone-interact 都有）：只在腳本開的分頁裡讓 `localStorage.theme` 讀起來是 dark＋`prefers-color-scheme: dark`，不改手機存的設定。
  phone-interact 按主題切換鈕時，`setItem("theme")` 也只記在分頁記憶體裡
- **`--axe`**（phone-check）：每頁最後在手機上跑 axe（WCAG 2.1 AA），掃的時候開減少動態效果（C18 的 opacity 0.01 不開會誤報）。
  11/30 結果：深色、淺色 6 頁（首頁、記事、文章、雷達、選舉地圖、作品頁）**對比都 0**；文章頁有 `scrollable-region-focusable`×2——手機寬度下程式碼區塊會左右捲但鍵盤對焦不到
  （桌機放得下所以桌機的 a11y 測試沒抓到）→ `<pre tabIndex={0}>`，`e2e/a11y.spec.ts` 手機段加了這頁（淺色＋深色）
- **`scripts/phone-interact.mjs`**：用真的觸控（CDP `Input.dispatchTouchEvent`）按 23 步——首頁選單開／關、快速跳轉開／點外面關、主題切換（整頁 View Transition 圓形擴散）來回、
  About 分頁（技能、足跡）、技能分類展開、作品篩選選／取消、返回頂端、作品卡進詳細頁、記事的主題／系列展開、搜尋、子頁選單、文章目錄、下一篇、選舉地圖切資料集與底部抽屜。
  每步：狀態有沒有真的變（aria-expanded、`dialog[open]`、`details[open]`、data-theme、網址）、**回應時間**（Event Timing，跟 INP 同一種量法，只回報 ≥16ms）、
  螢幕影格（SurfaceFlinger：最長間隔、>50ms 停頓次數——Chrome 沒變化就不出影格、首頁 Hero 固定 30fps，掉格數不準）、最長的長動畫影格拆成 script／強制重算樣式／沒算到 script 的時間。不按「這篇有幫到你嗎」（會寫進正式站資料）
  - 坑：Playwright 的 `.locator("visible=true")` 在這裡不能當過濾用，改 `.filter({ visible: true })`；About 的技能在沒選到的分頁裡（`hidden="until-found"`＝content-visibility: hidden），要先按分頁
  - 坑：connectOverCDP 的預設 context 沒有 `hasTouch`，`locator.tap()` 會丟錯 → 自己送 touchStart／touchEnd
- **11/30 結果（正式站，淺色 2 輪＋深色 1 輪）**：23 步功能全部正常（淺色、深色一樣）。深色截圖看過：選單、快速跳轉、主題來回、分頁、篩選、記事、文章、選舉地圖都正常。
  | 互動 | 回應 ms | 備註 |
  |---|---|---|
  | 首頁選單開 | 312～344 | 主執行緒沒有長影格、螢幕最長間隔 33ms——慢在「新內容第一次畫出來」（點陣化），不是 JS |
  | 快速跳轉開／關 | 400～656／408～512 | 改了清單（見下），但開關的回應沒有變快 |
  | 主題切換 | 112～240 | 開始擴散前停 184～234ms：Hero 的 MutationObserver `getComputedStyle` 讓整頁在切換那一刻重算樣式（154ms）——換主題本來就要整頁重算，只是提早，沒改 |
  | 記事依主題展開、文章目錄 | 256～280 | 主執行緒 0 長影格，同樣是點陣化 |
  | 作品卡 → 詳細頁 | 72～80 | 換頁時 React 在 View Transition 裡 commit 新頁 229ms＋91ms（最長影格 487～515ms），換頁成本 |
  | 選舉地圖切資料集 | 352～376 | 螢幕最長 818～951ms 沒更新：等資料檔，不是卡 |
  | 其他（分頁、展開、篩選、返回頂端、抽屜、下一篇） | 56～304 | |
- **快速跳轉（改了）**：原本對話框關著時也畫了全部頁面（57～72 個 `<Link>`），每一頁的 HTML 都帶著、每頁都要水合，打開時整串重畫（script 200ms）。
  改成只在打開時才畫、`useDeferredValue` 晚一拍掛上：**每頁 DOM 少約 230 個元素**（文章頁 933 → 702、首頁 3669 → 3438），HTML 不再帶那 60 個連結、載入時少水合。
  **開關的回應沒有變快**：正式站修正前後各 3 次（同一個環境），打開 592／616／656 → 544／624／648ms、最長影格 254～270 → 211～298ms，範圍重疊。
  ⚠️ 一開始拿「正式站舊版」跟「測試站新版」比，得到 520～552ms，那是錯的：比到的是兩個環境（測試站用暫存資料、不經過 Cloudflare）。兩邊首頁 DOM 只差 21 個元素，不是頁面大小造成的；是哪一項讓測試站比較快沒查 (?)。
  **A/B 一定要同一個環境**：都打正式站（部署前後），或都打測試站（同一份資料、只差程式）。
  **剩下的是 `showModal()` 本身**：打開時 script 152ms 裡有 138ms 是強制重算樣式／版面，關掉時 193ms 不在任何 script 裡——模態對話框讓對話框以外整頁變 inert，整頁重算樣式，
  成本跟頁面元素數成正比（首頁 3417 個，其中 SVG 1070 個）。→ 2026-12-01 試了，A21s 上沒變快，見下一節
- 結果檔：`%TEMP%\kbs0830-phone\interact-light-2`、`interact-dark-1`（含 `contact-dark.png` 總覽）、`dark-axe-1`、`light-axe-1`、`qj-prod-*`／`qj-fix-*`（快速跳轉 A/B）

#### 首頁整頁重算樣式（2026-12-01）：桌機砍半，A21s 上沒變快 → 只留主題那條
**結論先講**：兩條路（減 DOM、`content-visibility`）在 A21s 上都沒讓快速跳轉／主題的回應變快。只留「主題擴散時關 transition」（動畫比較順）跟 A1 估計高度的修正。
- **先用元素數量找問題，不要先看毫秒**：Chrome trace 的 `UpdateLayoutTree` 有 `args.elementCount`（這次重算了幾個元素），同一版本每次都一樣；
  桌機毫秒會漂 2～5 倍（別的 session 在 build）。Playwright 390px、`Tracing.start`（`devtools.timeline`）→ 真的點按鈕 → 取最大那筆。候選改法先 `page.addStyleTag` 注入比元素數。
  ⚠️ **但元素數（跟桌機毫秒）預測不了 A21s**，見下面。最後一定要上手機
- **誰在重算**：每個頂層區塊數「真的有算樣式」的元素（跳過 `display:none`、`!el.checkVisibility({ contentVisibilityAuto: true })` 的子樹）：3438 個裡約 500 個（trace 的 1008 含偽元素）
  - **熱力圖 800 個 SVG 節點不在裡面**（沒選到的分頁＝`hidden="until-found"`＝content-visibility: hidden）。整個拿掉重算數不變 → 減 DOM 對這件事沒用，沒動
  - About 224 個（A1 有 cv-auto，但緊接首屏、落在預先算的範圍，頁頂時跳不掉）；收起的頁首選單（`Collapse` 只是 0fr＋透明＋inert）約 230 個；最新文章／聯絡／頁尾約 150 個
- **試過的 `content-visibility`**：`Collapse` 收起時內容 `content-visibility: hidden`（`transition-[content-visibility] duration-300 transition-discrete` 只寫在收起狀態，收起動畫照常）、
  About 分頁區再一層 `cv-auto`、最新文章／聯絡／頁尾 `cv-auto`。桌機元素數：打開快速跳轉 1008 → 428、關掉 1295 → 715、切主題 993 → 413。畫面逐張比對、錨點、reveal、Ctrl+F 都正常
- **A21s 實機（`test-server.js` 同一份資料開好幾台，`phone-interact --only 首頁選單,快速跳轉,主題切換` 交錯各 3 次，回應 ms）**：
  | 版本 | 選單收起 | 快速跳轉開 | 快速跳轉關 | 主題換過去 | 首頁 LCP |
  |---|---|---|---|---|---|
  | A 基準（A1 的 About＋作品 cv），4 組 | 472～576 | 440～584 | 720～1056 | 544～672 | 1376～1564 |
  | B 全部 cv＋Collapse，2 組 | 648～776 | 488～576 | 824～1192 | 616～816 | |
  | B2 全部 cv、不改 Collapse，1 組 | 616～752 | 504～616 | 792～912 | 616～744 | |
  | B4 連 A1 都拿掉（完全沒 cv），1 組 | **360～376** | 432～464 | 712～896 | 496～520 | **1788～1808** |
  | 最終＝A＋主題關 transition，3 組 | 472～512 | 440～488 | 712～968 | 528～616 | 1376 |
  - cv 加越多，腳本裡的強制重算越少（快速跳轉開 135～182 → 65～89ms），但 LoAF 裡「沒算到 script 的時間」多更多（約 150 → 258～314ms），回應不變或變慢；選單收起不經過 showModal 也慢 200ms。
    多出來的是什麼沒查到 (?)（手機上錄 trace 要先 `page.bringToFront()`，這次沒帶到前景，開啟那一下沒錄到）
  - 完全不用 cv：選單收起快 110ms，但 LCP 慢 400ms（載入時要排版整頁）→ A1 留著
- **主題切換 19 次重算 → 3 次（留下）**：中間那十幾次是 84 個 `transition-colors` 元素各自換色 150～300ms、每格重算 296 個元素、新畫面（View Transition 的 new 是即時的）每格重新點陣化。
  `html[data-theme-vt] * { transition: none !important }`；拿掉屬性那次跟結束時的整頁重算是同一次（量過）。A21s 三組都一樣：擴散期間螢幕最長間隔 167～200 → 133～150ms；回應時間沒有可重現的差別
- **`--cv-h` 是內容高度、不含 padding（留下）**：`contain-intrinsic-size` 只管內容框。A1 照整塊高度填，About／作品多估 160／128px，剛載入頁高多 130px
- **E2E 抓到兩個本來就沒在測東西的測試（修了）**：`air-travel-stats`、`kaohsiung-accidents` 用 `getByRole("link", { name, exact: true })` 找 /tools 的卡片，
  其實對到收起選單裡的全站目錄（卡片名稱後面還有英文、說明；收起的選單 inert＋透明，Playwright 照樣算「看得到」）。改成 `main` 裡 `name: /^…/`
- ⚠️ **A/B 的基準版不要開成沒有 session 的 worktree**：`.claude/worktrees/cv-base-tmp` 半小時就被清掉，測試站 JS／字型全部 500。改在自己的 worktree：
  `git checkout <基準> -- src/` → `test-server.js start` → `git checkout HEAD -- src/`，再 build 改動版（各自的 `.next-test-<port>` 互不影響）。好幾個變體一起量比一次只比兩個省事
- Git Bash 跑 `phone-check.mjs --paths /` 會被轉成 `C:/Program Files/Git/`：前面加 `MSYS_NO_PATHCONV=1`
- 結果檔：`%TEMP%\kbs0830-phone\cv-ab-2`～`cv-ab-5`、`cv-pc-*`、`cv-pc5-*`。部落格草稿 slug：`content-visibility-style-recalc`

### 桌機實機檢查（2026-12-01）：`node scripts/desktop-check.mjs`、`node scripts/desktop-interact.mjs`

使用者：「手機都可以跑測試了，電腦是不是也可以跑同一套東西？就跟手機一樣跑本地端測試！」——A21s 那一套原封不動搬到桌機：裝置換成這台裝的 **Chrome＋RTX 3070**（不是 Playwright 內建的 Chromium）、桌機寬度、滑鼠鍵盤。
E2E 測的是「功能對不對」；這套量的是「每一頁實際的體驗」（LCP／CLS／掉格／hover／對焦框），而且有手機測不到的東西（見下面「第一次跑就抓到的」）。文章（草稿）：`desktop-real-chrome-testing`。

**檔案怎麼分**（2026-12-01 起手機、桌機共用同一份檢查內容，改一處兩邊都生效）：
| 檔案 | 內容 |
|---|---|
| `scripts/lib/page-check.mjs` | 逐頁檢查的本體（原本整段在 phone-check.mjs）：`checkPage`、頁面端的量測函式、`line`／`summaryTable`、共用參數 `readPageOptions` |
| `scripts/lib/interact.mjs` | 按鈕檢查的本體：步驟清單（`on: "touch"`＝只有手機版面有、`on: "desktop"`＝只有桌機做、沒寫＝兩邊都做）、`runInteract`、輸出 |
| `scripts/lib/desktop.mjs` | 桌機的裝置層：開系統 Chrome、螢幕影格（trace）、滑鼠鍵盤、`--cpu` 降速 |
| `scripts/lib/android.mjs` | 手機的裝置層（沒變）；部署鎖搬到 `lib/deploy-lock.mjs`，命令列參數 `lib/cli.mjs` |
| `phone-check.mjs`／`phone-interact.mjs`／`desktop-check.mjs`／`desktop-interact.mjs` | 進入點：只剩「這種裝置怎麼接」＋組一個 target 交給 lib |
| `scripts/serif-fallback-check.mjs` | 襯線標題的後備字型準不準（見下面「後備字型」） |
- 裝置的差別都收在 target 裡（`PageTarget`／`InteractTarget`，型別寫在兩支 lib 開頭）：`newTab`、`frames`（螢幕影格）、`gesture`（touch／mouse）、`input`、`minFontPx`（手機 11、桌機 10）、`beforeLoad`（桌機的 CPU 降速）。要接新的裝置（例：A14）就再寫一個 target
- 頁面端的函式（`instrument`、`uxChecks`、`snapshot`…）是 `page.evaluate` 整段送過去的，**不能用到檔案裡其他東西**；搬家時逐字比對過（只多了小字門檻的參數）
- 單元測試：`scripts/lib/interact.test.ts`（**手機要跑的 23 步、順序、哪一頁，跟搬家前一模一樣**；手機那一行輸出的格式也釘住）、`scripts/lib/desktop.test.ts`（影格計算 12 條）。`vitest run scripts/lib`
- ⚠️ 幫桌機加步驟時記得標 `on: "desktop"`，不然手機也會去按（測試會擋）

**用法**（PowerShell；Git Bash 會把 `/` 開頭的參數改掉）：
```powershell
node scripts/desktop-check.mjs                                             # 正式站 6 頁（含 /?hero=webgpu）：載入、待機、捲動兩遍、截圖
node scripts/desktop-check.mjs --sitemap --quick --axe --shots 4 --cpu 4   # 全站巡一次（淺色、1366×768、CPU 放慢 4 倍），約 45 分鐘
node scripts/desktop-check.mjs --sitemap --quick --axe --shots 3 --dark --size 1920x1080 --profile "$env:TEMP\kbs0830-desktop\chrome-profile-2"   # 深色、大螢幕，約 30 分鐘
node scripts/desktop-interact.mjs [--dark] [--cpu 4] [--only hover,Tab]    # 48 步：手機那 23 步（少底部抽屜 2 步）＋桌機才有的 27 步
node scripts/ui-scan.mjs --width 1366                                      # 桌機寬度的版面掃描（768 以上當桌機：沒有觸控、DPR 1、小字門檻 10px）
node scripts/test-server.js start; node scripts/desktop-check.mjs --base http://localhost:<port> --paths /blog/xxx   # 還沒部署的版本
```
輸出在 `%TEMP%\kbs0830-desktop\<時間>\`（interact 是 `interact-<時間>`）：截圖、`results.json`、`summary.md`。
- **預設 headless**：沒有視窗、不搶滑鼠（CDP 的滑鼠事件不會動到真的游標），使用者在用電腦也不互相干擾；`--headed` 才開視窗。headless 的 vsync 是計時器模擬的，這台量到約 **102～109fps**（螢幕是 120Hz）
- **獨立的 Chrome 設定檔** `%TEMP%\kbs0830-desktop\chrome-profile`，每次沿用＝「回訪」（有快取＋service worker），`--cold` 才是第一次造訪。**一個設定檔同時只能給一個 Chrome 用**：兩輪要同時跑，其中一輪加 `--profile <別的資料夾>`（沒加會直接報「設定檔正被另一個 Chrome 用著」）
- **這台同時是正式站**：預設把自己跟 Chrome 降成 BelowNormal（`--priority normal` 可以關）、打正式站（含 `localhost:3000`）遇到部署鎖會等、量到一半開始部署會重量那一頁——跟手機同一套
- **`--cpu N`**：CDP `Emulation.setCPUThrottlingRate`，只放慢主執行緒。這台不放慢的數字好看到沒有參考價值（LCP 中位數 340ms）；4 倍大約是便宜筆電。水合晚到造成的 CLS、按下去的回應時間要放慢才看得出來
- **視窗高度會影響 CLS 量不量得到**：位移只算「當下在畫面裡」的部分。工具載入後把下面的說明往下推，768 高的視窗那段說明本來就在畫面外＝0，1080 高就看得到＝0.1。**兩種大小都要跑**（1366×768 是 Tailwind 的 xl 版面、1920×1080 是 2xl）
- **螢幕影格**＝手機讀 SurfaceFlinger 的那個數字，桌機改成錄一段 trace（分類 `disabled-by-default-devtools.timeline.frame`）讀 `PipelineReporter`：Chrome 合成器對每一格 vsync 的結算
  （畫出來／該畫沒畫到／本來就沒東西要更新，DevTools Performance 的 Frames 那一列讀的是同一批）。同一格通常有兩筆（主執行緒那份＋合成器 fork 的），有一筆畫出來就算畫出來；
  **掉格＝Chrome 自己判定會影響順暢度的格數**，比手機那邊「間隔超過 1.5 個 vsync」準。trace 是整個瀏覽器的：開始錄時在頁面裡打一個 `performance.mark`，用它的 pid 認出這一頁的 renderer
- **全新設定檔的第一次會掉格**（首頁第一遍捲動掉 40 格、最長 120ms，第二次跑就是 0～1 格）：GPU 的 shader 快取、字型、圖片都是空的。量捲動順不順同一頁跑兩次（`--paths /,/`），看第二次
- Hero 在桌機是 three.js 的 WebGL 版（`AUTO_WEBGPU = false`），**照螢幕更新率畫**（待機每秒 102 次，120Hz 螢幕就是 120）、rAF 每秒花約 58ms；手機的 Canvas 2D 版上限 30。要不要限制在 60 還沒決定（使用者的決定）。
  量法：`heroGpuCounter` 包住 WebGL 的 draw call 跟 WebGPU 的 `getCurrentTexture`，用 `document.timeline.currentTime` 去重成「有畫到 Hero 的影格數」

**桌機才有的步驟（desktop-interact）**：Hero 名字滑鼠解碼（先掛 MutationObserver 再移滑鼠）、Hero 背景跟滑鼠（2 秒內至少畫 40 格）、鍵盤 `?`／`Ctrl+K`＋打字＋`Esc`／`1`／`3`、導覽列連結、
**hover 有沒有回饋**（16 個元素）、**Tab 走 15 個元素都看得到對焦框**。
- hover 的判斷：滑鼠移上去前後，把元素連同子元素、`::before`／`::after` 的 26 個樣式屬性串成指紋，一樣＝沒有回饋。回饋常做在外層（作品卡的連結是蓋滿整張卡的透明層，變色的是外面的 `.group`），
  所以先往上找到「面積不超過 2.5 倍」的外層再比——不這樣做作品卡會誤報
- Tab 的判斷：每按一次等捲動停下來再看（全站平滑捲動，焦點移到畫面外的元素時瀏覽器會自己捲過去，馬上看會誤判成「焦點跑到畫面外」）；對焦框＝`outline` 有寬度或有 `box-shadow`

**第一次跑就抓到的（2026-12-01，都修好了；手機量不到的會寫原因）**：
- 淺色全站 192 頁（1366×768、CPU 4 倍）：錯誤、溢出 0；LCP 中位數 660ms、最慢 1960ms（選舉地圖）。深色全站（1920×1080）：LCP 中位數 340ms；對比全部通過
- **每一篇文章（60 篇）載入後內文被往下推 58px，CLS 0.009～0.011**：`PostTranslate`（瀏覽器內建翻譯的按鈕）水合後才知道支不支援、支援才 render。
  同一天 A21s 的深色全站也撞到同一個問題，數字是 **0.247**（手機上那一排晚 2.5 秒才出現，被推的內文佔滿整個畫面），由那個 session 先修掉：
  7a69fe1，`SiteDocument` 的 inline script 在第一次繪製前設 `<html data-translator>`、那一排照常 SSR、CSS 決定顯不顯示（紀錄在 kbs-site `details.md`）。
  **同一個問題，桌機 0.01、手機 0.25**：桌機螢幕大，被推的只佔畫面一小塊，單看數字會以為沒事。線索是「每一頁都有一個一模一樣的小數字」——那不是雜訊，是同一個東西每頁都在推。
  修完在測試站量 68 篇（含英文版）：64 篇 0、4 篇 0.001
- **標題在網頁字型換上時重新斷行**（`/blog/kaohsiung-traffic-accidents-bad-coordinates` 3 行 → 2 行，整頁往上跳 41px，CLS 0.12）：見下面「後備字型」。
  Android 沒有 Times New Roman／Georgia，那幾條 @font-face 不生效、直接用系統的襯線字，所以手機上應該不會發生（照字型清單推的，沒在 A21s 上另外量標題行數 (?)）
- **工具載入後把下面的說明往下推**（1920×1080：高雄事故地圖 0.103、選舉地圖 0.059、日幣比價 0.023）：載入中的佔位比載入後矮很多（事故地圖 520px → 2707px）。
  768 高的視窗跟手機，那段說明本來就在畫面外。修法：佔位改成量到的實際高度（`LoadingBlock` 加 `className` 可以給手機／桌機不同高度；選舉地圖用 `.elx[data-loading]`，只在載入中留高度）。修完 0／0.003／0.001
- **滑鼠移上去沒有回饋**：選單鈕（三條線，旁邊的搜尋鈕、主題鈕都有）、選舉地圖的切換鈕。手機沒有 hover
- **點擊範圍太小**（axe `target-size`）：作品卡右上角的 GitHub 圖示 16×16，只有桌機顯示（`hidden sm:block`）→ `p-1` 撐成 24×24，圖示位置不變
- **小於 10px 的字**：About 分頁上的數字、`/radar/zukan` 的「珍しい」是 `sm:text-[9px]` → 10px（手機本來就是 11px）
- 桌機寬度的版面掃描（1366、1920，201 頁）：只有 1 個——文章內文的「相關 · Related（AI）」剛好在「·」後面換行 → 文章裡改成不換行空白（U+00A0）
- 沒修、記下來的：首頁 console 有 three.js 的警告「THREE.Clock … deprecated」（R3F 內部用的，等套件更新）；`/flights` 資料到了之後有 0.006 的小位移

**點作品卡進詳細頁，畫面停 0.4～0.6 秒才開始動畫——不是卡，是 React 在等字型**：`<ViewTransition>` commit 新頁之後，如果 `document.fonts` 還在載（新頁的標題用到還沒下載的襯線字切片）、
或有還沒載好的圖，React 會等它們，**最多 500ms**，這段時間畫面是舊頁的快照、不更新（trace 上看到掉 55～97 格、長影格裡 500ms「不在任何 script 裡」＋一個 `setTimeout`）。
A21s 量到的 487～515ms 是同一件事。正式站點下去之後的時間軸（2026-12-01 量）：RSC 634ms → startViewTransition → 5 個切片 220～349ms → 動畫開始，共約 1.06 秒；測試站（不經過 Cloudflare）那一格只有 201ms。
要縮短得讓字型先到（例：滑鼠移到作品卡上就預載那一頁標題要的切片），還沒做，記在後台待辦。

#### 後備字型的校準（`scripts/serif-fallback-check.mjs`）

標題的 Noto Serif JP 是非同步載入的切片，到之前用 `globals.css` 的 `"Noto Serif JP Web Fallback"`。原本只有一條 `@font-face`（Times New Roman 整體放大 121.11%，next/font 自動算的）——
那個數字是照小寫字母配的：**大寫寬 15%、數字寬 12%、空格寬 17%、破折號寬 37%**，漢字跟全形標點兩邊本來就一樣寬（1em）。標題裡有「RTX 3070 8GB」這種字，兩種字型的總寬就差到 5～12%，剛好卡在換行邊界的標題在字型換上時行數就變了。
- 現在是 7 條同名的 `@font-face`，照 `unicode-range` 分段各自 `size-adjust`：**字母用 Georgia**（小寫 110.63%、大寫 103.24%），**數字跟標點用 Times New Roman**（數字 108.22%、空格 103.25%、`. ,` 130%、`/ : ;` 122%、`— ! ? " “ ”` 88.1%）
- 為什麼字母換成 Georgia：同一類裡每個字母需要的比例差多少——Times New Roman 小寫 5.4%、Georgia 2.7%（Georgia 的字母比例本來就比較像 Noto Serif JP 的英文字），純英文標題的誤差少一半。
  為什麼數字不用 Georgia：Georgia 的數字是舊體、每個寬度不同；Times New Roman 10 個數字比例完全一樣（108.22%）。比過這台有的 10 種襯線字（Cambria 最準但 Mac／iOS 沒有）
- 為什麼不一個字母一個比例：寬度會更準，但後備字型裡每個字母大小都不一樣，字型還沒到的那零點幾秒看起來忽大忽小。照類別分（同一類同一個大小）是取捨
- `ascent-override`／`descent-override`＝115.10%／28.61% ÷ size-adjust，每一條的基線、行高才會跟 Noto Serif JP 一樣
- **有 U+20（空格）的那一條會被當成這一行的「主要字型」**：中英文之間瀏覽器自動加的間距（`text-autospace`，1/8 em）照它的大小算。原本整條 121% → 每個中英交界多 0.026em；現在空格那條是 103.25%
- 實測（全站 672 段襯線文字）：寬度差超過 1% 的 **205 段 → 20 段**，p90 2.81% → 0.46%，最大 11.94% → 3.32%。剩下的是相鄰全形標點的擠壓（「：「」「」，」，Noto Serif JP 會擠、系統明體不會），換英數字的後備修不了。
  100 個文章／作品頁標題 × 5 種寬度，字型換上時行數會變的 3 個 → 2 個（剩下的總寬跟欄寬只差 2px，怎麼校準都會翻）
- 重跑：`node scripts/serif-fallback-check.mjs`（現在差多少）、`--titles`（哪些標題行數會變）、`--suggest`（每一類字需要的 size-adjust）、`--css <檔案>`（候選的 @font-face 先量再部署）。換標題字型、改字重、改那幾條 @font-face 之後跑
- 量單一個字的寬度要一個字一個 span 量：連續 10 個全形標點會被 `text-spacing-trim` 擠成一半寬；夾在兩個漢字中間量又會多算 `text-autospace` 的間距（兩種都踩過）

**手機那條路**：`phone-check.mjs`／`phone-interact.mjs` 改成引用 lib（2976fa5）之後，12/01 晚上在 A21s 上實跑過：`phone-check --paths /,/blog`（不加 --quick，走過待機取樣、兩遍觸控捲動、SurfaceFlinger、adb 截圖、chrome://gpu）正常、首頁 LCP 1.6 秒、捲動 58fps，跟改之前同一個量級；`phone-interact --only 選單,主題` 7 步全過。之後改檢查內容只改 lib，手機、桌機一起生效。

- 文章（草稿，2026-12-02，待核准）：`e2e-faster-sampling-nightly-full`（build 快取、--changed、抽樣＋每晚全掃、動畫 finished 的坑）

### iPhone 實機檢查（2026-12-08）：`node scripts/iphone-check.mjs`

BrowserStack Automate Mobile（GitHub 學生包，**1 個平行**）上的真 iPhone Safari。補 A21s（只有 Android Chrome）跟 Playwright WebKit（桌機 WebKit，判斷不了 iOS Safari 實際支援什麼）量不到的。
金鑰在正式站資料夾 `.env.local` 的 `BROWSERSTACK_USERNAME`／`BROWSERSTACK_ACCESS_KEY`（腳本從 worktree 往上找，不印出）。session、build 名稱是 `site-check <時間>`，不放本名。只打 `kbs0830.com`／子網域（BrowserStack 連不到桌機 localhost）。

```
node scripts/iphone-check.mjs                                   # 5 頁：/、/tools、/tools/jpy、/tools/election-map、一篇文章（約 1.5～2 分鐘 session）
node scripts/iphone-check.mjs --axe --idle --shots 2            # ＋axe、待機 fps、每頁 2 張截圖（5 頁約 3.5～4 分鐘）
node scripts/iphone-check.mjs --device "iPhone 15" --os 17      # 換機型／iOS 版本（預設 iPhone 17／26）
node scripts/iphone-check.mjs --list-devices                    # 可用機型（REST API，不開 session、不算分鐘）
node scripts/iphone-check.mjs --dark                            # 深色（先在 /robots.txt 寫 localStorage.theme，不是 emulateMedia）
```
參數跟 `phone-check.mjs` 對齊（`--base`、`--paths`、`--shots`、`--sitemap`、`--out`、`--as-visitor`、`--axe`）；多 `--device`、`--os`、`--idle`、`--max-minutes`（預設 12，保險逾時會關 session）。Git Bash 的 `--paths /…` 要加 `MSYS_NO_PATHCONV=1`。
輸出：`--out`（預設 `<暫存資料夾>/kbs0830-iphone/<時間>`）的截圖、`results.json`、`summary.md`（每頁 LCP／FCP／溢出／console／axe／小字、iOS Safari 功能支援表、BrowserStack 用了幾秒）。

**每次跑完確認 session 結束**：腳本最後會查 REST API 印「session 用了 N 秒、狀態、執行中的平行 session」（要是 0）。session 一直開著就一直在計分鐘；被 taskkill 砍掉的話 BrowserStack 約 90 秒閒置後自己關。

**連線寫法與限制（2026-12-08 實測，官方文件頁沒寫，是試出來的）**
- `webkit.connect("wss://cdp.browserstack.com/playwright?caps=<JSON>")`，caps 平面 camelCase：`browser:"safari"`、`realMobile:true`、`deviceName:"iPhone 17"`、`osVersion:"26"`、`projectName`／`buildName`／`sessionName`，帳密要 `userName`／`accessKey` **加上** `browserstack.username`／`browserstack.accessKey` 各放一份（只放前兩個連線 1 秒就被關，錯誤是 `Target page, context or browser has been closed`）。
- 連上要 20～25 秒（配真機）。**只有 1 個 context、1 個分頁**（`Only one browser tab is allowed`），關掉就開不出新的 → 整輪共用同一個分頁，`checkPage` 的 `close()` 改成「拿掉監聽器、回 about:blank」。
- **沒有 CDP**（沒有 `newCDPSession`、沒有觸控捲動手勢、沒有 trace）→ 沒有捲動 fps；**`addInitScript` 不能用**（會讓之後的指令全壞）、**`emulateMedia` 不能用**（`Unsupported Playwright command on iOS`）→ 觀察器改在載入後裝（LCP、paint 有 buffered）、深色與不計入統計靠先寫 localStorage、axe 前把整頁捲過一遍讓淡入播完（不能開減少動態效果）。
- **`evaluate` 的陷阱**：帶參數的函式，參數會被丟掉；字串運算式回傳物件變 `null`、回傳 Promise 變 `{}`；只有「沒有參數的箭頭函式（可以 async）」正常。→ `lib/page-check.mjs` 的 `bake(fn, arg)` 把參數寫進箭頭函式本體。
- **axe**：`@axe-core/playwright` 會另開空白分頁而失敗 → 自己把 `axe-core` 原始碼塞進頁面再 `axe.run`（`axeRemote`）。⚠️ 第一版回傳 `{}` 被當成「0 個違規」——**axe 回「0」之前要確認 `passes > 0`**，不然是沒跑。
- **閒置 90 秒 session 會被踢**：部署中等待（`waitForDeploy`）時 session 就是這樣死的（空轉 9 分鐘）。現在連線前先等部署；跑到一半才部署，每 30 秒送一個最小指令保活。
- Safari 沒有的觀察器：`layout-shift`（CLS 量不到，表格顯示 —，不是 0）、`long-animation-frame`；LCP 在 iOS 26 有（17 版沒測）。`console` 會多一則 BrowserStack evaluate 觸發的 Trusted Types report-only（`[Report Only] This requires a TrustedScriptURL`），腳本濾掉了。
- 打正式站時 `/api/web-vitals` 一樣回 204（`openTab`），不計入統計；本人旗標 `kbs-not-me` 在 `/robots.txt`（純文字、不被統計）先寫好。

**2026-12-08 第一次實測（iPhone 17、iOS 26.2～26.6 Safari，正式站）**：`/`、`/tools`、`/tools/jpy`、`/tools/election-map`、`/blog/task-scheduler-72-hours`
橫向溢出全 0、console 錯誤／例外／失敗請求全 0、小字 0、待機 60fps（p95 17ms）、LCP 160～850ms（FCP 一樣量級）；axe 只有首頁（`/` 跟 `/en`）`color-contrast`×21（前景 #f8f8f6 對 #fafaf8＝1.01，目標是作品卡的 `h3[vt-name=…]`；同一輪的截圖字很清楚 → 疑似淡入中途被掃到，**沒查清楚 (?)**）。
功能偵測（真機 Safari 26.x）：`Temporal` ✗（iOS 17.5.1 也是 ✗）、View Transitions ✓、`:has()` ✓、WebGPU API ✓（adapter 拿得到）、scroll-driven animation ✓、`@starting-style` ✓、popover ✓、`interpolate-size` ✗、`requestIdleCallback` ✗、`scheduler.yield` ✗、`navigator.vibrate` ✗。
用掉的 BrowserStack：連同除錯共約 45 分鐘（23 個 session）；正常一輪 5 頁含 axe、待機約 4 分鐘。
- 文章（草稿，2026-12-08，待核准）：`playwright-real-iphone-safari-browserstack`

### 觸控範圍量測（2026-12-10）：`node scripts/touch-target-check.mjs`

axe 的 `target-size` 只檢查 **24px**（WCAG 2.2 AA），站內規格是 **44px**（見 kbs-site `details.md`「觸控範圍規格」），44px 靠這支量：390×844 手機模擬逐頁數「獨立的可點目標框 < 44×44」（含 `::before`／`::after` 擴出去的範圍、勾選框量外層 label、句子裡的連結不算）、文字輸入框 < 16px、有文字的元素 < 12px、頁面高度（幾個螢幕）。
- `MSYS_NO_PATHCONV=1 node scripts/touch-target-check.mjs --base http://localhost:3200 --paths /,/tools --out r.json`（Git Bash 會把 `/…` 改寫成 `C:/Program Files/Git/…`；`--paths-file` 一行一個路徑）；`--width 1280` 量桌機（看小字）；`--dark`
- 改前打正式站、改後打測試站，各跑一次比對。測試站沒有即時資料，雷達／統計／天氣頁的螢幕數不能跟正式站比
- 2026-12-10 實測（45 頁，390px）：獨立目標 < 44px **442 → 13**（剩 6 個語言碼：390px 頂端列放不下三個 44px；3 個 `/flights` 連結：換行後行距太小；4 個凍結頁）；桌機 1280px 小字 < 12px **644 → 0**；手機輸入框 < 16px、小字 < 12px 改前就是 0（2026-12-03 全域規則）。文章草稿 `touch-targets-44px`
- 同一次發現 `ui-scan.mjs --only axe` 的 `/colophon` target-size 違規（兩個連結換行後框互相蓋住）改前就有，`gap-y-7` 修掉；footer.spec 360／320px 上限 150 → 160（頁尾第三列 32 → 44px）

### 手機落地頁效能量測（2026-12-02）：`node scripts/perf-landing.mjs`

使用者：「我感覺他們都是靠手機版進來的」——Search Console 曝光手機 421、桌機 218，12/02 又新增一堆旅行工具頁。A21s 使用者在外面不能開，先用桌機 Chrome 模擬低階手機。
- 做法：系統 Chrome、390×844、DPR 2、觸控、**CPU 降 4 倍**，每頁新開 context（沒快取）跑 N 次取中位數：LCP（＋元素）、CLS、INP（點 `main` 裡第一個按鈕／summary／tab 後的最大互動時間）、JS 傳輸大小。
  `node scripts/perf-landing.mjs --base http://localhost:<port> --paths /a,/b --runs 5 [--cpu 4] [--json 檔]`（Git Bash 要 `MSYS_NO_PATHCONV=1`）。擋掉 `/api/web-vitals` 回報。
- 頁面清單＝`data/search-console.json` 曝光前 10＋12/02 新頁代表（約 20 頁）。
- **測試站不等於正式站**：測試站用暫存資料、沒設定自家雷達 → `/flights` 的 `RadarStatus` 載入後整塊收掉，量到 CLS 0.103；正式站同頁 0.012。**量到的位移要在正式站（唯讀）複驗再修**。
- 12/02 基準線（測試站，390 寬、CPU 4×、5 次中位數）：LCP 556～1556ms（全部 < 2.5s）、INP 0～80ms（全部 < 200ms）、JS 傳輸 204～280KB；超標的只有 CLS：`/tools/jpy` 0.153（正式站同樣 0.153）、`/flights` 0.103（測試站假象，見上）。
  | 頁面 | LCP ms | CLS | INP ms | JS KB |
  |---|---|---|---|---|
  | `/` | 1068 | 0 | 56 | 256 |
  | `/tools/fukuoka-weather` | 908 | 0 | 64 | 209 |
  | `/tools/japan-tax` | 604 | 0 | 32 | 224 |
  | `/hotels` | 824 | 0 | 0 | 204 |
  | `/airports` | 1280 | 0 | 24 | 221 |
  | `/flights` | 644 | 0.103（測試站假象；正式站 0.012） | 40 | 280 |
  | `/tools/airport-distance/tpe-nrt`／`tpe-ngo`／`tpe-cts` | 632／652／1456 | 0 | 48／32／80 | 209 |
  | `/blog/tunnel-down-four-days` | 1556 | 0 | 48 | 226 |
  | `/tools/jpy` | 1708 | **0.153 → 修後 0** | 40 | 230 |
  | `/tools/kanji-jp` | 928 | 0 | 24 | 237 |
  | `/airports/khh` | 688 | 0 | 40 | 209 |
  | `/tools/tax-free`／`japan-entry` | 700／692 | 0.005／0 | 40／48 | 229／211 |
  | `/tools/airport-to-city/fuk`、`/tools/direct-flights-japan/khh`、`/tools/sapporo-weather/12` | 620／556／628 | 0 | 56 | 209 |
  | `/ja/tools/japan-tax`、`/tools/rent-cost` | 692／556 | 0 | 32／24 | 220／227 |
- **日幣頁 CLS 0.153 的原因與修法**：12/02 新增的 `JpyQuickTable`（常用金額對照表）在牌價到達後才插到「要換的台幣」欄位上方，把整個工具往下推 905px（手機）／810～830px（桌機）。
  頁面總高度沒變（Suspense 佔位 1602px 夠高），所以只看總高度、或只看下方說明段落位置都量不出來——**要看 PerformanceObserver 的 `sources`＋`requestAnimationFrame` 逐格記幾個地標元素的 top**。
  修法：`JpyExchange` 載入中（`data === null`）在最上面放同高度的空 div（`h-[905px] sm:h-[820px]`）。測試站 5 次中位數：zh 0.153→0、ja 0.137→0、en 0。
  通則：**新增「資料到了才出現」的區塊時，在它前面先佔位同高度**，不要只調整外層 min-h。
- LCP 元素都是 h1 下方的介紹 `<p>`（SSR 內容），不等即時資料；全部在 1.7 秒內，沒有需要修的。
- 部落格草稿（2026-12-03）：`turbopack-build-cache-measured`（build 快取實測：冷 103 秒→熱 51～78 秒、靜態頁 38～45 秒不變、跨 worktree 共用反而慢；數字出自 `claude/build-cache-test-640078` 分支，合併後才在本檔）。
