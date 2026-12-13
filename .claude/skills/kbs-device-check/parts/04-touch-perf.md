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
