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
