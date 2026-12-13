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
