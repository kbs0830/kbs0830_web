# A2「停電也不斷線」：雙來源容錯設計與原型

2026-12-07｜階段：**設計＋原型＋本機驗證**。沒有改任何 Cloudflare 設定、沒有部署 Worker／Pages、沒有動排程工作。
後台待辦：`node scripts/admin-db.js todo show A2`。原型程式在 `scripts/failover/`，測試 `scripts/failover/failover.test.ts`（18 個，全過）。

## 更新 2026-12-11：備份來源改成 Azure Blob Storage（S3 版作廢）

使用者改用 Azure（學生方案 $100）。AWS 帳號還沒開（使用者 12/10 說「到時候開」；12/11 前沒有任何資料放進 S3 (?)），所以整套刪掉（`s3.mjs`、`sigv4.mjs`、`publish-s3.mjs`、`docs/failover-s3-setup.md`；要看的話在 git 歷史）。Worker 邏輯（`core.mjs`）不變，**使用者步驟看 [`docs/failover-azure-setup.md`](failover-azure-setup.md)**。

| 項目 | 12/10（S3） | 12/11（Azure） |
|---|---|---|
| 備份存放 | 私有 S3 bucket（ap-northeast-1） | 私有 Blob 容器 `failover`（建議日本東部、Standard、Hot、LRS；匿名存取關閉） |
| 認證 | SigV4 簽名（自己實作＋官方向量測試），兩個 IAM 使用者 | **容器層級 SAS token**，兩組：寫入（`racwdl`，桌機 `.env.local`）、唯讀（`r`，Worker secret）；都有到期日（建議 1 年）。不用帳戶金鑰（權限是整個帳戶）、不用使用者委派 SAS（最長 7 天） |
| 用戶端 | `s3.mjs`＋`sigv4.mjs` | `azure-blob.mjs`（fetch＋SAS 放在查詢字串，沒有簽名程式碼；沒有裝任何套件） |
| 發佈 | `publish-s3.mjs`（比對 ETag＝MD5 十六進位） | `publish-azure.mjs`（比對列表的 Content-MD5＝base64；Put 時帶 `Content-MD5` 讓 Azure 驗內容；dry-run、只傳有變的檔、先傳後刪、最後寫 manifest、一次刪超過一半拒絕、`--min-interval-hours` 全部沿用） |
| Worker 設定 | vars `S3_BUCKET`、`S3_REGION`；secrets `S3_READ_KEY_ID`、`S3_READ_SECRET` | vars `AZURE_ACCOUNT`、`AZURE_CONTAINER`；secret `AZURE_READ_SAS` |
| 桌機 `.env.local` | `AWS_FAILOVER_*` | `AZURE_FAILOVER_ACCOUNT`／`_CONTAINER`／`_WRITE_SAS`，選填 `_READ_SAS`（發佈後用它讀 manifest，驗證 Worker 那組沒壞、30 天內到期就警告） |
| 讀取錯誤 | S3 沒給 List 權限時「不存在」是 403，只好把 403 當 404 | Azure 用 SAS 讀不存在的檔就是 404；**403（SAS 過期、貼錯）丟例外 → Worker 回 502「backup unavailable」**，不會默默變成「每頁備份都沒有」 |
| 每月費用 | 約 $0.2～1 | 約 $0.2～0.8（單價取自 Azure Retail Prices API，2026-12-11；明細在 setup 文件） |

**SAS 過期是新的營運風險**：寫入 SAS 剩不到 30 天，發佈腳本會警告；過期則停止（exit 4）。Worker 那組只能靠行事曆提醒＋發佈腳本的選填檢查。

**本機驗證**：`simulate.mjs` 起假原站＋**假 Azure Blob**（認 SAS 的有效／過期／權限不足、List 分頁與 `Encoded` 名稱、`Content-MD5` 驗證、x-ms-error-code），13 個情境結果同 12/07；真實 bundle（1,741 檔、139.8 MB）第一次全傳、第二次 0 檔上傳。vitest 37 個。
**沒驗證的**：真的 Azure（沒有連線）：`x-ms-version` 2023-11-03 與 portal 產生的 SAS 版本相容、`Content-Encoding: gzip` 經 Azure → Worker 的解壓行為、`cf.cacheTtl`、Put Blob 的 `x-ms-blob-content-*` 標頭是否如文件所述存下——都要第一次實機上傳與強制演練時確認。

## （已作廢）更新 2026-12-10：備份來源改成 AWS S3（Pages 步驟作廢）

使用者決定備份放 **AWS S3**（原話「放aws，我到時候開」）。Worker 邏輯（`core.mjs`）不變，只換「備份從哪讀」，因此下面 §3～§5 的量測、行為表、斷路器都仍然適用；**（12/11 再改成 Azure，見上一節；§6 的「建 Pages 專案／Pages token」改看 [`docs/failover-azure-setup.md`](failover-azure-setup.md)。）**

| 項目 | 12/07（Pages） | 12/10（S3） |
|---|---|---|
| 備份存放 | Pages 專案（direct upload） | 私有 S3 bucket（ap-northeast-1），Block Public Access 全開 |
| Worker 怎麼讀 | `fetch(PAGES_ORIGIN + path)` | 用**唯讀** IAM 金鑰做 SigV4 簽名 GET（`s3.mjs` 的 `createS3Backup`）；金鑰放 Worker Secrets |
| 上傳 | wrangler pages deploy（還沒做） | `scripts/failover/publish-s3.mjs`（自己簽 SigV4，**不需要 AWS CLI／SDK、不裝任何套件**）；寫入金鑰在桌機 `.env.local` |
| 網址對應 | Pages 的 pretty URL | Worker 自己對應：`/`→`index.html`、`/blog`→`blog.html`、有副檔名照原樣（`pathToKey`，不合法路徑回 404，**主機固定為 bucket**） |
| 傳輸大小 | 約 558 MB 原檔 | 文字檔 gzip 後存放：**137.6 MB／1,741 檔**（12/10 實測 dry-run，build commit `4da8dd4a`，1,183 頁；12/07 是 919 頁 — 頁面數隨部署增加） |
| 每月費用 | 0 | 約 $0.2～1（見 setup 文件） |

新增檔案（`scripts/failover/`）：`sigv4.mjs`（簽章，用 AWS 官方三組範例向量驗證通過）、`s3.mjs`（GET／PUT／DELETE／List 與 Worker 用的讀取器）、`publish-s3.mjs`（發佈）。`wrangler.toml` 與 `worker.mjs` 改讀 `S3_BUCKET`／`S3_REGION`＋Secrets `S3_READ_KEY_ID`／`S3_READ_SECRET`。

**發佈腳本的安全設計**：
- 金鑰只從 `.env.local`／環境變數讀，**值絕不印出來**（缺變數時只列變數名稱，exit 3，跟 `cloudflare-config.ps1` 的 skipped 一樣；錯誤訊息會遮掉 `AKIA…`）。
- `--dry-run` 完全不連 AWS、不需要金鑰。
- 只傳內容有變的檔（ETag＝壓縮後 MD5；gzip 用固定 mtime，所以沒變的檔每次壓出一樣的位元組）；**全部傳完才刪舊物件、最後才寫 `failover-manifest.json`**（它是「這一版完整了」的標記）；一次要刪超過一半舊物件就拒絕（`--force` 才放行），避免 bundle 壞掉時把備份清空。
- `--min-interval-hours N`：不到 N 小時不重傳（每次 build 的 HTML 都不同，會重傳約 1,200 個 HTML）；狀態檔 `data/failover-publish.json`。
- 寫入與讀取分兩個 IAM 使用者：Worker 上只放唯讀金鑰。

本機驗證（沒有任何 AWS 連線）：`simulate.mjs` 起假原站＋**假 S3**，用正式的 `publishBundle` 把真實 bundle（1,741 檔）傳進去、再用正式的 `createS3Backup` 讀出來，13 個情境與 12/07 結果相同；第二次發佈 0 檔上傳、1,741 檔跳過。vitest 32 個（含 SigV4 向量、中文檔名 key 編碼、列表分頁、路徑穿越、刪除保護、金鑰錯誤不洩漏 secret）。
**沒驗證的**：真的 S3／Cloudflare 環境（簽名在真 S3 上是否被接受——向量測試涵蓋了簽章演算法，但 region／host 組合、`Content-Encoding: gzip` 在 Worker 的解壓行為、`cf.cacheTtl` 都要第一次實機上傳與強制演練時確認）。

## 0. 結論

- **推薦方案 A（縮小版）**：Cloudflare Pages 放同一版 build 的靜態備份＋一支 Worker 掛在 `kbs0830.com/*`，原站逾時或回 5xx（含 Tunnel 斷線的 530）就改給 Pages。不用 Azure。
- **能保住的頁面**：919 頁完整靜態頁（○ 靜態＋● 預先產生，含中／英／日、blog、projects、tools 的靜態工具頁）＋14 個靜態檔（favicon、robots、sitemap、feed、llms.txt…）。**49 個 ƒ 即時路由與 72 個串流頁外殼不保**（雷達、航班、天氣、匯率等「即時資料」本來就沒有備援意義）。
- **成本**：0 元。要使用者做的事：建一個 Pages 專案＋一組 token＋把 Worker 掛上路由（約 20 分鐘）。
- **風險最高的一點還沒驗證**：真的拔掉 Tunnel 時，Worker 的 `fetch()` 拿到的是 530 回應還是例外——原型兩種都處理了，但要在實機演練確認（見 §6 步驟 7）。

## 1. 現況：桌機斷電或斷網，訪客看到什麼

| 情況 | 訪客看到 | 依據 |
|---|---|---|
| cloudflared 沒連上（斷電、斷網、服務沒起來） | Cloudflare 的錯誤頁（Tunnel 斷線通常是 **530＋error 1033**）；**沒有快取過的頁面**才會這樣 | 11/09 文章 `tunnel-down-four-days`（斷了 4 天，只有 watchdog 自己連得進來）；錯誤碼 530／1033 是 Cloudflare 一般行為，**這台實際畫面沒有重現過（?）** |
| 已被 Cloudflare 邊緣快取的頁面 | 照常顯示（快取規則已存在，`cloudflare-config.ps1` 第 5 項） | `kbs-integrations parts/03.md`。快取是**各邊緣節點各自**的，沒人訪問過的節點是空的；部署後 `-Purge` 也會清掉 |
| 維修模式（`maintenance.flag`） | `server.js` 的 503 維修頁（琥珀色圖示） | `scripts/server.js:131` |
| 回訪過的人 | Service Worker（`public/sw.js`）：讀過的文章、`/offline.html` | `public/sw.js` |

**現有「離線頁」可重用的**：`public/offline.html`（Service Worker 用，文字是「你自己的網路不通」，不適合直接拿來講「主機離線」，所以另寫 `scripts/failover/failover-miss.html`）、`server.js` 的維修頁（只在 Node 活著時才出得來，主機斷電時沒用）。

## 2. 方案比較

| | A：Pages 靜態備份＋Worker | B：只放一頁「暫時離線」＋幾個靜態工具 | C：Azure 當第二來源 |
|---|---|---|---|
| 保住多少 | 919 頁（約 9 成可靜態的內容） | 1 頁＋手選的幾頁 | 理論上整站，實際要複製整個執行環境 |
| 成本 | 0（見下） | 0 | 學生額度每年 $100；常駐 App Service＋流量切換（Front Door／Traffic Manager）可能吃光（?，沒查價格） |
| 使用者要做 | 建 Pages 專案、token、Worker 路由 | 同 A（B 還是需要 Worker 才會切過去） | 建 Azure 訂閱／資源、部署整個 Next server、資料同步、DNS／切換機制 |
| 維護負擔 | 每次部署多一步「抽靜態＋上傳」；Worker 幾乎不動 | 很低，但頁面少了價值也低 | 最高：`data/`（SQLite、快取）、排程資料更新、環境變數、Node 版本、Ollama 都要在兩邊維持；兩邊資料不一致 |
| 正常時的速度 | Worker 多一跳（見下） | 同 A | 取決於切換機制；DNS 層切換沒有額外跳數但切換慢（TTL） |
| 動態功能 | 隱藏（原本就不在備份） | 沒有 | 可以有，但只要資料不同步就是舊資料 |

**為什麼選 A**：B 是 A 的子集（A 的「備份裡沒有這頁」就是 B 的狀態頁），做了 A 就同時有 B。C 要為了「雷達、航班」這類本來就依賴桌機本地資料的功能複製整個環境，投入最大、效益最小；而且網站的服務是個人作品集，停機一小時可接受，要保的是「內容頁還看得到」。

**Worker 免費額度（官方文件，2026-12-07 查）**：每天 100,000 次請求（超過回 error 1027）、每個請求 10 ms CPU（不含等網路）、子請求 50。靜態資產請求免費不限量。
Pages／靜態資產的檔案數（2 萬）與單檔 25 MiB 上限：本次搜尋沒查到官方頁，**採用待辦與任務書給的數字，上線前請再核對一次**。

**請求量估算**（`data/cloudflare-daily.json`，174 天）：中位數 721／天，近 7 天約 7 萬／天，近 30 天有 3 天超過 10 萬（11/30：132,340、12/01：187,439、12/03：132,834）。Worker 掛 `kbs0830.com/*` 會數到**全部**請求（含 `/_next/static`、圖片、API）。
→ 路由設 **`failure_mode = fail_open`**：超額的那幾天 Worker 自動被略過、請求直接送原站，網站照常（只是那天沒有備援）。想少用額度：另外加幾條「不跑 Worker」的路由（`/_next/image*` 這類不需要備援的），上線第一週看 Workers 後台的實際次數再調。

**正常時的速度**：正常路徑只多一次 Worker 呼叫＋`fetch(request)`（回傳原站 Response，不讀 body、不改標頭），Cloudflare 快取照常生效（Worker 的 `fetch` 會經過同一區的快取）。多出的延遲**沒有實測（?）**；官方說法是 Worker 跟請求在同一個邊緣節點執行、通常是個位數毫秒。上線後用 `curl -w "%{time_starttransfer}"` 在 Worker 前後各量 20 次比（步驟 8）。

## 3. 可行性量測（正式站現在的 build：`.live/.next-a`，commit `951fc304`）

來源：`prerender-manifest.json`＋每頁 `.meta`（有 `postponed`＝串流頁外殼）。工具：`node scripts/failover/build-bundle.mjs --slot <槽> --measure`。

| 類別 | 數量 | HTML 大小 | 備援怎麼處理 |
|---|---|---|---|
| ○ 靜態＋● 預先產生（完整靜態頁） | **919** | 538 MB（gzip 後約 98 MB） | 全放 |
| ◐ 串流頁外殼（`postponed`） | 88（其中 /admin 16 個）→ 非 admin 72 | 13.8 MB | **不放**（`--shells` 可放）：即時資料區塊在備援裡會永遠停在載入中，不如回「這頁需要即時資料」 |
| ƒ 即時（49 個 API／`/go`／`/mcp`／`/tools/flight-time`） | 49 | — | 不放；Worker 回乾淨的 503 JSON |
| `/_next/static`（同版 JS／CSS／字型） | 226 檔 | 11.0 MB | 放（HTML 引用的就是它們） |
| `public/` | 294 檔 | 31.0 MB | 放（2026-12-13 起沒有超過 25 MiB 的檔；原本的 `models/food/yolox_s.onnx` 已移除） |
| 靜態 route（favicon、robots.txt、sitemap.xml、feed.xml、llms.txt…） | 14 | 極小 | 放；OG 圖（約 400 個）與 `/md/` Markdown 版不放（爬蟲用，離線一小時沒影響） |
| **總計** | **1,457 檔** | **約 558 MB**（目錄實測 558M） | 檔案數遠低於 2 萬；沒有超過 25 MiB 的 HTML（最大是首頁 1.16 MB） |

大頭在哪（完整靜態頁，MB）：`/tools` 147（254 頁）、`/en/tools` 138（240）、`/ja/tools` 89（159）、`/blog` 69（111）、`/en/blog` 46（76）、`/projects` 10、`/en/projects` 10。每頁 HTML 平均約 580 KB，是因為 RSC payload 與 inline CSS 都內嵌（`/accessibility`：style 147 KB＋script 362 KB）。

**⚠️ 兩個會影響營運的數字**
1. **每次 build 的 HTML 全部不同**（實測同一個 commit 的 a／b 兩槽 md5 不同，頁面內嵌 BUILD_ID）→ Pages 的內容雜湊去重幫不上忙，**每次上傳約 558 MB**。所以不能「每次部署都推」：設計成**最多每 6 小時推一次、而且只在部署健檢通過後**（見 §5）。備份舊 6 小時沒問題，因為備份是自洽的（HTML 與它引用的 chunk 同一版）。
2. 縮小版選項（若上傳太慢）：`ja/tools`、`en/tools` 的天氣月份頁等排除 → 約剩 245 MB（只放中文 413 頁）。`build-bundle.mjs` 還沒做 `--exclude`，要的話再加。

## 4. 原型（`scripts/failover/`）

```
core.mjs          Worker 核心：判斷／分類／橫幅／斷路器／createHandler（純函式，依賴用參數傳入）
worker.mjs        Cloudflare 進入點（只接 fetch 與環境變數；Worker 自己出錯時退回直接問原站）
wrangler.toml     設定（路由先註解掉；workers_dev = false）
build-bundle.mjs  從 build 輸出抽出要上傳到 Pages 的資料夾（--measure 只量不寫）
failover-miss.html 「這頁備援模式沒有」的說明頁（備份裡找不到頁面時用，503）
simulate.mjs      本機模擬：假原站（ok／530／503／500／逾時／重設）＋假 Pages＋handler，印結果表
failover.test.ts  18 個 vitest
```

**行為（對照 `failover.test.ts`）**

| 請求 | 原站正常 | 原站掛了（逾時／例外／5xx） |
|---|---|---|
| 頁面 GET／HEAD | 原樣回傳，不加任何標頭 | Pages 的同路徑頁＋`X-Failover: 1`＋`X-Failover-Reason`＋`Cache-Control: no-store`＋補回安全標頭（含 CSP）；備份沒有這頁 → 503＋`Retry-After: 300`＋`noindex`＋說明頁 |
| `/_next/static/*`、字型、圖片 | 原樣 | Pages 有就給（`immutable` 長快取），沒有 404 |
| Next 客戶端換頁／預取（`rsc: 1`、`?_rsc=`） | 原樣 | 503（Next 會退回整頁導覽，拿到備份頁） |
| 上報 POST（web-vitals、events、presence、csp-report、feedback） | 原樣 | 204（資料本來就收不到，避免 console 滿紅字） |
| `/api/*`、`/mcp`、`/go/`、`/admin`、`/login`、其他 POST | 原樣 | 原站剛掛時：**原樣回原站的錯誤**（不遮掉真實狀況）；斷路器開著時：乾淨的 503 JSON |

- **判斷**：逾時 10 秒、連線例外、任何 5xx（含維修模式的 503）。502／503／504／520–530 或例外會**開斷路器 15 秒**（這段時間的請求直接給備份、不再每個訪客等一次逾時；之後放一個請求去探，原站好了就自動恢復）。單頁 500（程式錯誤）只備援那一頁、不開斷路器。
- **橫幅**：頁面最上面一行小字「目前是備援模式 · 網站主機暫時離線，部分即時功能已隱藏」（中／英／日照網址前綴）。
- **⚠️ 實測踩到的坑**：一開始把 `<div>` 塞進 `<body>`、`<html>` 加 `data-failover`——React hydration 把它們**全部清掉**（只有 `<head>` 裡的 `<style>` 活下來）。改成只在 `</head>` 前塞一段 `<style>`，用 `body::before { content: "…" }` 顯示橫幅（偽元素不是 DOM 節點，React 看不到），同一段 CSS 也負責隱藏 `[data-failover-hide]`、`[data-live]`。頁面用真瀏覽器載入（備份 → Worker → 頁面 hydrate 正常，橫幅在導覽列上方、深色模式有對應色）。
- **隱藏動態功能**：目前只有約定（元件加 `data-failover-hide`／`data-live`）。串流頁不在備份裡，所以大部分動態區塊根本不會出現；首頁／靜態頁裡還有哪些 client 元件會打 `/api`（訪客統計、Spotify、頁尾即時資料）要逐一補標記，列在 §7。
- **Worker CPU**：備援時要讀 HTML 字串再塞 `<style>`；最大頁（首頁 1.16 MB）在 Node 上 decode＋注入 ≈ 1.0 ms、含 `Response.text()` ≈ 2.5 ms。免費額度 10 ms CPU，**餘裕夠但 Workers 的 CPU 數字會不同（?）**，`wrangler dev`／上線後看 Workers 後台的 CPU time。
- **安全（自動審查抓到、已修）**：請求網址 `//evil.com/x` 的 pathname 是 `//evil.com/x`，`new URL(path, PAGES_ORIGIN)` 會當成 protocol-relative URL 解析到別人的網站（SSRF）。修法：`backupPath` 把開頭多個斜線收成一個（含 `/.//evil.com` 這種 dot segment 正規化後的寫法）；`worker.mjs` 的 `fetchBackup` 再檢查解析後的 origin 必須等於 Pages，不然回 400。測試已加。
- **CSP**：Next 的標頭是 server 送的、不在 `.html` 裡，所以 Worker 補回同一組（`SECURITY_HEADERS`）。測試會比對 `next.config.ts` 的 `contentSecurityPolicy()` 裡所有外部網域都在 Worker 的 CSP 裡。注意兩份要同步（改 `next.config.ts` 的 CSP 時一起改 `core.mjs`，測試會擋漏網域，但擋不了其他指令的差異）。

**本機驗證結果**（`node scripts/failover/simulate.mjs <bundle>`，用正式站目前 build 抽出的 558 MB 資料夾，假原站＋假 Pages 照 Pages 規則服務）：

| 情境 | 結果 |
|---|---|
| 原站正常 | 200、原站內容、無 `X-Failover` |
| Tunnel 斷線（530） | 200、備份、`X-Failover: 1`、原因 530、有橫幅 |
| 維修頁 503 | 200、備份、原因 503 |
| 原站逾時 | 200、備份、原因 unreachable（等了逾時的 ~0.5 s） |
| 斷路器開著 | 200、備份、原因 breaker、**不再問原站（hits 數不變）**，21 ms |
| 連線被重設 | 200、備份、原因 unreachable |
| 備份沒有的頁（/radar） | 503＋Retry-After 300＋noindex＋說明頁 |
| 靜態檔（/favicon.ico） | 200 |
| RSC 換頁／上報 POST／API | 503／204／503 JSON |
| 原站恢復 | 200、原站、無 `X-Failover` |

**沒驗證的**：沒有用 `wrangler dev`／miniflare（專案沒裝，也不手動裝）。Worker 在真正 Cloudflare 環境裡 `fetch(request)` 遇到 Tunnel 斷線的行為（530 回應 vs. 例外）、`failure_mode`、實際 CPU 時間、Pages 的 pretty URL 對中文路徑（`/blog/tags/<中文>`）的處理，都要上線演練確認。

## 5. 上線後的運作設計（第二階段實作）

1. **何時推 Pages**：`deploy.ps1` 健檢通過、commit 之後，**背景**執行 `scripts/failover/publish.ps1`（待寫）：距離上次成功推送 < 6 小時就略過；先 `build-bundle.mjs` → `wrangler pages deploy`；失敗只寫 log＋寄信（沿用 `cloudflare-config.ps1` 的 1 天冷卻），**絕不擋部署**。用鎖避免跟下一次部署的 build 同時吃 CPU／頻寬（上傳 558 MB）。
2. **同一版**：`failover-manifest.json` 記錄 commit 與時間；`/status` 或 `/admin/ops` 之後可以顯示「備援版本落後原站幾個 commit／幾小時」。
3. **監控要配合**（第二階段，現在沒動）：`.github/workflows/uptime.yml` 目前看到 503＋維修標記算正常、看到 200 算正常——**備援模式會回 200，會把「桌機掛了」藏起來**。要改成：回應有 `X-Failover` 標頭就算「降級」並寄信。watchdog 檢查的是 localhost，不受影響。
4. **回滾**：Worker 路由刪掉一條（dashboard → Workers Routes → 刪除 `kbs0830.com/*`，或 `wrangler delete`）就等於沒有這個系統，請求直接走原本的路徑；Pages 專案留著不影響任何事。停站風險：只有「加路由的那一瞬間」，Worker 自己出錯時 `worker.mjs` 會退回直接問原站。
5. **Cloudflare 設定漂移檢查**：路由與 Worker 的設定不在 `cloudflare-config.ps1` 管理範圍，之後可以加第 6 項檢查「路由存在」。

## 6. 使用者要做的事（上線前；每一步完成後回我結果）

> 都不會讓網站停機，步驟 6 之前的任何一步出錯都可以直接放棄，網站完全不受影響。

**步驟 1：建 Pages 專案（direct upload，不連 GitHub）**
1. 瀏覽器開 <https://dash.cloudflare.com> → 左側 **Workers & Pages** → **Create** → **Pages** → **Upload assets**。
2. Project name 填 `kbs0830-failover` → **Create project**。會看到「Upload your project assets」頁，**先不用上傳**，直接離開（上傳由我們的腳本做）。
3. 回到 Workers & Pages 清單，應該看到 `kbs0830-failover`，網址 `https://kbs0830-failover.pages.dev`。把實際網址抄給我（名稱被占用時 Cloudflare 會自動加後綴）。
- 出錯：「Project name already exists」→ 換 `kbs0830-failover-2`，並告訴我；找不到 Upload assets → 畫面改版，把截圖給我。

**步驟 2：建 API token（只開兩個權限）**
1. 右上頭像 → **My Profile** → **API Tokens** → **Create Token** → 最下面 **Create Custom Token**。
2. Token name：`kbs0830-failover`。
3. Permissions 加兩列：`Account` → `Cloudflare Pages` → `Edit`；`Account` → `Workers Scripts` → `Edit`。
4. Account Resources：Include → 你的帳號。Zone Resources：**這個 token 不需要 Zone 權限**，不要加（Workers Routes 的權限在步驟 6 另外處理，見下）。
5. **Continue to summary** → **Create Token**。畫面只顯示一次的 token 字串，**不要貼到聊天**，直接複製。
- 出錯：看不到 `Workers Scripts`→ 確認選的是 `Account` 層而不是 `Zone` 層。

**步驟 3：把 token 放進 `.env.local`（桌機 `%USERPROFILE%\Desktop\kbs0830_web-master\.env.local`）**
新增三行（變數名稱固定，值自己填；Account ID 在 dashboard 右側欄或 Workers & Pages 概覽頁）：
```
CLOUDFLARE_FAILOVER_TOKEN=<步驟 2 的 token>
CLOUDFLARE_ACCOUNT_ID=<帳號 ID>
CLOUDFLARE_PAGES_PROJECT=kbs0830-failover
```
完成後只回我「放好了」，不要貼值。

**步驟 4：路由權限（一個 Zone 權限）**
Worker 路由要 `Zone` → `Workers Routes` → `Edit`（限 `kbs0830.com`）。**建議：先不要給這個權限**，路由由你在 dashboard 手動加（步驟 6），這樣腳本就永遠碰不到「接管全站流量」的開關。

**步驟 5：我這邊做（你不用動）**：用 `npx wrangler@4`（臨時下載，不寫進 `package.json`，不碰 `pnpm install`）上傳備份資料夾、部署 Worker（**先不加路由**）。完成後我會給你 `https://kbs0830-failover.pages.dev` 與 Worker 預覽的網址，你開瀏覽器看備份頁有沒有「目前是備援模式」那行。

**步驟 6：加路由（接管流量；唯一會碰到線上的一步）**
1. dashboard → **Workers & Pages** → `kbs0830-failover`（Worker）→ **Settings** → **Domains & Routes** → **Add** → **Route**。
2. Zone：`kbs0830.com`；Route：`kbs0830.com/*`；**Failure mode：Fail open**（務必）→ Save。
3. 立刻確認正常路徑沒壞：`curl -sI https://kbs0830.com/ | findstr /i "HTTP x-failover cf-cache-status"`，應該是 `HTTP/2 200`、**沒有** `x-failover`。
- 出錯／網站怪怪的：同一頁把這條 Route **Delete**，10 秒內恢復原狀（回滾）。

**步驟 7：強制演練（不碰桌機）**
`curl -sI "https://kbs0830.com/blog?__failover=1"` → 應該 `x-failover: 1`、`x-failover-reason: forced`、`cache-control: no-store`；瀏覽器開同網址看到最上面那行小字。
- 演練完把 `wrangler.toml` 的 `FORCE_FAILOVER_ALLOWED` 改成 `"0"` 再部署一次（強制備援只會給備份、不會抓外部網址，但沒必要常開）。
- 沒有 `x-failover`：Worker 沒接到流量（路由 pattern 打錯？）；出現 `1027` 錯誤頁：超過免費額度又沒開 fail open → 回步驟 6 檢查 Failure mode。

**步驟 8：真的斷線演練（選一個不會有人用的時段，單次 < 5 分鐘）**
1. 管理員不用：`Stop-ScheduledTask Cloudflared`（名稱以 `Get-ScheduledTask` 為準）。
2. 等 30 秒，`curl -sI https://kbs0830.com/tools` 與 `curl -sI https://kbs0830.com/radar`：前者 `x-failover: 1`＋有備份頁，後者 503 說明頁；`x-failover-reason` 應該是 `530`（若是 `unreachable` 代表 Worker 拿到的是例外而不是 530，行為一樣，只是記錄下來）。
3. `Start-ScheduledTask Cloudflared`，30 秒後 `curl -sI https://kbs0830.com/` 應該回到沒有 `x-failover`。
- 超過 5 分鐘還沒恢復：先照 `kbs-ops` 的流程重啟，再回我；同時可以把 Route 刪掉排除 Worker 因素。
- 順便量延遲：Route 加之前與之後各 `curl -s -o NUL -w "%{time_starttransfer}\n" https://kbs0830.com/` 跑 20 次，回我兩組平均。

## 7. 還沒做／第二階段清單

1. `publish.ps1`＋`deploy.ps1` 接上（§5.1），含 6 小時防抖與鎖。
2. `uptime.yml` 看 `X-Failover`（§5.3）。
3. 逐一標記首頁與靜態頁裡會打 `/api` 的 client 元件（`data-failover-hide`），用備份頁跑一次 console 錯誤檢查（備份頁載入時 `/api/visitor-stats` 與一堆 `?_rsc=` 預取會 503，**不是壞掉**，但元件要有對應的降級畫面）。
4. 一篇文章（自架網站維運系列第 6 篇）：做完上線演練後才寫，只寫實測過的數字。
5. 決定是否改用 Workers Static Assets 取代 Pages（`core.mjs` 的 `fetchBackup` 已經抽象，只需換 `worker.mjs` 那一行）：官方近年的方向是把靜態資產放進 Worker 本身，免費額度的檔案數／單檔上限相同（?，沒查）；好處是只要一個 Worker、不用 Pages 專案與 Pages token。
6. 縮小版（`--exclude`）與 `/en`、`/ja` 工具頁是否都要備援。
7. 被 Pages 拒絕的檔名（中文路徑、`[`、`(` 字元）要實機上傳一次才知道（?）。

## 8. 參考

- 官方 Workers 限制：<https://developers.cloudflare.com/workers/platform/limits>
- 相關文章：`tunnel-down-four-days`（斷線 4 天）、`zero-downtime-deploy-front-door`（雙槽部署）、`nextjs-cache-components-traps`（◐／ƒ 的意思）
