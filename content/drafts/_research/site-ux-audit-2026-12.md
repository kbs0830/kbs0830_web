# 全站 UI/UX 健檢（2026-12-03）

使用者 12/03：「對阿，全站檢查」。起因是交通工具「頁面排版真的有夠不好使用」，要求圖說取代冷表格、能點能互動。
**這份只有報告，沒改網站程式碼。** 修正要等總機跟使用者確認後再派。

## 怎麼量的

- 對象：正式站 `https://kbs0830.com`，只讀。sitemap 共 928 個網址，抽 **98 頁**：中文頁每個頁面都量（政策頁、作品頁、文章各抽幾頁），同類頁每類抽 1～3 頁（天氣月份頁、航線頁、機場到市區、直飛、滑雪場），英文 9 頁、日文 5 頁。
- 每頁：手機 390×844（觸控模擬）載入一次 → 先捲到底觸發淡入 → 量觸控目標、字級、輸入框字級、表格／圖表數、JS 大小、LCP／CLS → axe（WCAG 2.2 AA）淺色＋深色 → 改寬度 320／768／1280 量橫向溢出 → 截圖。另外桌機 1280 用 Tab 鍵走 25 步看對焦框（4 頁）。
- 截圖 98×5 張（不 commit）：`%TEMP%\claude\d61fbf3431d5c213\3d201a7e-d86a-4f34-a371-00cd155dca43\scratchpad\audit\shots_all\<頁>__{390,390full,390dark,320,1280}.png`，下面表格的「截圖」欄只寫 `<頁>`。檔名規則：`/tools/jpy` → `tools_jpy`，首頁 → `home`。
  原始數據：同資料夾上一層的 `R/`、`o0～o2/`、`o9/` 的 `results.jsonl`，彙整 `sum.txt`。
- 截圖的視覺判讀（第一屏有沒有主要動作、有沒有白話結論、冷表格）交給 Haiku 子代理看 48 頁，我抽查了選舉地圖、`/tools`、台鐵、首頁。標 (?) 的是只從縮圖判斷、還沒實測。
- 限制：Playwright 的 Chromium，不是真手機；觸控目標用 `getBoundingClientRect` 量元素本身，**偽元素擴大的點擊範圍量不到**（例：`Hint` 的 ? 鈕畫面 14px，實際可點 26px）。

### 先講好消息（這些不用修）

| 項目 | 結果 |
|---|---|
| axe WCAG 2.2 AA | 98 頁淺色 **0 個真違規**；深色真載入 0 個（量測中出現的 1.01:1 都是淡入動畫還沒跑完，深色重新整頁載入後也是 0） |
| 橫向溢出 | 98 頁 × 4 種寬度只有 **1 處**：`/en/tools/airport-distance` 在 320 寬時下拉選單寬 357px |
| LCP（實驗室） | 全部 ≤ 2.1 秒，多數 0.65～0.9 秒；CLS 幾乎都是 0 |
| 粗體／強調色 | 全站內文幾乎沒有粗體（只有選舉地圖 14 處）；強調色用量克制，沒有「到處強調」 |
| H1 | 每頁剛好 1 個 |
| 深色模式 | 截圖目測都讀得到 |

**所以問題不在「規格」，在「好不好用」**：找不找得到工具、點不點得到、第一屏看不看得懂。

---

## 總結：全站最嚴重的 5 個問題

1. **工具找不到：兩套分類＋多一層入口＋首頁沒有入口**（高，資訊架構）
   - 右上角選單用 `TOOL_KINDS` 4 類（旅行／日本／寫程式／資料・計算），`/tools` 用 `OVERVIEW_GROUPS` 7 組（日圓・購物／日本旅行・生活／飛機・航班／網站・架站／開發小工具／台灣交通／台灣開放資料）。同一個台鐵工具，選單說是「旅行」，`/tools` 說是「台灣交通」；顯存計算機在選單是「資料・計算」，在 `/tools` 是「開發小工具」。
   - 「機場與航班」「日本旅行指南」「台灣開放資料」是**入口頁**，卻跟一般工具並排，`/tools` 上有兩組各只有 1 個項目；進去要再點一次才到工具，入口頁第一屏只有導覽卡，沒有任何答案（`tools_air-tools`）。
   - 首頁頁首只有「關於／作品／聯絡／記事／登入」，**沒有「小工具」**；訪客多半是從 Google 進工具頁，回首頁之後找不到其他工具。手機版首頁頁首還有「登入」（子頁面 11/29 已經把它移到頁尾的「後台」，首頁的 `NavBar` 沒跟上）。
   - `/en/tools` 307 轉到 `/en#home-tools`，**英文沒有工具總覽頁**；`/tools` 19 個項目裡 13 個掛「新」，標籤失去意義。
2. **觸控目標全站性偏小**（高，無障礙＋拇指）：98 頁每一頁都有 < 44px 的目標（共用元件造成，不是個別頁）。
   - 頁首三顆圖示鈕 40×44、「← 返回」40px 高、頁尾說明頁連結約 24px 高（12px 等寬字）、`/tools` 常用 6 格的連結 23px 高。
   - 個別頁：時間戳「複製」鈕 22×16、滑雪場名稱連結 18px 高、作品／colophon 的「… →」連結 16px 高、入境清單核取方塊 20×20、首頁歷程時間軸可點列 19px 高、地圖縣市色塊 9～22px。
3. **工具頁沒有「先給答案」**（高，使用者原則）：結論放在表單或表格後面、說明文字先於工具本體、長頁（≥ 7 個手機螢幕）。
   - 結論在表格後：日幣比價（「比近 90 天 71% 的日子便宜」在比價表下面）、機場距離（第一屏全是表單）、雷達、訪日統計（結論在圖表後）。
   - 沒有一句話結論：高雄交通事故（4 個大數字沒有解讀）、選舉地圖、滑雪場、櫻花、AI 爬蟲、統計頁。
   - 超長：年末年始 9.7 屏、METAR 9.5、小港航班 9.4、高雄事故 8.9、選舉地圖 8.3、機場距離 7.7、台鐵 6.9。
4. **地圖在手機上不好用，鍵盤也走不了**（高，裝置＋無障礙）：選舉地圖在 320 寬時**第一屏完全看不到地圖**（說明＋三排控制列＋底部面板就佔滿）；高雄事故的點太密看不出熱點；飛行紀錄地圖的機場代碼互相疊；水硬度地圖用 Tab 會走進每個縣市色塊，**對焦時沒有框、順序是亂的**（台東→宜蘭→台北→雲林…），要按幾十下才離開地圖。
5. **小字太多、輸入框會讓 iPhone 自動放大**（中高，可讀性）：全站的分組小標、標籤是 11px（桌機 10px）等寬字＋灰色；`/flights` 有 106 處 < 12px、高雄事故 99、機體図鑑 67、`/stats` 44、訪日統計 40。7 頁的輸入框字級 < 16px，iPhone Safari 點下去會整頁放大：`/blog` 搜尋、`/tools/csp`、`/tools/election-map`、`/tools/flight-poster`、`/tools/metar`、`/tools/thsr`、`/ask/private`。

---

## 導覽與資訊架構建議

### 現況

| 位置 | 現在有什麼 | 問題 |
|---|---|---|
| 首頁頁首（手機／桌機） | kbs0830、關於、作品、聯絡、記事、搜尋、主題、**登入**、選單 | 沒有「小工具」；「登入」對訪客沒用 |
| 子頁頁首（`PageTopBar`） | ← 返回上一層、搜尋、主題、選單 | OK；返回鈕 40px 高 |
| 右上角選單（`SiteIndex`） | 我／旅／本站三欄＋小工具依 4 類全部列出（手機收成一行 details） | 分類跟 `/tools` 不同；「旅 · Travel」放的是飛行紀錄、雷達、機場時刻表（個人紀錄），跟「旅行」工具同名不同義 |
| `/tools` | 搜尋、分類膠囊列（橫捲）、常用 6 格、7 組清單、收藏星號 | 入口頁混在工具裡；常用 6 格跟下面清單重複；「新」太多；膠囊列被切掉沒有捲動提示 |
| 工具頁尾 | 「同類小工具 · 日本全部 19 個 →」＋FAQ | 「同類」用的是 `TOOL_KINDS`，又是第三種說法 |
| 頁尾 | 版權、最後更新、語言、說明頁 7 個、後台 | 字 12px、點擊高 24px；沒有任何導覽（這是使用者 11/29 決定的，選單裡有，不必加回） |

### 建議的新結構（給使用者選，先不要改）

**1. 只留一套工具分類**，選單、`/tools`、工具頁的「同類」都用它。依「訪客要做什麼」分 5 組（希克定律，5～7 組內）：

| 新分組 | 放什麼 | 備註 |
|---|---|---|
| 去日本・錢與購物 | 日幣換匯、消費稅・退稅、租屋初期費用、坪畳・元號 | 搜尋流量最大的一組放第一 |
| 去日本・天氣與行程 | 日本天氣穿搭（9 城）、滑雪場、入境、年末年始、櫻花、雪祭、連假、電器插頭、福岡一日遊、漢字羅馬字 | 把「日本旅行指南」入口頁拆回來，直接列 |
| 飛機與機場 | 台灣⇄福岡直飛、小港航班、機場距離、到市區、直飛日本、METAR・Squawk、航線海報 | 「機場與航班」入口頁拆回來 |
| 台灣交通 | 高鐵、台鐵、捷運、國道客運 | 交通工人重做中，只要確定歸這組 |
| 台灣資料地圖 | 選舉地圖、水硬度、高雄事故、訪日旅客統計 | 「台灣開放資料」入口頁拆回來 |
| 架站・寫程式 | AI 爬蟲、自架網站檢查、時間戳、顯存、電費 | 小眾，放最後 |

（6 組；入口頁三個可以保留網址當「主題頁」給搜尋用，但 `/tools` 不再把它們當一個工具列出、不再多一層。）

**2. 首頁頁首加「小工具」，拿掉「登入」**：手機抽屜與桌機都變成「工具／記事／作品／關於／聯絡」5 項（Hero 的「查看作品」維持）。登入在頁尾「後台」已經有。

**3. `/tools` 卡片**：常用 6 格改成「最常用 3 個」直接放進第一組上方，避免整份清單出現兩次；「新」只留 30 天內真的新增的；分類膠囊列右側加漸層＋露出半顆，或改兩行換行（手機 7 組以內換行只多一行）。每列已經有一句話說明，保留。

**4. 英文 `/en/tools`**：做一頁真的總覽（目前 307 到首頁錨點），日文 `/ja/tools` 已經有。

**5. 跨頁連結**：工具頁尾的「同類小工具」改用新分組；入口頁拆掉後，原本入口頁上的「也可以看」改成每個工具頁尾的「同組其他工具」3～5 個。部落格文章底部連到對應工具（已有部分）。

**6. 「旅 · Travel」選單欄改名**「旅行紀錄」，跟工具的「去日本」區分。

---

## 逐頁（逐類）問題表

嚴重度：高＝會讓人用不下去或找不到；中＝明顯不順；低＝打磨。「標準」對應任務清單的條目：資訊架構／邊界狀態／大眾習慣／視覺層級／無障礙／裝置／效能／白話圖說。

### 共用（一次修好全站受益）

| 位置 | 問題 | 標準 | 嚴重度 | 建議 | 截圖 |
|---|---|---|---|---|---|
| 頁首圖示鈕（搜尋、主題、選單） | 40×44 | 無障礙 | 中 | 改 44×44（負 margin 調回版面） | 任一頁 `__390` |
| 「← 返回…」 | 高 40px | 無障礙 | 中 | 高 44px | `tools_jpy` |
| 頁尾說明頁連結 | 12px 等寬字、點擊高約 24px，「AI」只有 17px 寬 | 無障礙 | 中 | 手機上改 13～14px、行高撐到 44px（或兩欄格狀） | 任一頁 `__390full` 底部 |
| `Hint`（? 說明鈕） | 畫面 14px、可點 26px；9px 問號 | 無障礙 | 低 | 偽元素再擴到 44px；或跟數字一起包成可點區 | `tools_air-travel-stats` |
| 分組小標（`SiteIndex` 的 label、各頁 `text-[11px] font-mono`） | 11px（桌機 10px）＋灰，全站大量 | 無障礙／視覺層級 | 中 | 手機最小 12px，桌機 11px；等寬大寫字距 0.25em 再縮 | `tools`、`home` |
| 所有輸入框 | 7 頁 < 16px，iPhone 會放大 | 裝置 | 中 | 全域：手機寬 `input, select, textarea { font-size: max(16px, 1em) }` | `blog`、`tools_metar` |
| 橫捲膠囊列／分頁列 | 最後一顆被切一半但沒有提示（`/tools`、`/blog` 分類、台鐵 5 個分頁、選舉地圖） | 大眾習慣 | 中 | 共用一個「右側淡出遮罩」樣式；分頁 ≤ 4 顆或換行 | `tools`、`tools_tra`、`blog` |
| 首頁 `NavBar` | 沒有「小工具」、手機仍有「登入」 | 資訊架構 | 高 | 見上面「建議的新結構 2」 | `home__390` |
| 同名按鈕 | 日幣比價 10 顆都叫「複製」、選舉／水硬度地圖每塊都是 path | 無障礙 | 低 | `aria-label="複製 ¥1,000 = NT$208"` | `tools_jpy` |

### 小工具總覽與入口頁

| 頁面 | 問題 | 標準 | 嚴重度 | 建議 | 截圖 |
|---|---|---|---|---|---|
| `/tools` | 兩套分類、入口頁當工具、組只有 1 項、常用 6 格重複、13/19 掛「新」、常用格 23px 高 | 資訊架構／無障礙 | 高 | 見新結構 1、3 | `tools` |
| `/tools` | JS 總量 503KB（首批 194KB，其餘是之後預先載入連結頁） | 效能 | 低 | 清單太長時預先載入只做在可見區，或關掉清單連結的 prefetch | — |
| `/tools/air-tools`、`/tools/japan-guide`、`/tools/open-data` | 第一屏只有導覽卡、沒有答案；多一層點擊；open-data 預先載入後 JS 470KB | 資訊架構／白話圖說 | 中 | 拆回 `/tools` 分組；保留網址就放「今天的一句話」（例：今天台灣飛福岡幾班） | `tools_air-tools` |
| `/en/tools` | 307 到 `/en#home-tools`，沒有英文總覽 | 資訊架構 | 中 | 做英文總覽頁 | — |
| `/ja/tools` | 部分項目是英文名稱、沒有日文說明 (?) | 資訊架構 | 低 | 補日文一句話 | `ja_tools` |

### 日本旅行類

| 頁面 | 問題 | 標準 | 嚴重度 | 建議 | 截圖 |
|---|---|---|---|---|---|
| `/tools/japan-new-year` | 9.7 屏；每天一張大卡、標籤重複（官方公告／需要留意）、來源連結小；沒有單一結論 | 白話圖說／視覺層級 | 高 | 改成「日期 × 開／關」的一條時間軸（點一天展開細節），最上面一句總結（例：「哪幾天大部分店休、哪些照開」，從資料產生） | `tools_japan-new-year` |
| `/tools/jpy` | 白話結論在比價表**下面**；表格字小 | 白話圖說 | 中 | 第一屏：「今天換現鈔最便宜的是哪家、1 萬日幣多少台幣、比近 90 天幾成的日子便宜」＋小折線；表格放後 | `tools_jpy` |
| `/tools/japan-weather`、各城市天氣 | 有結論（做得好）；九城表 9×4、5 日表字小；4.2～5 屏 | 白話圖說 | 低 | 九城表改成溫度條（橫條＋跟高雄比）或摺疊 | `tools_japan-weather` |
| 天氣月份頁（`/tools/tokyo-weather/3` 等） | 有結論；段落長 | — | 低 | — | `tools_tokyo-weather_3` |
| `/tools/ski-weather` | 沒有「現在哪裡雪最多」一句；雪場名稱連結 18px 高 | 白話圖說／無障礙 | 中 | 加一句結論；名稱改成整張卡可點 | `tools_ski-weather` |
| `/tools/sakura` | 沒有結論；月份刻度字很小；每城重複 | 白話圖說 | 中 | 一句結論（例：「今年最早開的是哪裡、福岡預計幾號」，從預測資料算）＋一條全日本時間軸 | `tools_sakura` |
| `/tools/plug-check` | 要先選 3 個下拉才有答案 | 白話圖說 | 中 | 預設「吹風機・日本」直接給答案；常見電器做成可點的圖示格（附文字） | `tools_plug-check` |
| `/tools/jp-holidays` | 「10/12（週一）」在窄寬會把「週」斷行 (?)；18 列表 | 裝置 | 低 | 日期 nowrap；連假改成月曆小圖 | `tools_jp-holidays` |
| `/tools/fukuoka-day-trips` | 4 張長文字卡，無法比較 | 白話圖說 | 中 | 每卡第一行「交通・單程時間・大約花費」3 欄，可排序 | `tools_fukuoka-day-trips` |
| `/tools/japan-entry` | 核取方塊 20×20；沒有「先做這 3 件事」 | 無障礙／白話圖說 | 低 | 整列 label 可點、高 44px；頂部一句摘要 | `tools_japan-entry` |
| `/tools/japan-tax`、`/tools/area`、`/tools/rent-cost` | 結果大字清楚（好）；稅率鈕偏小 (?) | 無障礙 | 低 | 按鈕高 44px | `tools_japan-tax` |
| `/tools/kanji-jp` | 常用字 60 格很密 | 視覺層級 | 低 | — | `tools_kanji-jp` |

### 飛機・機場類

| 頁面 | 問題 | 標準 | 嚴重度 | 建議 | 截圖 |
|---|---|---|---|---|---|
| `/tools/airport-distance` | 第一屏全是表單（10 個輸入），結論在下面；7.7 屏 | 白話圖說 | 中 | 結果卡放表單上方（預設就顯示高雄→福岡的答案），進階欄位收起 | `tools_airport-distance` |
| 航線頁（`/tools/airport-distance/khh-nrt` 等 91 頁） | 標題就是答案（好）；去回程班表 6～8 列×3～4 欄字小 | 白話圖說 | 中 | 班表改成每班一張小卡或時間軸條（出發→抵達畫成一條線） | `tools_airport-distance_khh-nrt` |
| `/en/tools/airport-distance` | 320 寬下拉選單 357px 溢出 | 裝置 | 中 | select `max-w-full`／`min-w-0` | — |
| `/tools/metar` | 9.5 屏；說明段落很長；對照表與說明重複；輸入框 < 16px | 白話圖說／裝置 | 中 | 白話摘要最上（「能見度好、可以目視飛行」）；教學收進 `<Collapse>` | `tools_metar` |
| `/tools/air-travel-stats` | 3 張表、欄位多；? 鈕 14px | 白話圖說 | 中 | 表改成長條＋前 5 名；結論已有，保留 | `tools_air-travel-stats` |
| `/flights` | 地圖機場代碼極小、互相重疊；106 處 < 12px | 裝置／無障礙 | 中 | 只標主要機場、點了才顯示；手機字 ≥ 12px | `flights` |
| `/airports/khh` | 有結論（準點 84%）；9.4 屏、第一屏很密 | 視覺層級 | 低 | 預設只列接下來 2 小時，「看全部」展開 | `airports_khh` |
| `/tools/airport-to-city/*`、`/tools/direct-flights-japan/*`、`/tools/taiwan-fukuoka` | 大字卡＋結論，做得好 | — | — | 可當其他頁的範本 | `tools_airport-to-city_fuk` |
| `/tools/flight-poster` | 下載鈕像連結 (?)；輸入框 < 16px | 視覺層級／裝置 | 低 | 主要動作做成實心按鈕 | `tools_flight-poster` |

### 台灣資料地圖

| 頁面 | 問題 | 標準 | 嚴重度 | 建議 | 截圖 |
|---|---|---|---|---|---|
| `/tools/election-map` | 320 寬**第一屏看不到地圖**；控制列三排；底部面板固定 92px 蓋內容；r、p 值等統計術語；選中狀態有的藍有的黑（不一致）；輸入框 < 16px；縣市色塊 9～22px | 裝置／白話圖說／視覺層級 | 高 | 手機版地圖先、控制列收成一個「篩選」鈕；一句結論（例：「這一屆各黨拿下幾個縣市、跟上屆比換了哪幾個」，數字從資料算）；統計放進展開；選中狀態統一強調色 | `tools_election-map__320` |
| `/tools/water-hardness` | Tab 走進每個色塊、**沒有對焦框**、順序亂；341 列表很長 | 無障礙 | 高 | 地圖色塊 `tabindex=-1`，鍵盤改用上面的縣市下拉（已有）；或依北→南排序＋`:focus-visible` 描邊；表格預設前 10 筆 | `tools_water-hardness` |
| `/tools/kaohsiung-accidents` | 4 個大數字沒有解讀；點太密看不出熱點；99 處小字；LCP 2.06s（全站最慢） | 白話圖說／裝置 | 高 | 一句結論（例：「事故最多的路口是…、最常發生在幾點」，從資料算）；地圖改熱度格或依區聚合 | `tools_kaohsiung-accidents` |

### 架站・寫程式類

| 頁面 | 問題 | 標準 | 嚴重度 | 建議 | 截圖 |
|---|---|---|---|---|---|
| `/tools/ai-crawlers` | 爬蟲名稱是一長段文字牆；沒有結論 | 白話圖說 | 中 | 名稱改成分組標籤格（AI 訓練／AI 搜尋／搜尋引擎），檢查結果用「擋了 3 個、沒擋 5 個」一句 | `tools_ai-crawlers` |
| `/tools/timestamp` | 「複製」鈕 22×16（4 顆） | 無障礙 | 中 | 改成 44px 高的按鈕或整列可點 | `tools_timestamp` |
| `/tools/csp` | 有結論（好）；風險標籤字小；輸入框 < 16px | 裝置 | 低 | — | `tools_csp` |
| `/tools/vram` | 結論只在表格欄裡 | 白話圖說 | 低 | 按鈕群上方一句結論（例：「你選的顯卡跑得動到幾 B」） | `tools_vram` |
| `/tools/power-cost` | 結果卡在第一屏下緣 (?) | 白話圖說 | 低 | — | `tools_power-cost` |

### 台灣交通（交通工人重做中，只列不深入）

| 頁面 | 看到的問題 |
|---|---|
| `/tools/tra` | 5 個分頁第 5 顆「即時誤點」在手機被切掉；預設分頁是「車次解讀」不是最常用的交會／即時；規則總覽是 18 列純文字表（冷表格）；6.9 屏 |
| `/tools/thsr` | 輸入框 < 16px（iPhone 會放大）；4.6 屏 |
| `/tools/intercity-bus` | 6.2 屏；3 個輸入欄 |
| `/tools/mrt` | 4.4 屏；沒量到明顯問題 |

### 個人頁、內容頁

| 頁面 | 問題 | 標準 | 嚴重度 | 建議 | 截圖 |
|---|---|---|---|---|---|
| 首頁 | 歷程時間軸可點列 19px 高；Hero 只有「作品／聯絡」兩個動作（訪客多是工具使用者） | 無障礙／資訊架構 | 中 | 時間軸整列 44px；首頁工具區（`HomeTools`）往上移到作品前，或 Hero 加第三個文字連結「小工具」 | `home` |
| `/blog` | 分類分頁右邊被切掉；搜尋框 < 16px；列表底部有一段空白 (?)（可能是截圖時 `content-visibility` 沒畫，要實機看）；月份連結「7 月」23×28 | 裝置／大眾習慣 | 中 | 分頁加淡出提示；空白實機確認 | `blog` |
| 文章頁 | 系列 `<summary>` 16px 高；程式碼區塊橫捲（正常） | 無障礙 | 低 | summary 撐到 44px | `blog_task-scheduler-72-hours` |
| `/colophon`、`/developers`、作品頁 | 「… →」文字連結 16～20px 高，一列好幾個 | 無障礙 | 低 | 列表型連結加 `py-3` | `colophon`、`developers` |
| `/radar` | 一句話摘要在大數字與圖之後；? 鈕 14px | 白話圖說 | 中 | 把「現在 N 架＋昨天一句話」放第一屏 | `radar` |
| `/radar/zukan` | 未收到的灰色剪影對比低 (?)；67 處小字 | 無障礙 | 低 | 剪影是裝飾就 OK；說明字 ≥ 12px | `radar_zukan` |
| `/stats`、`/status` | 第一屏是數字沒解讀；uptime 條很細；小字多 | 白話圖說 | 低 | 訪客少看，排最後 | `stats`、`status` |
| `/2026` | ? 鈕 14px | 無障礙 | 低 | 跟 Hint 一起修 | `2026` |
| `/ask/private` | 輸入框 < 16px | 裝置 | 低 | 全域修 | `ask_private` |
| 政策頁（privacy 9.8 屏等） | 長是正常的 | — | — | — | — |
| `/en`、`/ja` 首頁 | 跟中文首頁同樣的時間軸與「Log in／ログイン」 | 同首頁 | 中 | 跟首頁一起修 | `en`、`ja` |

### 邊界狀態

這次沒有逐頁觸發（不送表單、不能讓 API 失敗）。從 commit 紀錄看到最近剛修過兩個：`useJson` 錯誤回應沒取消 body（高鐵剩餘座位 503 時頁面等不到 networkidle）、台鐵即時誤點抓不到改回 200＋說明。
建議另開一個工作：在 `node scripts/test-server.js` 的測試站用 Playwright `page.route` 讓每個即時 API 回 500／空陣列／超長字串，逐頁截圖看「載入中、空、錯誤、極端字數」四態，不要在正式站做。

---

## 修正批次建議（可平行、檔案不重疊）

原則：共用元件與資訊架構先定（A、B 需要使用者先選新分類），其他頁面包可以同時開。每包列出**只能動的檔案範圍**，彼此不重疊。

| 包 | 內容 | 檔案範圍（只動這些） | 模型／思考 | 前置 |
|---|---|---|---|---|
| **A 共用元件：觸控與字級** | 頁首圖示鈕 44×44、返回鈕 44px、頁尾連結手機 44px、`Hint` 擴到 44px、全域輸入框手機 ≥ 16px、橫捲列右側淡出提示（共用 class）、`Tabs` 超過可見寬度時的提示；首頁 `NavBar` 拿掉「登入」並加「小工具」（en／ja 一起） | `src/components/layout/{NavBar,PageTopBar,PageMenu,QuickJumpButton,ThemeToggle,SiteFooter,BackToTop}.tsx`、`src/components/ui/{Hint,Tabs}.tsx`、`src/app/globals.css`、`src/lib/i18n/ui.ts`、`src/app/(zh)/page.tsx`（首頁區塊順序，若使用者同意） | **Opus＋高**（改共用元件，要量 390／320 全站不跑版） | 使用者確認「工具／記事／作品／關於／聯絡」5 項 |
| **B 工具分類統一＋總覽** | 一套分類（取代 `TOOL_KINDS` 與 `OVERVIEW_GROUPS` 兩份）、`/tools` 重排（拆入口頁、常用 3 個、「新」只留 30 天）、右上角選單的工具區與「旅行紀錄」改名、工具頁尾「同類小工具」、新增 `/en/tools` 總覽 | `src/lib/site/{site-map,tools-overview}.ts`、`src/components/layout/SiteIndex.tsx`、`src/components/tools/overview/*`、`src/components/tools/{MoreTools,ToolHubPage}.tsx`、`src/app/(zh)/tools/page.tsx`、`src/app/(zh)/tools/{air-tools,japan-guide,open-data}/`、`src/app/en/tools/page.tsx`（新）、`src/lib/tools/tool-en*.ts`／`tool-ja.ts`、`next.config.ts` 的 `/en/tools` 轉址 | **Opus＋高**（資訊架構判斷、單元測試 `tools-overview.test.ts` 要一起改） | 使用者選分組（報告的 6 組或自訂）；**A 先合**（兩包都會碰頁首的選單外觀時以 A 為準） |
| **C 日本旅行頁：結論先行** | 日幣比價結論移到表格上＋「複製」鈕 aria-label；滑雪場加一句結論＋整卡可點；櫻花加一句＋總時間軸；插頭預設情境；連假日期 nowrap；福岡一日遊 3 欄摘要；入境清單 label 44px；九城表改溫度條 | `src/app/(zh)/tools/{jpy,ski-weather,sakura,plug-check,jp-holidays,fukuoka-day-trips,japan-entry,japan-weather}/`；`src/components/tools/` 的 `JpyExchange`、`JpyQuickTable`、`YenCard`、`SkiWeatherPage`、`SakuraList`、`PlugCheck`、`PlugAppliances`、`JpHolidays`、`DayTripsBody`、`JapanEntryBody`、`EntryChecklist`、`JapanWeatherPage`、`JapanTodayTable`、`JapanWeatherSwitcher` | **Sonnet＋中**（照本報告的規格逐頁改）；九城溫度條如要新圖表元件就升 Opus | 無 |
| **D 年末年始重做** | 改成日期 × 開／關時間軸、點一天展開、一句總結、標籤去重 | `src/app/(zh)/tools/japan-new-year/`、`src/components/tools/JapanNewYearBody.tsx`、`src/lib/tools/japan-new-year.ts` | **Opus＋高**（版面重新設計） | 無 |
| **E 飛機類：結論先行與班表視覺化** | 機場距離結果卡上移、進階欄位收起；航線頁班表改卡片／時間軸條；METAR 白話摘要＋教學收起；訪日統計表改長條；`/flights` 地圖標籤；`/en/tools/airport-distance` 320 溢出 | `src/app/(zh)/tools/{airport-distance,metar,air-travel-stats}/`、`src/app/en/tools/airport-distance/`、`src/app/(zh)/flights/`；`src/components/tools/` 的 `AirportDistance`、`ArrivalQuick`、`RouteTimetable`、`MetarDecoder`、`MetarGuide`、`AviationCharts`、`pages/{AirportDistanceView,AirportRouteView,AirportRouteJaView,AirTravelStatsView}`；`src/components/content/FlightsView.tsx` | **Sonnet＋中**；航線頁班表時間軸條如果 91 頁共用新元件就 **Opus＋高** | 無 |
| **F 地圖三頁（手機與鍵盤）** | 選舉地圖手機版地圖先、控制收成篩選鈕、一句結論、選中狀態統一；水硬度色塊退出 Tab 順序（或排序＋對焦框）、表格前 10 筆；高雄事故一句結論、點聚合 | `src/components/election/`、`src/components/water/`、`src/app/(zh)/tools/{election-map,water-hardness,kaohsiung-accidents}/`、`src/components/tools/{AccidentsView,AccidentExplorer,AccidentCharts}.tsx` | **Opus＋高**（地圖互動設計＋鍵盤無障礙） | 無 |
| **G 架站類與個人頁小修** | AI 爬蟲名稱標籤格＋結論；時間戳複製鈕 44px；顯存一句結論；首頁歷程時間軸整列 44px；文章系列 summary 44px；colophon／developers 列表連結 `py-3`；雷達第一屏摘要；`/blog` 分類列提示＋底部空白實機確認 | `src/app/(zh)/tools/{ai-crawlers,timestamp,vram}/`；`src/components/tools/` 的 `AiCrawlers`、`UserAgentCheck`、`TimestampConverter`、`VramCalc`、`pages/{AiCrawlersView,TimestampView,VramView}`（不碰 `DevConvertView`，那是合併頁外殼）；`src/components/sections/AboutSection.tsx`（時間軸）；`src/app/(zh)/{colophon,developers,radar,blog}/`、文章頁系列元件 | **Sonnet＋中** | 「`/blog` 分類列提示」如果用 A 的共用 class，等 A 合了再做 |
| **H 交通四工具** | 本報告「台灣交通」表的 4 點轉給正在重做的工人 | 該工人的範圍 | — | 直接轉告，不另開 |
| **I 邊界狀態全站掃描** | 測試站上用 `page.route` 讓即時 API 失敗／空／超長，逐頁截四態 | `scripts/` 新檢查腳本（不改網站） | **Sonnet＋中**（量測）→ 發現的問題再派 | 無 |

**同時能開的**：C、D、E、F、G、I 彼此不碰同一批檔案，可以一起開；A、B 先問使用者，A 合了再開 B。
**要注意的交界**：
- A 與 G 都可能碰 `/blog` 分類列 → G 只用 A 做好的共用 class，不改 `Tabs.tsx`。
- B 拆入口頁後，C／E 的工具頁尾「同類小工具」會自動跟著變，C／E 不要自己改同類清單。
- 首頁 `HomeTools` 要不要往上移（首頁區塊順序）是使用者的決定，放在 A 一起問，改的是 `src/app/(zh)/page.tsx`（只 A 碰）。

建議優先順序：**A → B**（找得到、點得到）＞ **F、E、C**（第一屏給答案）＞ D、G ＞ I。
