**同時幾台（全技能唯一寫數字的地方，以 `scripts/test-server.js` 為準；2026-12-13 核對）**：build 同時 **2 台**（`Math.max(2, TEST_BUILD_SLOTS)`，第二台看可用記憶體 ≥ 6 GB）；E2E 依 CPU＝`e2eSlotsFor`，`min(4, max(2, floor(執行緒/6)))`，夾在 2～4，桌機 20 執行緒＝3 台；總機合併（`--merge`）優先、旁邊最多再陪 1 台。其他技能提到台數都指到這裡，不要各寫一份。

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
  - 上限 `clamp(floor(os.availableParallelism()/6), 2, 4)`（下限 2：12/08 從 1 改）：桌機 20 執行緒＝**3 台**、A14 若 12 執行緒＝2 台。`TEST_E2E_SLOTS` 有設＝硬上限（直接用它）
  - 排在名額內、**而且已經有別台 E2E 在跑**時，開始前量 3 秒 CPU（`os.cpus()` 差值）＜`TEST_E2E_CPU_MAX`（預設 70%）、`os.freemem()`＞`TEST_E2E_MEM_MIN_GB`（預設 4）兩個都過才開始，沒過就下一輪（2 秒後）再量；**沒有任何 E2E 在跑時一律放行、根本不量**（不會因為 build 吃滿 CPU 就永遠等）。部署優先照舊
  - 等的原因寫進號碼牌（`wait`）：終端、`list`、看板都看得到「CPU 82%，等降到 70% 以下」「可用記憶體 3.2 GB，等到 4 GB 以上」
  - **總機模式（`--merge`／`dispatch-merge`）優先＋下限兩台（12/08 從「獨佔」改）**：在跑的剩 ≤1 台就開始（不用等全部跑完）；它在跑時旁邊最多再開 1 台工人的；它在排時排在後面的工人先不開始。E2E 名額 floor(執行緒/6) 夾在 **2～4**（下限 1→2）。以前完全獨佔，一台卡住全部卡住
  - 單元測試 `scripts/lib/e2e-slots.test.ts`（CPU／記憶體量法都用注入的假函式）
  - **實測（2026-12-07 07:17，BIOS PL1 125W、排程原則「所有處理器」之後；工人模式 `e2e --changed`，11 支 spec／192 項，兩個測試站各跑一台）**：
    單跑 29.6 秒（Playwright 25.6 秒），整機 CPU 平均 42%、尖峰 82%；**兩台並跑 38.1／43.3 秒**（Playwright 33.9／35.8 秒），整機平均 68%、尖峰 99%。
    兩台排隊依序跑要 59 秒，並跑 43 秒做完（省 27%），單台看慢 1.3～1.5 倍；兩台都 188 過、4 跳過，沒有 flaky。每核：P 核平均 69%、E 核 68%（P 4.42 GHz、E 3.40 GHz），沒有被塞到 E 核
  - 假 E2E 實測（`TEST_QUEUE_DIR=<暫存> TEST_SERVER_FAKE_E2E=25`，同時開 4 台）：3 台一起跑、第 4 台排 27 秒；`--merge` 那台等第 1 台跑完才單獨跑，後面兩台等它跑完才一起開始；`TEST_E2E_CPU_MAX=1` 時第 2 台印「CPU 48%，等降到 1% 以下」，第 1 台跑完（沒人在跑）就放行
- 排隊中每 30 秒印一次「排隊等 E2E（同時最多 3 台（依 CPU：20 執行緒），現在 CPU 82%、可用記憶體 12.3 GB，已等 2 分鐘）：CPU 82%，等降到 70% 以下；前面還有 0 個…」；build 是「排隊等 build（同時 2 台，已等 3 分鐘）：前面還有 2 個，在跑的 :3203、:3205，大約再等 6 分鐘」——**是在排隊不是卡住**，不要 Ctrl+C 重來（重來會排到最後）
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
  - **template**（`E2E_SCAN_MODE=template`，2026-12-17）：**總機 `--merge` 遇到「改到全域樣式／layout／共用元件」或元件影響超過 150 頁時用這個，不再是 full**。原因：sitemap 從約 1280 頁長到 1565 頁（多的幾乎都是天氣城市×月份、機場航線、文章這種同模板頁），full 逐頁掃在合併時每片超過 600～900 秒逾時。做法：同模板（`<城市>-weather` 當同一個、語言分開）每族 10 頁（平均分布），沒有同模板的頁（每個工具、單獨頁）全掃，約 335 頁；三支都拆 8 份（原本 3～4 份，合併 8 個 worker 排不滿）。`--full` 照舊每一頁，每晚 nightly-scan 也是每一頁（規則一條沒放寬）
  - **full**（沒設環境變數的預設，所以直接 `playwright test`、CI 的 e2e.yml、部署後的 overflow-check 都照舊每頁掃；或 `test-server.js e2e --full`）：每一頁。**改到全域樣式／layout／共用元件／i18n／依賴（`e2e-map.json` 的 `scanFull`）會自動改成 full**
  - **每晚完整掃描**：watchdog 掛 `scripts/nightly-scan.ps1`，03:00～06:00 對正式站跑三支的 full，有問題寄信（細節在 kbs-ops `parts/05.md`）。所以平常抽樣漏掉的頁，最晚隔天早上就會被抓到
  - **只改文件／scripts／.claude／單元測試時不用排 build**：`node scripts/test-server.js start --if-needed`（可加 `--base`）先看這批要不要跑 E2E，沒有就直接結束、不 build、不開站。排隊時每 30 秒本來就會印「前面還有 N 個，大約等 M 分鐘」（依歷史平均）
  - `alignment.spec.ts` 的「同排卡片頂端對齊（靜止）」併進「左緣格線、內距間距、圖示置中」那支（量的是同一個 rows、同範圍同容差，是它的子集），少 44 支、約 90 秒工作量；`a11y.spec.ts` 切分頁後的固定 300 毫秒改成等轉場播完
  `test-server.js e2e` 產生的暫時 config 預設 `trace: "off"`（base config 是 retain-on-failure，每個測試都在錄）——要看失敗細節 `TEST_E2E_TRACE=1`，或單獨重跑那支；`TEST_E2E_WORKERS=<n>` 調 worker 數；`TEST_E2E_REPORTER=line,json`＋`PLAYWRIGHT_JSON_OUTPUT_NAME=<檔>` 量每支 spec 花多久。
  `terminal-mode.spec.ts` 機器忙時逾時：終端機是按 ` 才載入的 chunk，預設 5 秒的等待放寬成 20 秒（等的是特定元素，通過時一樣立刻往下走）
