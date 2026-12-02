# 小工具整併方案（2026-12-02）

使用者原話：「你的小工具可以合併的盡量合併，你不要散落一堆無用的東西」。
待辦：t:小工具整併。**數字來源**：站內統計＝`data/visits-detail.json`（`/tools` 總覽「最常用」同一份，`readToolViews` 的算法）、Search Console＝`data/search-console.json`（11/01–11/28 的頁面前 20 名）。唯讀。

> ⚠️ 數據很薄：站內統計目前只有 **8 天**（11/25–12/02），30 天視窗等於全部；Search Console 只列前 20 個頁面。
> 所以「0 次」只能說「這 8 天沒人用」，不是長期結論。判斷主要靠「同主題、會一起用」，數據只用來擋「不要動有曝光的網址」。

## 結果

**小工具入口（TOOL_PAGES）53 → 44 個（-9；其中 `/tools/` 底下 48 → 39），舊網址全部 308 轉到合併頁的對應分頁，沒有轉址迴圈。**
（天氣 9 城＋滑雪由別的工人在合、交通由別的工人在做——不算在內，也不動；合完之後數字還會再降。）

| 合併後的頁（分頁） | 併進來的舊網址（308 → ） | 語言 |
|---|---|---|
| `/tools/japan-tax` 日本消費稅・退稅（#tax、#refund） | `/tools/tax-free` → `#refund` | 中・英・日 |
| `/tools/jpy` 日幣換匯（#compare、#card） | `/tools/yen-card` → `#card` | 中・英 |
| `/tools/metar` METAR・Squawk（#metar、#squawk） | `/tools/squawk` → `#squawk` | 中・英 |
| `/tools/timestamp` 時間戳記・Base64・Cron（#timestamp、#encode、#cron） | `/tools/encode` → `#encode`、`/tools/cron` → `#cron` | 中・英 |
| `/tools/csp` 自架網站檢查（#csp、#tunnel-config、#task-xml、#ps1-encoding、#tailwind-v4-vars） | `/tools/tunnel-config`、`task-xml`、`ps1-encoding`、`tailwind-v4-vars` → 各自的 `#<slug>` | 中・英 |

英文版舊網址（`/en/tools/<slug>`）一樣轉；日文只有 `tax-free` 有日文版，`/ja/tools/tax-free` → `/ja/tools/japan-tax#refund`。
有 Search Console 曝光的網址（`japan-tax` 24、`jpy` 8）都是「留下來的那頁」，網址沒變；被併掉的 9 個網址在 11 月都是 0 曝光。

### 為什麼這樣併、沒併什麼
- **併的標準**：同主題、同一個人在同一個情境會一起用（換錢＋逛街速算、消費稅＋退稅、看機場電報＋看雷達代碼、寫程式貼一串東西翻譯、自己架站踩的坑）。
- **沒併的**：`airport-distance` 系列（航線頁大量曝光）、天氣（別的工人）、交通（別的工人）、`water-hardness`／`election-map`／`kaohsiung-accidents`（地圖）、`ai-crawlers`（已經是 2 分頁）。
- **`contrast`、`vram`、`power-cost` 沒併進「自架網站檢查」**：對比度是設計、vram 是本機 AI、電費是估算，跟「貼設定檔檢查」不同動作，硬塞會讓分頁列變長（手機 5 個分頁已經是上限）。
- **日幣與購物稅沒有併成同一頁**：日幣比價頁很長（手機約 3 個畫面），再塞 4 個分頁會讓第一屏看不出有什麼；兩頁互相連結。

### 技術做法（給之後看的人）
- `Tabs` 加 `syncHash`：點分頁把 `#<key>` 寫進網址（丟掉查詢參數）；`hashchange` 也會切分頁（頁內 `<a href="#refund">` 有用）。
- 兩個計算機網址參數同名（消費稅與退稅的 `yen／mode／rate`）：`lib/client/tab-params.ts` 的 `ownParams`（各認自己那一頁的參數）＋`replaceQuery`（改查詢參數時保留 `#hash`）。
- 開發類頁面：`pages/*View.tsx` 加 `embedded` 模式（只畫工具＋說明，不包 PageShell／FAQ／JSON-LD），合併頁 `DevConvertView`、`ServerChecksView` 組分頁。
- FAQ：`tool-faq.ts` 把被併掉的 key 搬進留下來的 key（整頁只輸出一個 `FAQPage`）；單元測試上限 8 → 24 題。
- `tool-views.ts` 的 `MERGED`：舊網址的瀏覽數算進新頁（`/tools` 總覽「最常用」不掉）。
- 站內清單全部同步：`site-map.ts`（TOOL_PAGES）、`tools-overview.ts`、`tool-en*.ts`／`tool-ja.ts`、`i18n/config.ts`（HAS_ENGLISH／HAS_JAPANESE）、`related.ts`、`next.config.ts` redirects、`e2e-map.json`、sitemap／llms.txt／Ctrl+K／首頁入口都從 TOOL_PAGES 產生所以自動跟上。

## 整併前 `/tools/` 底下全部工具盤點

欄位：近 30 天（實際 8 天）站內瀏覽數｜Search Console 曝光／點擊（11 月）｜英文／日文版。「建議」見最右欄。

| 工具 | 用途 | 瀏覽（近 30 天） | SC 曝光／點擊 | EN | JA | 建議 |
|---|---|---|---|---|---|---|
| `ai-crawlers` | AI 爬蟲／UA 檢查 | 0 | 0／0 | ✓ | — | 保留（已 2 分頁） |
| `air-travel-stats` | 訪日旅客統計 | 0 | 0／0 | ✓ | — | 保留（開放資料） |
| `airport-distance` | 機場距離／幾點到 | 27 | 47／0 | ✓ | ✓ | 保留（大量曝光，不動） |
| `airport-to-city` | 機場到市區 | 0 | 0／0 | ✓ | — | 保留（機場，不動） |
| `area` | 坪・畳・㎡ | 1 | 0／0 | ✓ | — | 保留（日本租屋，主題相符） |
| `contrast` | WCAG 對比度 | 0 | 0／0 | ✓ | — | **低價值候選** |
| `cron` | Cron 翻白話＋下 5 次 | 0 | 0／0 | ✓ | — | 已合併 → timestamp#cron |
| `csp` | CSP 標頭解讀 | 2 | 0／0 | ✓ | — | 保留（接收 4 個檢查工具） |
| `direct-flights-japan` |  | 0 | 0／0 | ✓ | — | 保留（機場，不動） |
| `election-map` | 選舉地圖 | 8 | 0／0 | — | — | 保留（地圖，不動） |
| `encode` | Base64／URL／JWT 解碼 | 0 | 0／0 | ✓ | — | 已合併 → timestamp#encode |
| `era` | 令和／民國／西元 | 1 | 0／0 | ✓ | — | **低價值候選** |
| `flight-poster` | 航線海報 | 2 | 0／0 | ✓ | — | 保留（2 次瀏覽、旅行主題；觀察） |
| `flight-time` |  | 0 | 0／0 | — | — | 11/30 已併進 airport-distance#arrival（只剩轉址） |
| `fukuoka-day-trips` | 福岡一日遊 | 0 | 0／0 | ✓ | — | 保留 |
| `fukuoka-weather` | 天氣＋穿搭 | 22 | 27／3 | ✓ | ✓ | 天氣組（別的工人，有曝光） |
| `hiroshima-weather` | 天氣＋穿搭 | 0 | 0／0 | ✓ | ✓ | 天氣組（別的工人） |
| `japan-entry` | 入境懶人包 | 0 | 0／0 | ✓ | — | 保留 |
| `japan-new-year` | 年末年始 | 0 | 0／0 | ✓ | — | 保留（季節型） |
| `japan-tax` | 消費稅 税抜／税込 8%／10% 換算 | 2 | 24／0 | ✓ | ✓ | 保留（接收 tax-free，有曝光） |
| `jp-holidays` | 日本假日 | 0 | 0／0 | ✓ | ✓ | 保留 |
| `jpy` | 日幣換匯比價（5 家銀行現鈔牌價） | 4 | 8／0 | ✓ | ✓ | 保留（接收 yen-card，有曝光） |
| `kanji-jp` | 日文漢字＋N5 | 0 | 8／0 | ✓ | — | 保留（已含 N5；有曝光） |
| `kaohsiung-accidents` | 高雄事故地圖 | 2 | 0／0 | ✓ | — | 保留（地圖，不動） |
| `kyoto-weather` | 天氣＋穿搭 | 0 | 0／0 | ✓ | ✓ | 天氣組（別的工人） |
| `metar` | METAR 電報翻白話 | 4 | 0／0 | ✓ | — | 保留（接收 squawk） |
| `nagoya-weather` | 天氣＋穿搭 | 0 | 0／0 | ✓ | ✓ | 天氣組（別的工人） |
| `okinawa-weather` | 天氣＋穿搭 | 0 | 0／0 | ✓ | ✓ | 天氣組（別的工人） |
| `osaka-weather` | 天氣＋穿搭 | 0 | 0／0 | ✓ | ✓ | 天氣組（別的工人） |
| `plug-check` | 電器電壓插頭 | 1 | 0／0 | ✓ | ✓ | 保留 |
| `power-cost` | 自架電費 vs VPS | 4 | 0／0 | ✓ | — | 保留（4 次，自架主題、文章引用） |
| `ps1-encoding` | PowerShell .ps1 編碼檢查 | 2 | 0／0 | ✓ | — | 已合併 → csp#ps1-encoding |
| `rent-cost` | 日本租屋初期費用 | 0 | 0／0 | ✓ | ✓ | 保留（日本租屋） |
| `romaji` | 羅馬字 | 0 | 0／0 | ✓ | — | **低價值候選** |
| `sakura` | 櫻花 | 0 | 0／0 | ✓ | ✓ | 保留（季節型） |
| `sapporo-snow-festival` | 雪祭 | 0 | 0／0 | ✓ | — | 保留（季節型） |
| `sapporo-weather` | 天氣＋穿搭 | 0 | 0／0 | ✓ | ✓ | 天氣組（別的工人） |
| `sendai-weather` | 天氣＋穿搭 | 0 | 0／0 | ✓ | ✓ | 天氣組（別的工人） |
| `ski-weather` | 天氣＋穿搭 | 0 | 0／0 | ✓ | — | 天氣組（別的工人） |
| `squawk` | 轉頻碼 7500／7600／7700 解讀 | 1 | 0／0 | ✓ | — | 已合併 → metar#squawk |
| `tailwind-v4-vars` | Tailwind v4 方括號變數 bug 檢查 | 2 | 0／0 | ✓ | — | 已合併 → csp#tailwind-v4-vars |
| `taiwan-fukuoka` | 台灣飛福岡班機 | 3 | 0／0 | ✓ | ✓ | 保留 |
| `task-xml` | 排程工作 XML 翻白話 | 0 | 0／0 | ✓ | — | 已合併 → csp#task-xml |
| `tax-free` | 2026/11 新制退稅試算 | 1 | 0／0 | ✓ | ✓ | 已合併 → japan-tax#refund |
| `timestamp` | Unix 時間戳轉台北時間 | 1 | 0／0 | ✓ | — | 保留（接收 encode、cron） |
| `tokyo-weather` | 天氣＋穿搭 | 0 | 0／0 | ✓ | ✓ | 天氣組（別的工人） |
| `tunnel-config` | Cloudflare Tunnel config 檢查 | 0 | 0／0 | ✓ | — | 已合併 → csp#tunnel-config |
| `vram` | 本機 LLM 顯存估算 | 2 | 0／0 | ✓ | — | **低價值候選**（2 次，但是本機 AI 主題，文章有引用） |
| `water-hardness` | 水硬度地圖 | 0 | 0／0 | ✓ | — | 保留（地圖，不動） |
| `yen-card` | 日圓↔台幣速算表，存手機桌布 | 2 | 0／0 | ✓ | — | 已合併 → jpy#card |

（表是整併前的盤點；「已合併」的 9 個網址現在是轉址。`flight-time` 是 11/30 就併掉的舊轉址。「建議」欄寫「保留」不代表沒有再整併空間，見下面「還可以再併」。）

## 低價值候選清單（**沒有刪**，等使用者決定）

標準：這 8 天站內瀏覽 ≤1 次、Search Console 無曝光、跟網站主題（台日旅行、交通、開放資料、開發）關聯弱。

| 工具 | 為什麼列進來 | 如果要處理 |
|---|---|---|
| `contrast`（WCAG 對比度） | 0 次瀏覽、0 曝光；通用設計工具，市面上大把更好的；跟網站主題只有「我自己做設計系統」的間接關係 | 最適合移除，或併進「自架網站檢查」當第 6 分頁（手機分頁列會太擠，不建議） |
| `era`（令和・民國・西元） | 1 次、0 曝光；跟日本旅行有點關係但很窄，搜尋量低 | 可併進 `area`（坪・畳・㎡）成「日本換算」頁（兩個都是單位換算） |
| `romaji`（羅馬字） | 0 次、0 曝光；訂機票填護照名才用得到，用途窄 | 可併進 `kanji-jp` 當分頁（都是日文名字／文字處理） |
| `vram`（顯卡跑幾 B 模型） | 2 次、0 曝光；主題是本機 AI，不在四大主題內，但有文章（`rtx-3070-local-llm-benchmark`）引用 | 留著當部落格文章的配套，或收進 `power-cost` 成「自架算數」 |
| `power-cost`（架站電費 vs VPS） | 4 次、0 曝光；自架主題、多篇文章導流（`vscode-locks-next`、`tunnel-down-four-days`） | 目前不建議動；若要再瘦，可跟 `vram` 併成「自架算數」兩分頁 |
| `flight-poster`（航線海報） | 2 次、0 曝光；有趣但不是工具型需求 | 觀察 |

**若全部都處理**：再少 3～5 個（`contrast` 移除、`era`→`area`、`romaji`→`kanji-jp`、`vram`＋`power-cost` 併一頁），入口會再少 3～5 個（到 **39～41 個**，天氣組不算）。我沒動，因為資料只有 8 天，且 `era`／`romaji`／`vram` 有部落格文章或季節性用途。

## 還可以再併、這次沒做的
- **`japan-entry`＋`japan-new-year`＋`fukuoka-day-trips`＋`sapporo-snow-festival`**：都是「日本旅行指南」型文章頁（不是計算機），可以做成「日本旅行指南」索引頁；但這些頁各有搜尋意圖（入境、年末年始），我判斷分開比較容易排名，沒動。
- **`jp-holidays`＋`sakura`＋`japan-new-year`**：都是「日本什麼時候」的日期型工具，同樣因為各有搜尋意圖沒併。
- 這些要不要併，等 Search Console 累積 28 天以上的資料再決定比較準。
