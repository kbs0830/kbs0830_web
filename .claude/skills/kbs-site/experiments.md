# kbs-site：新技術實驗與載入成本紀錄（歷史）

> 從 `details.md` 搬出來（2026-12-13），內容原樣；**平常不用讀**，要查實驗數據或當初怎麼量的才讀。仍有效的規則已抽到 `details.md` 的「新技術實驗的結論」。

### Next 16.4 實驗功能：Rust 版 React Compiler、inlineCss（2026-11-30）

使用者：「還有新的技術可以測試嗎?」→「三個都測」。量完上線兩個、一個不上線：

- **`experimental.turbopackRustReactCompiler`（上線）**：React Compiler 在 Turbopack 裡用 Rust 跑，不經過 Babel，
  `babel-plugin-react-compiler` 從 devDependencies 拿掉（pnpm 還是會當 next 的選用 peer 留著）。Turbopack 跑 Babel／PostCSS 用同一個
  Node 子程序池（11-29 部署就是那裡的 postcss 逾時），React Compiler 不再佔用它。編譯 22.6 → 19.9 秒、頁面 JS 一樣、E2E 全過
- **`experimental.inlineCss`（上線）**：CSS 內嵌進 HTML。量法：`perf-measure` 腳本（Playwright＋CDP 降速：RTT 150ms、1.6Mbps、CPU ×4，
  390px 手機視窗，每頁 5 次、每次新的 context 取中位數；回訪模式＝先開過另一頁再整頁載入）。第一次來：首頁 FCP 1628 → 904ms、
  LCP 1944 → 1128ms，/blog 1404 → 896、/tools/jpy 1164 → 668、/colophon 1396 → 1028ms；回訪也沒變慢（首頁 FCP 788 → 136ms）。
  代價：HTML（gzip）首頁 87 → 144、/blog 36 → 94、/tools/jpy 16 → 74、/colophon 48 → 123 KB——Next 的已知限制，第一次載入 CSS 在 `<style>`
  跟 RSC payload 各一份；站內換頁到預先產生的頁面照舊用 `<link>`。`e2e/perf-budget.spec.ts` 的 html 預算跟著調大（有寫理由）。
  上線後看 `/stats` 的 Web Vitals（真實訪客）前後比較，變差就拿掉
- **`experimental.turbopackPluginRuntimeStrategy: 'workerThreads'`（不能用）**：Node 24.13.1 以後有 worker thread 結束時的 bug，Next 會自動退回 child processes；
  `forceWorkerThreads` 可能讓程序直接中止
- **TS 7.1 beta＋typescript-eslint 的 tsgo 後端（不上線）**：要開型別感知 lint（`projectService`）才會用到，這個專案沒開。
  暫時開來量：一般 lint 11.7 秒、型別感知傳統後端 24.1 秒、tsgo 後端 20.0 秒，兩邊找到的問題一樣（88 個；2026-11-30 已修完、規則常駐，見 eslint.config.mjs 跟 CLAUDE.md「型別感知 lint」）。
  tsc 7.1 beta 跟 7.0.2 一樣快（1.0 秒）。只寫 `TYPESCRIPT_ESLINT_EXPERIMENTAL_BACKEND=tsgo` 環境變數、沒開 projectService 時會默默用傳統後端；
  要確定有啟用，把 `projectService: { EXPERIMENTAL_backend: "tsgo" }` 寫進設定，條件不符會直接報錯

### 新技術第二輪：useOffline、sri、模組切片＋瀏覽器原生功能（2026-11-30）

使用者再問「還有新的技術可以測試嗎？」→「A＋B 都測」。先對 Next 16.4.6 的 `ExperimentalConfig` 跟 `config-shared.js` 的預設值（樹搖、scope hoisting、
build 快取 build 時本來就開了，不用測），瀏覽器支援度用桌機的 Playwright Chromium 159、WebKit 27.2 實際偵測（Firefox 本機那份太舊、跟 Playwright 1.65 不相容，沒測到；
Playwright 的 WebKit 有時比正式版 Safari 先開功能——Temporal 就是：Playwright WebKit ✓、正式版 iOS Safari ✗，見下面 C 組。B 組四項都包在 `@supports`／功能偵測裡，不支援只是維持原樣）。比較都是「正式站（開之前）vs `test-server.js`（開之後）」，腳本在當天 session 的 scratchpad。

**A 組（Next 實驗功能）：上線一個、兩個不能用**
- **`experimental.useOffline`（上線）**：站內換頁、預先載入、Server Action 的 fetch 連不上時不丟錯，停在載入中、HEAD 探連線（0.5／1／2／3 秒），
  連上就自動做完；`next/offline` 的 `useOffline()` 給 `shared/layout/OfflineNotice.tsx` 顯示「離線中 · 連上網路後會自動繼續」。
  實測（換頁途中 `setOffline`／所有請求直接 abort 兩種，開關前後各 3 次）：
  沒預先載入的 `/radar`：開之前整頁跳到 `/offline.html`（有 SW）或 Chrome 錯誤頁（沒 SW），**網路恢復也回不來**；開之後停在原頁＋提示，恢復後自動換過去（6／6）。
  已預先載入的文章：開之後 6／6 直接打開（開之前有 SW 時會整頁跳離線頁）。代價：每頁 load 前 JS 多 1 KB。
  ⚠️ 提示的外層（每頁都在的 live region）只寫 `aria-live`、**不寫 `role="status"`**：第一版寫了，頁面自己的狀態訊息用 `getByRole("status")`
  變成對到兩個，E2E 一次擋下 4 個（決策表、航線海報、翻譯、/tools 搜尋）。全站常駐的元件都要避開會跟頁面撞的 role
  跟 `public/sw.js` 不重疊：SW 只管整頁載入（navigate）跟 `/_next/static`，站內換頁的 RSC 請求不經過它的 respondWith
- **`experimental.sri`（不留）**：Turbopack 有接（`build/turbopack-build/impl.js` 的 `sriEnabled`），但只幫一半的 `<script src>` 加 integrity
  （`/blog` 12 個裡 6 個、首頁 14 個裡 6 個；各頁自己的 client chunk 沒有）。文件說能「維持靜態又嚴格 CSP」，實測 inline `<script>` 還有 61～128 個
  （RSC payload、深色模式），CSP 拿掉 `'unsafe-inline'` 照樣 62 個違規、React 接不起來——`'unsafe-inline'` 要拿掉還是只能走 nonce（頁面變動態）
- **`experimental.turbopackModuleFragments`（不能用）**：build 直接 panic：`Failed to write app endpoint /projects/[slug]/page`，
  `ModuleId not found for ident: …mermaid@12.4.0/…/bpmnIcons-….mjs <internal part 1>`。文件寫「積極開發中」、build 跟 dev 預設都關；Next 升版後再試

**B 組（瀏覽器原生功能取代 JS）：四個都上線**
- **`<dialog closedby="any">`（`shared/ui/Modal.tsx`）**：點外面關閉交給瀏覽器。抓到一個真的 bug：自己用 onClick 判斷 `e.target === e.currentTarget`
  時，在 Ctrl+K 搜尋框按住選字、拖到外面才放開，click 的 target 是兩者共同的祖先（dialog），對話框就被關掉（正式站重現）。原生版看按下跟放開都在外面才關。
  onClick 留著給不支援的瀏覽器（`"closedBy" in dialog` 判斷，免得支援的瀏覽器 onClose 跑兩次）。點外面、Esc 照樣會關
- **textarea `field-sizing: content`（`globals.css` 的 base 層，一條規則管全部 7 個）**：開了之後 `rows` 不管用，最少高度改用
  `calc(attr(rows type(<number>), 2) * 1lh + 1rem + 2px)`（py-2 的 padding＋框線；Chromium、WebKit 都支援 typed attr()），兩個都支援才套用，
  最高 50svh 再框內捲。實測空的高度跟之前一模一樣（/tools/csp 166、/tools/metar 81、/ask 66px），貼 40 行長到 422px（390px 手機的半個畫面）
- **`<select>` `appearance: base-select`（`globals.css`）**：下拉清單照網站樣子畫（米白底、細框、目前選項用強調色＋✓、淡入＋4px 位移）。
  **只在 `(hover: hover) and (pointer: fine)`**：手機留原生選單（全螢幕滾輪／底部清單比網頁裡的小清單好點）。
  ⚠️ 打開的狀態要寫 `select:open::picker(select)`；寫 `::picker(select):popover-open` 不會命中，清單會一直 `opacity: 0`（第一版就是這樣，箭頭轉了但看不到清單）。
  鍵盤 ↓↓Enter、滑鼠點選項都實測選得到；深色模式、選舉地圖 22 個縣市的長清單（自動往上開、框內捲）都看過
- **`using`（`scripts/admin-db.js` 的 backup 驗證連線）**：Node 26 的 `DatabaseSync` 有 `Symbol.dispose`；離開區塊自動 close，
  中途 prepare 丟錯（備份檔少了 todos 表）實測連線也有關。網站那邊的連線是長駐的快取，不適用；`fs.openSync` 拿到的是數字，也不適用

**C 組（使用者：「做 C 組」）：`useEffectEvent` 上線三處、`Temporal` 這次不換、`<Activity>` 不做**
- **`useEffectEvent`（React 19.2）**：盤點 8 處「ref 存最新值」只有 1 處真的適合——
  `AskChat`／`AiCrawlers` 的 `ctrlRef` 存的是 AbortController（資源，不是最新值）；`HeroSceneGPU` 的 `accentRef`、`TravelGlobe` 的 `selectedRef`、
  `RadarLiveScreen` 的 `idleRef`／`focusRef`／`frameRef` 是 canvas／three.js 每幀讀的，照 CLAUDE.md 留在 ref。
  改找「effect 為了讀 callback 把它放進依賴」（`scratchpad` 的 find-resub 腳本：依賴不空、裡面掛監聽器／計時器的 effect），又找到兩處。改了：
  - `shared/client/menu-dismiss.ts`：`close` 不再是依賴 → `NavBar`、`PageMenu` 拿掉 `useCallback`（以前沒包好的話，選單開著時重 render 會整組重跑：焦點被拉回第一個連結）
  - `canvas/HeroSceneGPU.tsx`：`onFallback` 不再是依賴 → `HeroBackground` 拿掉 `useCallback`（以前沒包好，父層一 render 整個 WebGPU 場景就重建）
  - `live/IdleCarousel.tsx`：`keysRef`＋同步它的 effect → `const currentKeys = useEffectEvent(() => keyStr.split(…))`
  實測改前改後行為一樣（Playwright：手機選單打開焦點／Esc／點外面／捲動、WebGPU 正常與強制退回、輪播 0→14→29 秒換卡）。
  好處是結構上的（呼叫端不用再維持函式身分），專案沒有 jsdom／testing-library，寫不了「換 callback 不重跑」的單元測試
- **`Temporal`（不換，等 Safari）**：TS 6.0.2、7.0.2 的 `esnext` lib 都有完整型別（故意寫錯會報 `ZonedDateTime` 型別錯）。
  **但正式版 iOS Safari 還沒有**（2026-10 MDN 資料；Safari Technology Preview 249 才有，27.3 beta 未證實）——Playwright 的 WebKit 27.2 偵測到 ✓
  是它提早開的，**不能拿 Playwright WebKit 判斷 Safari**。真實訪客 Safari 佔 20.5%（11/12 起 122 人，`data/visits-detail.json`），
  所以會跑進瀏覽器的都不能換：`features/airport-distance/lib/flight-time.ts`（`FlightTimeCalc`）、`scripts/lib/tw-time.js`（`KanjiN5` 也 import）。
  實測比對（`temporal-compare.mts`）：tw-time 30 萬筆輸出一樣，Temporal 慢 3.6 倍（0.55 → 1.98µs）；flight-time 一般日子 3000 筆一樣、
  **`arrival()` 快 40 倍（247 → 6µs，現在每次都 new Intl.DateTimeFormat）**；夏令時間切換前後 500 筆有 40 筆不同：
  重複的那一小時（雪梨、倫敦、巴黎秋天）兩邊挑不同的合理答案；不存在的那一小時（美國春天 02:30）現在的寫法當成 01:30，
  Temporal（`disambiguation: "compatible"`，跟 Date、行事曆一樣）當成 03:30——現在的寫法各時區不一致（「猜兩次」隨時差正負而變）。
  Safari 正式版支援後第一個換 flight-time.ts（後台待辦有一條）。純 Node 端只有 `pi-journal.js` 的 `twIso`（固定 +8），換了量不到好處
- **`<Activity>`（不做）**：不適合 Tabs，`hidden="until-found"` 是為了讓搜尋引擎跟 Ctrl+F 找得到。
**沒碰**：`transitionIndicator`、`gestureTransition` 會讓 Next 改用 experimental 版 React（`lib/needs-experimental-react.js`）；
`cachedNavigations`、`dynamicOnHover`、`concurrentRouterQueue`、`appNavFailHandling` 文件沒寫行為（`cachedNavigations` 第三輪量了，見下）

### 新技術第三輪：Next 旗標、捲動觸發動畫、原生 base64、共享字典（2026-11-30）

使用者第三次問「還有新的技術可以測試嗎？」→「A＋B＋C 都測」。先確認已經在用的不重測：Cloudflare 已經是 zstd／br＋HTTP/3、
`interestfor`＋anchor positioning（Hint）、Translator API（PostTranslate）、speculation rules、`interpolate-size`＋`::details-content`、帶方向的換頁動畫。
比較都是同一份程式碼開關前後各 build 一次（`test-server.js`），腳本在當天 session 的 scratchpad（`js-measure2`、`nav-measure`／`nav-measure2`、`dict-measure`、`trigger-check`、`r3-final-check`）。

**A 組（Next 16.4.6 旗標）：留一個、三個沒用**
- **`strictRouteTypes`（上線）**：頁面 props／回傳值照路由檢查。故意把 `blog/[slug]` 的 params 寫成 `{ id }`：預設 0 個錯、開了 1 個；
  也抓到 `/reports` 只呼叫 `notFound()` 被推成回傳 `void`（改成 `(): never`）。tsc 時間一樣（1.6 秒）、build 產物不變
- **`cachedNavigations`（不留）**：做法是伺服器分階段 render、回應帶靜態部分長度，client 把靜態部分（含整頁載入 hydration 的結果）快取。
  量法：CDP 加 300ms 延遲、`window.next.router.push` 換頁（不經過連結預先載入），兩個情境 × 5 頁 × 3 次：
  「第一次 → 換走 → 再回動態頁」外殼本來就 20～40ms（既有的 segment cache）、內容約 340ms（一次來回），開關前後一樣；
  「整頁打開 → 換走 → 換回」外殼／內容／RSC 請求數也一樣（靜態文章頁換回來兩邊都要 1.2 秒，原因沒查）
- **`turbopackCrossModuleConstants`＋`turbopackCjsTreeShaking`（不留）**：158 個 chunk 原始 9,305,559 → 9,304,810 bytes（少 749），brotli 後少 172 bytes，
  卻讓 20 個 chunk 換檔名（回訪的人要重抓）
- **`typedEnv`（不留）**：只在 `next dev` 產生（`setup-dev-bundler.js`），而且 `@types/node` 的 `ProcessEnv` 有索引簽章，打錯字照樣不報錯
- **`webVitalsAttribution`（沒效）**：App Router 的 `useReportWebVitals` 直接 import 不含歸因的 `next/dist/compiled/web-vitals`，
  開了 beacon 照樣沒有 `attribution`（build log 那行是「·」不是「✓」）。要的功能改成 `WebVitals.tsx` 自己從 `metric.entries` 組選擇器（見 kbs-integrations `parts/08.md`），
  實測 beacon 帶到 LCP 的文章標題 span、INP 的 `input#blog-search`、CLS 的 `main#main`；站長報表多一塊「是哪個元素造成的」

**B 組（瀏覽器／JS）：上線兩個、一個不適合**
- **捲動觸發動畫 `timeline-trigger`＋`animation-trigger: … play-once`（上線，`globals.css`）**：`[data-reveal]` 在 Chrome 145+ 改成捲到觸發、照時間播一次（三層的分工見上面「動畫」表下面）。
  正式站（跟著捲動走的版本）首頁 390px：某區塊頂端進入視窗 120px 停住 → opacity 0.83，捲到底再捲回頂端 39 個裡 19 個又變淡；
  觸發版：停住 1.2 秒後 1.00、捲回頂端 0 個變淡、捲到底 0 個沒出現。觸發點用 `entry 80px`（實測 70px 不觸發、90px 觸發），
  觸發前 backwards fill 停在 keyframes 起點 0.01（A21s 那條照舊）。Lightning CSS 照原樣輸出 `@supports (timeline-trigger-name:--t)`。
  還沒在 A21s 實機量第一次捲動的 fps (?)
- **`Uint8Array.toBase64／fromBase64`、`RegExp.escape`（上線）**：`features/timestamp/lib/encode.ts`（瀏覽器跑，留 btoa／atob 退路，測試兩條路都跑）——4.8 MB 編碼 253 → 2.7ms、
  解碼 325 → 4.6ms（Chromium 159；Node 26 是 415 → 2.8、443 → 4.7）；`features/admin/lib/auth.ts` 的 JWT 解碼（只在伺服器）；`features/ai-crawlers/lib/robots.ts` 用 `RegExp.escape`——
  順便修掉舊寫法漏跳脫中間的 `$`（「/price$list」永遠比不到）。`AtcMeter` 的 SHA-256 只有 32 bytes，沒換
- **`text-box: trim-both`（不適合）**：注入正式站量，`cap alphabetic` 把「完成」徽章從 20.3 縮到 13.1px，中文字幾乎貼到框；中文要 `ideographic` 邊界，Chromium 159 還不支援

**C 組（工具／基礎設施）**
- **Vitest 瀏覽器模式（上線，使用者：「裝套件！」）**：加 `@vitest/browser-playwright`、`vitest-browser-react`（使用者在 worktree 跑 `pnpm install --lockfile-only`，
  push 後 deploy.ps1 裝；`block-package-install` 擋 Claude 自己裝）。元件／hook 測試寫成 `*.browser.test.tsx`，在真的 Chromium 跑，用法在 kbs-testing「元件／hook 測試」。
  第一個測 `menu-dismiss`：把 onClose 改回 effect 依賴的舊寫法，「換 callback 焦點被拉回第一個連結」那條實測會失敗——C 組 useEffectEvent 補上了測試
- **共享字典壓縮 Compression Dictionary Transport（不做）**：Node 26 的 zstd／brotli 都能帶字典。Turbopack 的 chunk 檔名是純雜湊、沒有固定前綴，
  `Use-As-Dictionary` 沒辦法讓「舊版同一個 chunk」當字典，只能另外發一份合併字典（首頁 14 個 chunk，br 後約 193 KB，每個訪客都要先下載）。
  部署兩槽實算：**相鄰兩次部署，首頁／blog／radar／jpy 的 chunk 一個都沒變**（模組編號照路徑算、部署永遠在 `.live`，沒改到的就沿用）；
  共用程式碼真的改了的話字典能省 99%（首頁變了 11 個、189 KB → 2.2 KB），但只有 Chromium、要 Cloudflare 開 passthrough beta、`server.js` 自己做 dcz。
  訪客大多是第一次來，不划算。worktree build 跟部署 build 的 chunk 也會整批不同（模組編號不同），比較時要注意
- 小插曲：worktree 裡第一次跑 tsc 沒抓到 `demo-reports.ts` 少欄位，test-server 的 build（TS 6）擋下來；之後 TS 7 incremental／非 incremental 都重現不出漏報（原因沒查到）

### 新技術第四輪：用元素歸因修 Web Vitals、CloseWatcher、小視窗、DurationFormat、next analyze、權限模型（2026-12-01）

使用者第四次問「還有新的技術可以測試嗎？」→「A＋B＋C 都測」。套件全是最新版（Next 16.4.6 仍是最新正式版），這輪是瀏覽器／JS 新功能＋工具；
支援度先用 Playwright Chromium 159／WebKit 27.2 偵測 45 項（`r4-detect.cjs`）。腳本都在當天 session 的 scratchpad（`inp-ab`、`lcp-cover`、`cv-check`、`cloud-cls`、`pip-test`、`perm-run`、`phone-back`、`analyze-sum`）。

**先講教訓：第三輪的元素歸因（`data/web-vitals-targets.json`）有一半是自己的測試**——INP 500～656ms 那 9 筆的元素是 `button.w-10.h-11>svg`，
是**快速跳轉**的放大鏡按鈕（跟選單按鈕同一組 hitArea class），數字跟 A21s session 11/30 的 phone-interact 結果一模一樣；作品頁 LCP 6.2 秒是 phone-check
用 CDP 合成捲動（不算使用者輸入，LCP 不會停）捲到底的段落圖。→ `phone-check`／`phone-interact`／`tablet-check` 開分頁時一律擋掉 `/api/web-vitals`。
已經記進去的那幾筆沒刪（正式資料）。

**A 組（修真問題）：三個上線兩個、一個查不到**
- **A1 首頁畫面外區塊 `content-visibility: auto`（上線，`globals.css` 的 `.cv-auto`，About＋作品）**：快速跳轉慢在 `showModal()` 讓整頁變 inert、整頁重算樣式（kbs-testing 11/30 已查到）。
  首頁 3411 個元素裡 About 1704（SVG 799）、作品 804。正式站注入 CSS 交錯 7 輪（390px、CPU ×6）：強制重算 146 → 82ms、INP 296 → 192ms；
  上限參考：About＋作品整個拿掉 73／176、不用模態（`show()`）16／120——後者要放棄焦點困住跟背景 inert，沒做。
  測試站 build 再量（同一份程式開關 cv）：INP 248 vs 440、強制重算 107 vs 258。390／1280px 捲到底截圖沒有裁切、reveal 數量跟正式站一樣、`#portfolio` 錨點落點 0px、CLS 0。
  ⚠️ 不連續跑同一個版本比：桌機負載會漂（同一版前後差 2 倍），一定要交錯（`inp-ab.cjs`）。聯絡區塊不加（自己有 view-timeline 動畫）
  → **同一天第二輪，A21s 實機（kbs-testing「首頁整頁重算樣式」）**：A1 是桌機 CPU ×6 量的，手機上回應其實沒變快。再往 About 分頁區、收起的選單、最新文章、聯絡、頁尾加 cv，
  桌機重算的元素 1008 → 428，A21s 上選單收起反而慢 200ms、快速跳轉不變 → 撤掉。A1 也試過拿掉：選單收起快 110ms 但首頁 LCP 慢 400ms → A1 留著。
  留下的：主題擴散期間關 transition（重算 19 → 3 次、動畫比較順），A1 的 `--cv-h` 改成內容高度（原本把 padding 算進去，多估 128～160px）。草稿 `content-visibility-style-recalc`
- **A2 作品頁封面 `fetchPriority="high"`＋`loading="eager"`＋`sizes`（上線）**：真實訪客 29 筆 LCP 都是封面（724～1284ms，不算慢），但原本沒寫 sizes → srcset 只有 1920w，
  手機也抓最大張；又是預設 lazy。正式站攔截 HTML 交錯 5 輪（390px DPR2、RTT 150ms、1.6Mbps、CPU ×4）：foodlens 2196 → 1288、kbs0830-web 2236 → 1348ms，圖 19 → 8、25 → 8 KB。
  不用 Next 16 的 `preload`：文件說 LCP 圖用 fetchPriority／eager 就好
- **A3 首頁雲的 CLS 0.041（手機 2 筆）**：桌機模擬（CPU ×6、強制多雲、合成捲動）重現不出來；雲是 transform 動畫照理不算位移。A21s 實機（當時高雄真的多雲）也沒有：原本天氣整頁 CLS 0.0008（唯一一筆是左上角天氣文字淡入），強制多雲＋觸控捲動 0 筆。那兩筆原因沒查到 (?)，沒改
  順便看到：Hero 打字游標（`span.inline-block.bg-(--accent)`）每格都產生一筆 value 0 的 layout-shift（跟著字寬走），不影響分數

**B 組（瀏覽器新功能）：兩個上線、一個不用做**
- **B1 `CloseWatcher`（上線，`shared/client/menu-dismiss.ts`）**：Android 返回鍵／手勢、桌機 Esc 都是「關閉要求」。選單不是 `<dialog>`，以前開著按返回直接回上一頁。
  支援的瀏覽器用 watcher、不支援的照舊聽 keydown；選單用別的方式收起時 `destroy()`（不然會吃掉下一次返回）。TS 6／7 都還沒有型別，檔案裡自己寫最小型別。
  瀏覽器測試多 3 個（`requestClose()` 模擬返回、收起後不再攔、沒有 CloseWatcher 退回 Esc）；故意拿掉 `destroy()`／讓 Esc 兩條路都觸發，各有一個測試失敗。
  **A21s 實按返回鍵**（`adb shell input keyevent KEYCODE_BACK`，先開 /blog 再開首頁、打開選單）：正式站（改前）第一下就回到 /blog；新版第一下只收起選單、停在首頁，第二下才回 /blog
- **B2 Document Picture-in-Picture「⧉ 小視窗」（上線，`features/radar/components/RadarPipButton.tsx`）**：`/radar/live` 滑鼠移上去才淡入（OBS 直播畫面看不到），
  開 640×360 永遠在最上層的小視窗，裡面放 `<iframe src="/radar/live">`——不搬 DOM：搬過去 React 事件收不到、rAF／ResizeObserver 要換成小視窗那份、原分頁到背景 rAF 就停。
  代價：`next.config.ts` 只對 `/radar/live` 放行同網域嵌入（`frame-ancestors 'self'`、`X-Frame-Options: SAMEORIGIN`；小視窗的空白文件沿用開啟頁的 CSP，所以 `frame-src 'self'` 也要）。
  有畫面的 Chromium 實測：平常 opacity 0、hover 1，按下開小視窗、iframe 載入且 canvas 在畫、iframe 裡不再出現按鈕、沒有 CSP 錯誤。只有桌機 Chrome／Edge 有 API，其他瀏覽器不顯示
- **B3 `scroll-state()`（不用做）**：導覽列「捲動後變實底」早就是 `animation-timeline: scroll(root)`＋`animation-range: 0 60px`（精確門檻），`useScrolledPast` 只是不支援時的退路；
  scroll-state 只能判斷「有沒有捲過」，反而退步

**C 組（寫法／工具）**
- **C1 `Intl.DurationFormat`（上線，`shared/format.ts` 的 `durationText`）**：colophon、status、終端機、雷達輪播各一份「X 天 Y 小時」收成一份。會省掉 0 的單位（「2 天 0 小時」→「2 天」），
  分 → 分鐘。Node 26、Chromium 159、WebKit 27 逐字一樣；模組載入時不能直接 new（舊瀏覽器整個 format.ts 會丟錯）→ 沒有就退回手寫，測試兩條路各 9 個案例
- **C2 `next analyze`（16.4.6 內建，不用裝）**：`next analyze -o` 12.5 秒，再 `next analyze export` 出 JSON Lines（Git Bash 要 `MSYS_NO_PATHCONV=1`，不然 `--route /` 會變成 `C:/Program Files/Git/`）。
  每頁初始 JS 壓縮後 263～302 KB，其中 Next＋React 218～228 KB；重的（three 345、mermaid＋elk＋cytoscape 1.6 MB）早就是延遲載入。
  **抓到每一頁都多 7 KB 的 Node buffer 相容程式**：`shared/site/brand-icon.ts` 裡給伺服器用的 `Buffer.from()`，而 `StatusFavicon`（每頁的 client 元件）也 import 這個檔 →
  改成 `TextEncoder`＋`Uint8Array.toBase64()`。再跑一次 analyze：0；實際頁面 JS 未壓縮 661 → 639 KB。
  錯誤頁＋404 的元件每頁約 8 KB 沒動：錯誤頁要在維修／斷線時也出得來，不能延遲載入；404 從 Server Component 用 `next/dynamic` Next 不拆 chunk（文件寫明），硬拆只省 3 KB
- **C3 Node 26 權限模型 `--permission`（不上線）**：同一份 build 另開一個 port，`--permission`＋只准讀專案、只准寫 data／logs／build 快取，一步步看缺什麼：
  ①**一定要 `--allow-addons`**：正式站啟動時用 SWC（原生模組）編譯 `next.config.ts`，圖片最佳化用 sharp；Node 自己警告「可能讓權限模型失效」——
  JS 可以 `process.dlopen` 任何 .node，而 data/ 可寫，等於能寫一個原生模組進去再載入 ②`--allow-net` 是實驗功能、只能全開（要 listen） ③Next 的 find-root 會往上找到 `C:\`
  的 lockfile／`pnpm-workspace.yaml`／`.git`，讀不到不是回 false 而是丟 ERR_ACCESS_DENIED、整站起不來（要一個一個檔名放行） ④子程序不准的話 `/colophon` 的 GPU 那行
  （nvidia-smi）跟 changelog 的 git log 會退回；動態路由的 404 快取（`server/route-cache`）寫不進去。這樣跑 E2E 253 過、2 個失敗是上游剛修的 Hero 時間競賽（跟權限無關）。
  結論：擋得住「讀別的資料夾」，但原生模組這個洞補不起來，不值得改排程的啟動參數。Next 哪天不在執行期載入 SWC 再看
- **C4 oxlint 型別感知（還沒量）**：要裝 `oxlint`＋`oxlint-tsgolint`（`block-package-install` 擋 Claude 自己裝），暫存資料夾的 package.json 已備好、等使用者 `pnpm install`

### 新技術第五輪 A 組：上一頁快取、站內換頁的 Web Vitals（2026-12-01；文章 `bfcache-soft-navigation-vitals`）

待辦「新技術第五輪提案」的 A1、A3（A2 scheduler.yield 要用 A21s 量，手機當時斷線，沒做）。量測腳本在當天 session 的 scratchpad `softnav/`（`measure.mjs bfcache|softnav`、`refetch.mjs`、`bfbeacon.mjs`、`probe.mjs`）。

- **A1 上一頁快取（bfcache）**：11 個公開即時頁 Next 送 `no-store`，Chrome 158 的 `notRestoredReasons` 是 `response-cache-control-no-store`（＋`…-with-js-network-request`），按上一頁整頁重載。
  前門把這 11 頁 HTML 的 `no-store` 換成 `private, no-cache`（`scripts/lib/bfcache-pages.js`，細節 kbs-ops parts/03.md）。test-server 同一份 build 開關 `KBS_BFCACHE` 各量一輪（有畫面的系統 Chrome、整頁換到 /privacy 再上一頁）：
  改前 11/11 重載、改後 **11/11 從 bfcache 還原**（`persisted=true`、JS 狀態保留）。
  回來之後的資料：`shared/layout/BfcacheRefresh.tsx`（掛在 SiteDocument）在 `pageshow.persisted` 時對白名單頁 `router.refresh()`——實測每頁剛好一個 `?_rsc=` 請求、靜態頁沒有；
  `useJson` 也會重抓（`shared/client/bfcache.ts` 的 `onBfcacheRestore`，實測 /tools/jpy 的 `/api/jpy-rate`、首頁 `/api/footer-live`）；雷達、Spotify、Presence 本來就掛 `visibilitychange`，還原時會觸發。
  ⚠️ Playwright 預設帶 `--disable-back-forward-cache`，量 bfcache 要 `ignoreDefaultArgs`（kbs-testing）
- **A3 站內換頁的 Web Vitals**：Chrome 文件寫 Soft Navigations 從 Chrome 151 預設開；Next 16.4 內建 web-vitals v6 而且已經 `reportSoftNavs: true`。
  改的是 `WebVitals.tsx` 怎麼記：照 `navigationType` 分開存、頁面用 `navigationURL`（以前首頁的 LCP 會記成換過去的頁）。細節跟正式資料的影響在 kbs-integrations parts/08.md


## 新技術第五輪 B 組（2026-12-01，文章 `html-command-sibling-index-scoped-vt`）
- **B1 Invoker Commands**：`QuickJumpButton` 是 `<button command="show-modal" commandfor="quick-jump">`（`QUICK_JUMP_ID`），JS 還沒載完也打得開。
  `<Modal>` 的兩個 effect 順序不能換：先「水合時已開著 → onOpen」再「open 同步」，不然水合後第一個 effect 會把它關掉。
  不支援（Safari 26.2／Firefox 144／Chrome 135 以前）時 `onClick` 送 `quickjump:open`；支援時 onClick 不做事（免得開兩次）。
  型別在 `src/types/invoker-commands.d.ts`（屬性用小寫 `commandfor`）。鍵盤說明、終端機沒有按鈕，這次沒改
- **B2 `sibling-index()`**：`.stagger`（RevealHeading、/flights 航線圖）。About 時間軸的兩處 `transitionDelay`（`AboutSection.tsx`）還是 inline，之後再做。
  終端機輸入框 `caret-shape: block`（只有 Chrome 144）
- **B3 局部 View Transition**：`ProjectFilter` 的 `select` 在 `.filter-scope` 上呼叫 `element.startViewTransition`（Chrome 147），
  轉場期間 `data-filtering` 才給卡片 `view-transition-name: match-element`；reduced-motion、不支援的瀏覽器直接切換。測試 `e2e/portfolio-filter-transition.spec.ts`

## 全站載入成本（2026-12-04，文章草稿 slug：`serif-font-site-slices-footer-prefetch`）
- **襯線字型小切片**：`scripts/build-serif-site-slices.py <預先產生的 HTML 資料夾，例 .live/.next-a/server/app>` 掃全站 `font-serif` 的字（約 1,100 種），
  對每片 Google 切片只留「本站用到的字」→ `public/fonts/serif/site-*.woff2`（104 個、549 KB），`@font-face`（同家族、同 `font-weight: 300 400`）接在 CSS 後面，
  **Google 規則的 unicode-range 扣掉這些字**（重疊的話 Chrome 兩邊都下載，實測）；空格也要算。文章頁字型 1354→359 KB、高鐵 619→164 KB、首頁 193→151 KB。LCP 不變（字型在 LCP 之後才載）。
  - 重跑時機：新增文章／頁面、標題出現新的中文字。沒重跑不會壞（新字走大切片），只是多下載幾片。`--check` 只列沒涵蓋的字（exit 1）。
  - 來源：`scripts/serif-google-faces.css`（沒扣過字的原版）。`build-serif-webfont.mjs` 重新產生 CSS 會一起更新它，**跑完要再跑 python 那支**（不然小檔規則會不見）。
  - 驗證：`scripts/shot-compare.mjs --a <舊 server> --b <新 server>` 全頁截圖逐像素比；`scripts/serif-chars-live.mjs` 列出實際用襯線畫的字，對帳 HTML 掃描有沒有漏。
- **頁尾連結不預取**（`SiteFooter`、`LanguageLink`）：短頁面頁尾一進畫面，`<Link>` 預取 12 個連結＝/radar 一載入 +26 個請求、249 KB。語言切換是另一個 root layout（整頁載入），預取的 RSC 用不到。現在只有「回首頁」預取。
- **量測**：`scripts/load-check.mjs`（系統 Chrome、CPU 降速、Slow／Fast 4G、全新設定檔、多次取中位數；TTFB／FCP／LCP＋元素／CLS／TBT、JS 與字型大小、請求數、waterfall、LoAF）、
  `scripts/load-trace.mjs`（導覽到 LCP 之間主執行緒各類事件花多久；`--css`、`--rewrite` 做「拿掉某個東西會不會比較快」的實驗）。
  **注意**：這台同時跑別的東西時單次 LCP 會跳 ±500 ms，只比位元組、請求數，或兩個 test-server 交錯跑多輪；擋掉襯線字型再量 LCP 沒變（字型在 LCP 之後才載）。
- 共用 JS 193 KB gzip 裡 react-dom 73＋Next client 47 KB 動不了；LCP 之前主執行緒幾乎沒有 JS，花在 Layout（首頁 4 倍降速約 860～1050 ms）。
- **/tools 分組 `content-visibility`**（`.cv-group`，`globals.css`＋`ToolsOverview.tsx`，同一篇草稿）：12/03 包 B 改版後 `/tools` 物件 668→788、文件 +6.7 KB，Slow 4G＋CPU×4＋390px 的 LCP 約 1,012→1,124 ms（A21s 實機 832→1,288 ms 單次）。
  慢在「第一次 Layout」一次排完全部分組（450→519 ms）。分組是第一屏外的，加 `content-visibility:auto`＋用工具數推估的 `contain-intrinsic-size`（`--r1/--r2/--r3`＝1／2／3 欄的列數）：
  首次 Layout 494→363 ms、物件 788→376，LCP 1,124→1,080（CPU×4）、1,504→1,420（CPU×6），拿回約一半；錨點（`#g-dev`、chip 點擊）位置跟改前一樣。剩下的是包 B 本身的 DOM／文件變大。
  ⚠️ `load-check.mjs --css`（addInitScript 注入）對這種實驗**不會生效**，要用 `load-trace.mjs --rewrite "</head>=><style>…</style></head>"`——但 rewrite 會讓文件整包回來、不再串流，LCP 數字不能當結論（當初量到 856 ms 是假的），只看 Layout 物件數；結論一律在兩個 test-server 上量。
- **2026-12-12 第二輪（perf-global-load 續做）**：
  - 每頁 HTML 的組成（正式站 raw）：首頁 557 KB＝內嵌 `<style>` 167 KB＋RSC payload 304 KB（其中全站 CSS 又一份 157 KB、global-error 的 G 欄位 11.5＋9.2 KB）＋標記 91 KB。
    全站 CSS 兩份是 `inlineCss` 的代價（`<style>` 給第一次繪製、RSC 那份給 React 管 `precedence`），使用者層動不了；CSS 本身 157 KB 裡 utilities 114 KB、1,290 條，
    各功能「只有自己用」的 class 加起來都很小（首頁 6 KB、後台 4 KB、雷達 4 KB），拆成各頁 CSS 不划算。
  - global-error 不再 import `fonts.ts`（字型變數改寫在 `global-error.css` 的 `html`）：每頁少一份 next/font CSS，HTML raw -8.9～-11.5 KB（首頁 570→558 KB）。
    **但傳到瀏覽器的量幾乎沒差**：重複的字串 brotli 本來就壓掉了（同一份 HTML 用 br q4 壓，差 ±0.4 KB；gzip 才差 -1.5～-3.7 KB）。
    同理，`inlineCss` 的兩份全站 CSS 在 brotli 下也只多一點傳輸量，代價主要是解析。HTML 的 raw 大小省下來的是解析，不是頻寬。
  - 選舉地圖「約 2 秒的長工作」＝資料到時 React render（60～180 ms，每個 JSON 一次）＋整頁重排（Layout 500～600 ms，CPU×4，大頭是第一屏外的關係圖 794 個元素、明細表 205 個）
    → `useResource` 用 `startTransition`、`.elx-rel`／`.elx-tblwrap` 加 `content-visibility:auto`（`election.css` 有量法）。
    正式站 vs 測試站交錯 5 輪（desktop-check --cpu 4 --cold，前面放 /colophon 暖身）：最長工作中位數 1366 寬 348→140 ms、390 寬 376→197 ms；捲到關係圖／明細表後頁高、畫面跟改前一樣（頁高 3,884／4,050 px 不變）。
    TBT 不能拿來比：正式站隔著 Cloudflare，選舉 JSON 常在快照（load＋1.5 秒）之後才到，長工作根本沒被算到。
  - 量測工具：`desktop-check`／`phone-check` 多了 `tbt`／`longest`／`htmlKB`／`jsKB`／`cssKB`；`load-trace.mjs --tasks` 列出每個 ≥50 ms 長工作裡是什麼（Layout、哪支 script）。
    **desktop-check 一個 Chrome 跑多頁：第一頁會吃到 Chrome 冷啟動（字型系統等），首頁要比就在前面放一頁暖身（例 `/colophon`）**。
  - Cloudflare（沒改，建議）：首頁 `s-maxage=60` → 邊緣常是 EXPIRED，TTFB 約 300～750 ms（其他頁 HIT 約 150 ms）；
    HTML 由 Cloudflare 重新壓縮（origin 只回 gzip），首頁 br 98.6 KB，同一份用 brotli q5 是 69.5 KB、q11 是 54.2 KB。


