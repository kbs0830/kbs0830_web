## /tools 各工具細節（2/3：台灣入境、行李、機場到市區、水硬度、客運、紅葉櫻花）

### 回台灣入境免稅額檢查 `/tools/taiwan-customs`（2026-12-08，新工具挑題第 1 名）
- 為什麼做：GSC 35 天沒有「有曝光但沒頁」的大群，改用「現有高曝光頁的下一步」推——`/tools/japan-tax` 頁面層 125 曝光（在日本買東西的人）→ 帶回台灣會不會超過。挑題文件與另外 5 個候選見總機回報（TOOL-IDEAS.md）；Gemini 當對方辯友後加了「品項速查」與藥妝限量
- 中文＋日文（給入境台灣的日本人；`HAS_JAPANESE`＋`tool-ja.ts`），**沒有英文版**。分組 `jp-money`
- 規則與數字全部在 `features/taiwan-customs/lib/rules.ts`（`LIMITS`、`SRC` 附關務署每頁的發布日期、`CHECKED` 查證日），單元測試 `rules.test.ts`；計算器 `features/taiwan-customs/components/CustomsCheck.tsx`（client，有填的欄位寫進網址）、品項速查 `CustomsQuickList.tsx`（Server Component，14 項整張進 HTML）；`MARK` 放 `marks.ts`（server 元件不能從 "use client" 檔拿物件）
- ⚠️ 查官方才發現跟網路文章不同：酒免稅 **1.5 公升**、其他物品 **3 萬 5 千元**（關務署 2026-02-01／08-24 發布的頁）。肉製品罰則只寫法條有的「1 萬～100 萬」（動物傳染病防治條例 §45-1），網路常見的「豬肉 20 萬」沒讀到所以不寫；兩種菸混帶怎麼合算、未成年其他物品額度、乳製品與蛋、泡麵調味包、日本是否豬瘟疫區**官方頁沒寫，頁面明說不判斷**
- 日圓金額換台幣：只有選日圓且填了金額才掛 `RateLoader` 抓 `/api/jpy-rate`（取 Yahoo 走勢最後一筆）；匯率還沒到時結果不說「走綠線」
- E2E `e2e/taiwan-customs.spec.ts`（照網址命名自動挑到）
- **英文版 `/en/tools/taiwan-customs`（2026-12-08，給入境台灣的外國旅客）**：同一份 `rules.ts`／`features/taiwan-customs/lib/faq.ts`，每個欄位加 `en`（`Finding.en`、`QUICK.en／ansEn`、`BOTTLES.en`、`MARK.en`）；
  `SRC` 每個出處有 `en`（名稱）與 `enUrl`（官方英文頁：關務署台北關稅局 `web.customs.gov.tw/etaipei/…`、全國法規資料庫 ENG）；官方沒有英文頁的（現金、植物罰則）`en` 結尾寫 `(Chinese)`、連中文頁。FAQ 的 `FaqSource.urlEn` 讓英文頁連英文出處。
  英文頁預設幣別是新臺幣（網址 `cur=jpy` 才用日圓；中日文頁相反）。登記：`HAS_ENGLISH`、`shared/registry/tool-en-customs.ts`、`i18n.spec` 的 `PAIRS`、`i18n-tools-b.spec` 的 `TOOLS`。英文經 Gemini 校對（neon-medium，採用 29／32 條）。

### 行動電源帶上飛機檢查 `/tools/power-bank`（2026-12-08，新工具挑題第 2 名）
- 為什麼做：flight 相關頁 35 天 637 曝光，飛行旅客的下一步是行李／行動電源；「mAh 換 Wh」是長青計算題。中文＋日文（`HAS_JAPANESE`＋`tool-ja.ts`，給搭台灣航空的日本人），**沒有英文版**。分組 `air`
- ⚠️ **日期是 2026 不是 2025**（任務原文寫「2025 年 7 月起日本國交省」，查官方才發現）：ICAO 2026-03-27 緊急改訂 → 台灣民航局 2026-04-08 起、日本國交省 2026-04-24 起「每人 2 顆、機上禁止充電」；之前只是各航空公司自己先禁機上使用。
- 規則與數字全部在 `features/power-bank/lib/rules.ts`（`LIMITS`、`SRC` 附官方頁發布日、`AIRLINES` 七家、`QUICK` 十項、`CHECKED` 查證日），單元測試 `rules.test.ts`；計算器 `features/power-bank/components/PowerBankCheck.tsx`（client，有填的欄位寫進網址：`mah`／`v`／`wh`／`n`）、刻度條 `WhScale.tsx`（純 SVG，主題變數上色）、官方規定 `PowerBankGov.tsx`、航空公司 `PowerBankAirlines.tsx`、速查 `PowerBankQuick.tsx`（三個都是 Server Component）；`MARK` 放 `marks.ts`
- ⚠️ 查官方才發現跟網路文章不同：**華航、星宇官網直接寫行動電源超過 100 Wh 不能帶**（比日本國交省的 160 Wh 嚴）；日本國交省把相機備用電池另外算（≤100 Wh 無個數限制；100～160 Wh 備用電池跟行動電源合計：2 顆小的可再帶 2、各 1 顆可再帶 1、2 顆大的不能再帶）；JAL 公告註記 2027 年 1 月起 IATA 規定可能把上限改成 100 Wh；ANA 對「用行動電源充別的機器」寫的是請避免（お控えください）不是禁止
- **查不到就不寫**：長榮行動電源 100～160 Wh（官網只寫備用電池）→ 判定「官網沒寫，請洽」；台灣虎航容量／數量表是圖片、讀不到 → 只引用它官網文字寫的三件（全航班禁用、不接受託運、沒標規格禁止）；台灣與日本的罰款金額（只有新聞報導，官方稿沒寫）不寫；台灣民航局 2026 新聞稿沒寫 100／160 Wh 門檻，門檻出自 2023 新聞稿與各航空公司。查證紀錄：`side-session-notes/POWER-BANK-RESEARCH-2026-12-08.md`
- 電壓預設 3.7 V（官方範例都用 3.7）；判斷門檻前先把 Wh 收斂到千分位（27000mAh×3.7V＝99.9 Wh 不能被浮點誤差弄過線，單元測試擋）
- E2E `e2e/power-bank.spec.ts`（照網址命名自動挑到，另在 `e2e-map.json` 加一條連 `i18n-ja`）

### 台日行李規定速查 `/tools/luggage-rules`（2026-12-09，新工具挑題「台日行李規定」）
- 去日本（台灣出發＋入境日本）／回台灣（日本出發＋入境台灣）兩個方向，每項物品過三關：手提、託運、入境。只有中文版，分組 `air`。跟 `/tools/power-bank`（Wh 細節）、`/tools/taiwan-customs`（免稅額）互連不重複：卡片的 `more` 連過去
- 資料 `features/luggage-rules/lib/rules.ts`：`ITEMS`（29 項，6 類）、`SRC`（出處＋官方印的日期；防檢署、關務署、行動電源的出處直接從 taiwan-customs／power-bank 的 SRC 拿）、`CHECKED`、`AIRLINE_LINKS`（託運件數只給連結不抄數字）。每關是 `ok／limit／no／declare／unknown／na`，結論由 `verdict()` 一條規則推（入境不行或兩種行李都不行＝不能帶 → 要申報 → 有 unknown＝官方沒寫明 → 手提／託運），少數例外用 `v` 覆寫（藥品、嬰兒食品申報後可手提）。單元測試 `rules.test.ts` 也擋「有 unknown 但理由沒說查不到」、任何答案出現「20 萬」
- 畫面：`features/luggage-rules/components/LuggageFinder.tsx`（client，`?i=<id>&d=back` 寫進網址；搜尋到剛好一項直接出答案）、`LuggageAll.tsx`（全部一覽收合＋航空公司連結，Server Component）、`marks.ts`
- ⚠️ 查官方才發現：剪刀日本「圓頭、刃長 6 cm 以下」可手提，台灣只有塑膠安全剪刀例外；打火機兩邊都是「身上 1 個」，手提包裡也不行；新鮮鳳梨可帶進日本（要檢查證明書），芒果荔枝香蕉不行；台灣肉品罰款只寫法條 1 萬～100 萬（「首次 20 萬」官方頁沒讀到）。國交省的告示、代表例、民航局公告都是 PDF，WebFetch 讀不出來，要下載後用 pymupdf 抽字；民航局打火機規定在 2011 年海報 JPG 上
- 官方沒寫明的（台灣出發的電子菸、防狼噴霧、刮鬍刀；泡麵肉燥包、鳳梨酥、蛋進日本；蛋、乳製品回台灣）標 unknown。查證紀錄：side-session-notes/LUGGAGE-RULES-RESEARCH-2026-12-09.md
- E2E `e2e/luggage-rules.spec.ts`（`gotoIsland` 等物品按鈕水合）；部落格草稿 `luggage-rules-official-sources-surprises`

### 日本機場到市區 `/tools/airport-to-city`（2026-12-02，流量研究 #13）
- 總覽＋7 個機場頁 `/tools/airport-to-city/<fuk|nrt|hnd|kix|ngo|cts|oka>`，中英兩版（日文版沒做，使用者決定）；`HAS_ENGLISH` 一條規則、sitemap 7 頁、llms.txt 與 FAQ（總覽 4 題＋每機場 3 題寫在資料檔、FAQPage JSON-LD）
- 資料 `features/airport-to-city/lib/airport-city.ts`（中英同一個物件）；畫面 `features/airport-to-city/components/AirportToCityView.tsx`（`AirportCityView`／`AirportCityHubView`）：一種交通方式一張卡，時間 3xl 大字、票價、怎麼搭、官方來源連結（≥44px），沒有寬表格
- **數字規則**：時間與票價一律「約」；來源不一致寫範圍（例：JR 北海道官網一處寫 1,150、一處寫 1,230）；沒查到可靠數字的欄位不填，畫面顯示「請查官方」。
  羽田時間來自 tokyo-haneda.com、新千歲來自 JR 北海道、中部來自名古屋市觀光、福岡國際線接駁巴士約 10 分來自福岡機場官網；其他票價是乘換案內整理，頁面都標「以官方為準」與更新日 `AS_OF`
- **入境審查＋領行李要多久：機場官方沒有公布固定時間，所以不寫分鐘數**（只寫流程與 Visit Japan Web／出入國在留管理廳連結）。要補數字得先找到機場官方出處
- 英文頁官方來源名稱：資料裡的 label 是中文，英文頁用 `srcLabel(s, true)`（依網址 host 對照 `SRC_EN`），否則 e2e 的「英文頁沒有漢字」會抓到
- 連到 `/tools/japan-entry`（入境懶人包，另一個 session 做）用 `as Route`；英文版連結標 `(in Chinese)`
- 測試：`features/airport-to-city/lib/airport-city.test.ts`、`e2e/airport-to-city.spec.ts`（390px 無橫向溢出、點擊範圍、英文無漢字、hreflang）

### 旅行工具的部落格文章（草稿，2026-12-02，待站長在 /admin/blog 核准）
- `japan-travel-tools-official-data-stale-dates`：退稅新制／機場到市區／入境懶人包怎麼只寫官方讀到的（每項附網址、時間票價寫「約」、來源不一致寫範圍、查不到顯示「請查官方」、`AS_OF`／`GUIDE_UPDATED` 更新日）
- `airport-delay-metar-plain-words`：小港航班頁的延誤定義（晚超過 15 分鐘、準點率只算已結束的班次、少於 5 班不給百分比）、METAR 翻白話、保守說法與門檻（`khh-punctuality.ts`、`khh-weather.ts`）
- `direct-flights-table-only-what-data-has`：直飛總表只列資料有的班號，沒資料照實說（`direct-flights-japan.ts`）。**2026-12-06 起班次改由 TDX 航空表定產生**：`scripts/build-air-schedule.mjs`（1 個請求 `Air/GeneralSchedule/International`）→ `public/air-schedule/tw-jp.json` → `features/airport-distance/lib/air-schedule.ts`（`scheduledFlights()`、週班次＝建置日起 28 天起飛次數÷4、共掛班號合併不重複算；營運班號用規則挑，見腳本 `pickOperator`）；`route-flights.ts` 只剩航空公司名稱對照；排程 `kbs0830_AirSchedule`（每週一 04:40，`scripts/air-schedule-update.ps1`、註冊用 `setup-air-schedule-update.ps1`，要管理員以外的一般視窗跑即可）。同一次也輸出 `tw-jp-weekly.json`（每週班次排到季末，2026-12-12 起；網站不讀，git 歷史給「台日直飛航線變化」用，比對 `scripts/lib/route-changes.js`）。人工整理版（高雄看板 7 天＋飛行紀錄）已移除，比對結果在 commit 訊息
- 草稿檔在正式站資料夾 `content/drafts/`（被 .gitignore 擋、不進 git）；數字出處：退稅＝国税庁リファンド方式 Q&A、機場到市區＝各機場／鐵道業者官網（見 `airport-city.ts` 註解）、延誤與直飛＝小港看板 2026-11-25～12-01

### 12/02 交通、水硬度、整併、實機的部落格文章（草稿第三批，2026-12-03，待站長在 /admin/blog 核准）
- `thsr-crossing-timetable-pdf-chainage`：高鐵交會（官網時刻表 PDF 214 班、線性插值、官方里程拿不到→相鄰兩站最短分鐘 7/7/12/11/11/16/10/10/12/17/11 共 124 分鐘當距離；`features/thsr/lib/crossing.ts`、`timetable.json`）
- `tra-crossing-mileage-single-track`：台鐵交會（每日時刻表＋官方里程建路網、山海線 `Line` 欄位、單線區間只報車站、60 天清單與防火牆、6 小時快取；`features/tra/lib/crossing.ts`、`timetable-source.ts`）
- `tra-train-numbers-bopomofo-codes`：台鐵車次（2011 命名原則）與注音電報略號（242 站、51 站 N/A、9 站交叉核對）——沒出處就不判斷（`features/tra/lib/train-numbers.ts`、`station-codes-data.ts`）
- `mrt-platforms-official-source-no-internal-api`：捷運站號與月台出處（北捷 122 站、高捷 38＋38、4 座同月台、不打北捷內部 API、台北車站寫「請看站內指標」；`lib/mrt/`）
- `intercity-bus-half-routes-have-fares`：國道客運開放資料 33 個城市對 476 列路線、228 列有票價（機場線 20 列只有 1 列），票價對不上起訖站就不寫（`public/intercity-bus/west.json` 實算；`features/intercity-bus/lib/intercity-bus.ts`）
- `water-hardness-county-average-min-max`：縣市簡單平均＋最低最高（花蓮縣 13 鄉鎮平均 119、37.5～263；高雄市 37 鄉鎮平均 189.8、71.1～293；`features/water-hardness/lib/hardness.ts` 的 `countyStat`）
- `tools-53-to-41-merge-308`：小工具 53→44→41、308、`MERGED`、日本天氣九城合一但城市頁網址不動（數字出處＝`content/drafts/_research/tools-consolidation-2026-12.md`）
- `a21s-16-pages-real-vs-emulated-1202`：A21s 12/02 新頁實測（16 頁×3 輪＝48 筆，LCP 656／824／2136 ms，螢幕捲動中位數 56 fps；原始檔 `shots-a21s-1202/check/results.json`、`summary.md` 在別的 worktree，會隨 worktree 清掉，數字已寫進文章）；觸控回應是 11/30 的另一批，文章有分開寫
- `typedroutes-ts2590-before-deploy`：Route 聯集 344→382 條、TS2590、三元先轉 string、型別檢查搬到部署前（出處：kbs-ops `parts/04.md`）

### 台灣自來水硬度地圖 `/tools/water-hardness`（2026-12-02，使用者：「水質硬度……你可以沿用選舉的地圖」）
- **資料（都是政府資料開放授權條款第 1 版）**：台灣自來水公司「用戶水質資訊公開」（data.gov.tw 資料集 36605，`https://www.water.gov.tw/opendata/qual5.csv`，欄位 檢驗項目／縣市別／鄉鎮市區別／檢驗數值／單位，341 列、全是總硬度 mg/L，平臺登記每 3 個月更新、2025-11-14 最近更新）；
  臺北自來水事業處「各淨水場清水水質」（資料集 139258，data.taipei CSV，只有 3 座淨水場，**沒有行政區**）。**CSV 沒有採樣日期**，頁面只能寫資料集更新日。涵蓋 19 縣市；台北市、金門、連江沒有鄉鎮數值，新北等少數鄉鎮也不在裡面。
- **整理**：`node scripts/gen-water-hardness.js`（下載最新 CSV；離線重跑 `--dir <放 qual5.csv、tp.csv 的資料夾>`）→ `src/features/water-hardness/data/hardness.json`（`towns[縣市][底圖鍵] = [數值, 官方名稱]`、`taipei.plants`、`sourceUpdated`）。
  **來源任何一個鄉鎮對不到底圖就直接失敗**（不猜、不內插）。對應：底圖是 2010 年版（桃園市、頭份鎮、員林鎮），政府資料是新名稱（桃園區、頭份市、員林市）→ 用「去掉層級字的短名」當鍵；縣市「臺→台」。台北市因沒有行政區對照，12 區一律灰色、另畫 3 座淨水場表。
- **分類與標準**：USGS Water Science School〈Hardness of Water〉通用分級（≤60 軟水、61–120 中等、121–180 硬水、>180 很硬；**不是台灣法規**，頁面有寫）；法定上限＝飲用水水質標準第 3 條總硬度 300 mg/L（全國法規資料庫 O0040019；第 5-1 條天然災害分區供水期間才放寬到 400）。
  健康說法只寫 WHO 硬度背景文件有的（口感接受度、肥皂用量、加熱設備結垢、流行病學研究有設計限制不能下因果結論），不推薦商品；咖啡茶風味沒有可引用的官方說法所以不寫。
- **程式**：`features/water-hardness/lib/hardness.ts`（分類、`buildWaterMap` 產出跟選舉地圖 `MapView` 同形狀的 vb／units，直接餵 `features/election-map/components/ElectionMap`）、`faq.ts`、`hardness.test.ts`；元件 `features/water-hardness/components/WaterApp.tsx`（搜尋＋縣市鄉鎮選單→結果卡→地圖→圖例→縣市列表；手機第一屏是選單與結果，地圖在下面，不用抽屜）、`WaterView.tsx`（中英共用頁面本體）、`water.css`。
  `ElectionMap` 多了 `ariaLabel`／`lang`／`loadingText` 三個選用屬性，`view` 型別放寬成 `Pick<MapView, "vb"|"units">`；選舉地圖行為不變（`e2e/election-map.spec.ts`）。全台視窗＝各縣市 vb 的聯集（不用另載縣市界）。
- **英文版**：鄉鎮名保留漢字，包 `lang="zh-Hant"`（`e2e/i18n` 規則允許）；縣市用英文名。FAQ（中英）在 `features/water-hardness/lib/faq.ts`，由 `tool-faq.ts` 一行掛進去；`dataset-ld.ts` 的 `water-hardness` 輸出 Dataset JSON-LD。
- **資料更新**：每季（台水平臺登記每 3 個月）跑一次 `node scripts/gen-water-hardness.js`，看輸出的「N 個鄉鎮市區」有沒有變、`git diff src/features/water-hardness/data/hardness.json` 看哪些數字動了，`sourceUpdated` 日期要手動改成平臺上的新日期，再跑 vitest 與 `e2e/water-hardness.spec.ts`。
- **縣市層級（2026-12-02，使用者：「自來水硬度先平均縣市（先看縣市），點進去才顯示區域」）**：預設畫面是全台縣市圖（`buildCountyMap`，顏色＝縣市內鄉鎮「簡單平均」的分級）。**平均算法**：`countyStat()`＝有數值的鄉鎮各算一筆、加起來除以個數、四捨五入 1 位、用四捨五入後的值分類；資料沒有供水人口／用戶數／採樣筆數所以**不加權**，頁面與 FAQ 都寫明「不是住在這縣市的人平均喝到的水」，並同時顯示最低～最高（含鄉鎮名）、中位數、各分級鄉鎮數，橫跨 ≥2 級就寫「縣市平均蓋住了差異」。台北市、金門、連江沒有鄉鎮數值：灰色但可點，點進去說明原因（台北市顯示 3 座淨水場），不假裝有平均。
  互動：點縣市 → 地圖下方出現縣市摘要（手機是固定底部的抽屜 `.wh-sheet`）→「看各鄉鎮」才縮放（`county` state）；下拉選縣市、小區塊按鈕、搜尋鄉鎮仍一步到位。網址 `?county=高雄市&town=鳳山`，載入時讀一次、之後 `replaceState` 寫回（沒用 `useSearchParams`，才不用包 Suspense）。`ElectionMap` 加了 `hoverSelect`（全台縣市圖關掉，不然滑過就縮放）與 `onHover`。
- E2E：`e2e/water-hardness.spec.ts`（`scripts/lib/e2e-map.json` 改這些檔會連 `election-map` 一起跑）。

### 四張地圖頁的手機版面與鍵盤（2026-12-10，健檢 P1-5：選舉、水硬度、高雄事故、飛行紀錄海報）
- **先量再改**（正式站 port 3000 當「改前」，手機 320×568／390×844、淺深色）：選舉地圖 320 寬露出 68%（已正常，沒改）；水硬度 320＝0%、390＝16%（地圖頂端 783／761px）；事故地圖 320＝0%、390＝0%（975／908px）；海報 390 露出 68%、320＝0%（海報本身 165px 高、在表單下面，第一屏要求不含海報，只修代碼重疊）。
  **鍵盤清單說的「Tab 走進每個色塊」2026-12-03 就修過**（roving tabindex，整張地圖 1 個停靠點、對焦框畫在最上層；水硬度桌機 15 下到地圖、選舉 25 下），這次只補回歸測試。
- **水硬度**（`water.css` 手機 < 820px）：搜尋＋兩個選單壓成一塊（欄位名稱 `.wh-lab` 改只給讀屏）；還沒選地方時的提示 `.wh-empty` 改只給讀屏（**同一個元素、換 class**，選了之後長出結果，live region 照念）；地圖上方的操作提示 `.wh-crumb-nat` 收掉（地圖下面有同一句）；小區塊快速鍵 `.wh-quick` 單列橫捲（`filter-scroll`）；頁首說明第二句 `.wh-intro-more` 手機隱藏（「可以看什麼」有同樣內容）。改後 320＝60%、390＝92%。
- **事故地圖**（`AccidentExplorer.tsx`）：手機（< 640px，`max-sm:`）篩選收成一列「摘要＋篩選鈕」`filterBar`（`aria-expanded`、`aria-controls`），展開才看到年份／嚴重度／地圖呈現／範圍；根節點 `max-sm:flex-col` ＋ `order` 排成「篩選列 → 地圖 → 結論句 → 四個數字 → 熱點排行 → 其餘」，`<Headline part="sentence"|"stats">` 拆成兩塊，grid 在手機用 `max-sm:contents`。**桌機的 DOM 順序與版面不動**（e2e 有桌機順序測試）。改後 320＝70%、390＝100%。
  「點太密」：**早就不是圓點**（2026-12-03 起預設熱度格約 600 m 一格＋圖例），這次沒再改；地圖上的格子不能點，位置靠熱點排行的列圈出。
- **海報代碼避讓**（`flight-poster.ts` 的 `placeLabels`，純函式，有單元測試）：飛越多段的機場優先、8 方向×3 圈找不碰「任何點、已放文字」的位置，遠的畫引線，都沒位置不標。文字框要用 `<text>` 的實際外框（基線上 0.91 倍字級、下 0.22），只算大寫字形高度會在手機上互壓（e2e 抓到）。
  預覽依畫面寬放大字級（`SCREEN_PX`＝11，手機約 37～44 座標單位），下載的 SVG／PNG 固定 15：兩組標籤都畫、下載時 `svgString()` 拿掉 `[data-labels=screen]` 並移除 print 組的 `display="none"`。`FlightPoster` 的 `useMemo` 保留（React Compiler 不編譯它）。
- E2E：`e2e/maps-a11y.spec.ts`（第一屏可見、Tab 步數與停靠點、對焦框、事故抽屜與順序、海報重疊與下載、axe 手機淺深色）。
- **踩到的坑**：機器 commit 記憶體吃緊時 `test-server start` 會 `insufficient memory`／exit 134／`分頁檔太小`（不是程式問題），等 `FreeVirtualMemory` ≥ 12 GB 再 start。

- **捷運三工具（2026-12-02，待辦「交通小工具：捷運秘密、月台介紹、平行轉乘」）**：**一頁三分頁** `/tools/mrt`（網址 `#codes`／`#platforms`／`#cross` 直接開某分頁；站號查詢＋編碼規則、月台型式、同月台轉乘查詢），另有 `/en/tools/mrt`。使用者：「小工具可以合併的盡量合併」，所以不是三個路由。清單（月台列表、查詢結果）都有排序切換（站號／站名、遞增遞減，`SortBar`）。
  資料在 `lib/mrt/`：`trtc-stations.json`（北捷 122 個站號，來源維基百科「臺北捷運車站列表」）、`krtc-stations.json`（高捷捷運 38 站＋輕軌 38 站，**直接讀高捷官網逐站頁**，含站體／月台形式）、`platforms.ts`（北捷 13 個轉乘站月台型式、4 座同月台站的月台方向，來源維基百科各站條目）、`faq.ts`、`sources.ts`（出處清單）。畫面 `features/mrt/components/`，頁面本體 `MrtViews.tsx`（中英共用）。
  - 規則：**北捷官網（web.metro.taipei）的車站資料是 SPA 內部 POST API，沒有公開文件，不要去打**（session 的權限檢查會擋）；北捷月台型式官網讀不到，查不到的站（台北車站）寫「請看站內指標」。
  - 高捷站號**不補零**（R3），北捷補兩位（R03）；R10 台北是台北車站、高雄是美麗島，查詢要兩邊都列。北捷的支線站（字尾 A、O50 起）不列前後站。
  - 站名由來、冷知識**沒做**：沒有讀到可引用的出處，待有出處再補。
  - 站號字體不要用 `font-mono`：Geist Mono 的 O 跟 0 長一樣（O06 看起來像 006）。
  - 測試：`src/features/mrt/lib/data.test.ts`（站數、轉乘站、同月台資料一致、英文無漢字）、`e2e/mrt.spec.ts`。
### 國道客運 `/tools/intercity-bus`（2026-12-02，單一頁面，沒有城市對子網址）
- 範圍：六都（台北、新北、桃園、台中、台南、高雄）＋桃園機場獨立一點；台北⇄新北不算城市對；新竹、嘉義不做（使用者更正）。
- 資料：`node scripts/build-intercity-bus.mjs` 抓 **舊版 PTX 端點**（`ptx.transportdata.tw/MOTC/v2/Bus/{Route,StopOfRoute,Schedule,RouteFare}/InterCity`，匿名可用；新版 `tdx.transportdata.tw/api/basic` 要金鑰、回 401），用站牌 LocationCityCode 歸城市，每個方向列出路線（業者、路線號、起訖站、途經站、平日／假日班次、首末班、行車時間、票價）→ `public/intercity-bus/west.json`（也是 Dataset 下載檔）。舊端點下線時腳本要換成帶金鑰版。
- 票價：只放 RouteFare 裡起訖站剛好對得上的全票／半票（約一半的路線有，機場線資料沒有）；學生票、敬老票、來回優惠資料裡沒有，頁面寫「請查業者官網」並附查證過能開的四家官網（`OPERATOR_SITES`），不猜。
- 名稱防護：腳本只收中英文字、數字與常見標點（`SAFE`），`JsonLd` 把 `<` 轉成 `<`。畫面：`IntercityBusView.tsx`（server）＋`features/intercity-bus/components/BusTool.tsx`（2026-12-03 改交通共用版型：選城市、各家比較長條圖、路線清單排序，唯一的 client 元件）；結論句 `features/intercity-bus/lib/intercity-bus-answers.ts`、高鐵比較 `intercity-bus-rail.ts`；邏輯 `features/intercity-bus/lib/intercity-bus.ts`；E2E `e2e/intercity-bus.spec.ts`。

### 日本紅葉・楓葉時間表 `/tools/koyo`＋`/tools/sakura` 的日期檢查（2026-12-09，新工具挑題「紅葉平年日」；只有中文版，分組 `jp-trip`）
- 為什麼：12～2 月是台灣人訂春天賞櫻機票的時候。總機更正：站上已有 `/tools/sakura`（13 城、中英日），**櫻花不另做重複的工具**，只在 sakura 頁補缺的（選城市＋日期 → 「滿開後幾天、約幾分開」，`features/sakura/components/SakuraDateCheck.tsx`，client、不存輸入、不寫網址、只有中文頁；**sakura 頁的 title／description 沒動**，要改要有 GSC 數據並先問總機）。紅葉做成**獨立頁 `/tools/koyo`**、不併進 sakura 頁做季節切換：搜尋意圖不同（楓葉見頃）、sakura 頁 title 正在被調，混在一起會稀釋；兩頁用同一份資料與判斷
- 資料 `features/koyo/data/data.json`（進 git，網站不連氣象廳；58 個站含櫻花）由 **`python3 -X utf8 scripts/gen-sakura-koyo.py`** 產生（需要網路；只用標準庫，`-I` 也行）。來源＝氣象廳生物季節觀測 6 頁：`sakura_kaika／sakura_mankai`（直接有「平年日」欄）、`phn_012／013／014／015`（銀杏黃葉／落葉、楓葉紅葉／落葉）。
  ⚠️ **紅葉那四頁沒有平年日欄**，只有觀測日＋「平年差」（註明跟 2020 年平年值的差）→ 平年日＝觀測日 − 平年差；頁面有 2025、2026 兩年，**兩年各算一次必須同一天，不同就中止不寫檔**（2026-12-09 實測 196 筆：148 筆兩年一致、48 筆只有一年有值）。換年份後頁面標題會變「(2026年-2027年)」，腳本從標題抓年份。
  定義出自氣象廳 `shishin.pdf`（生物季節観測指針）：紅（黃）葉日＝標本木大部分變色、幾乎看不到綠色的第一天；落葉日＝約 8 成葉子落下；開花＝5～6 朵以上、滿開＝約 8 成以上花苞開了
- 只放官方有數字的：櫻花 58 站、銀杏黃葉 48、楓葉紅葉 51（`/tools/koyo` 的下拉只列有紅葉或黃葉的站）；稚內、網走、沖繩各站沒有楓葉銀杏→畫面寫「氣象廳沒有這個地點的資料」，**不補、不拿鄰近城市代替**。北海道楓葉是代替品種（`kaede.alt`）。中文名與網址 id 在 `data.ts` 的 `NAMES`（新增站要同時補，`data.test.ts` 擋漏）
- 判斷 `status.ts`：櫻花滿開前 3 天～後 4 天＝最好看（沿用 `/tools/sakura`）、後 10 天內＝落花、再後＝花期已過；「約 N 分開」＝開花日 1 分→滿開日 8 分直線推算（粗估，頁面與 FAQ 都寫明不是官方）；葉子最好看＝紅（黃）葉日起、到落葉日前的前 4 成時間（粗估）。日期離現象超過 45 天不列進結論；跨年取最近一年。**這些粗估門檻改了要同步改頁面說明與 FAQ**
- 介面：`features/koyo/components/KoyoTool.tsx`（client，`?c=kyoto&d=11-25` 可分享，年份固定 2027 只看月日）＋ `Timeline.tsx`（秋 10～12 月一條，銀杏、楓葉各一列，淺色＝期間、深色＝最好看、黑線＝日期；每列上面有文字日期，圖是輔助）＋「這天哪些城市剛好」（先 8 站、其餘收合；`features/koyo/lib/best.ts`，另一支檔案是因為它要整份 STATIONS，`SakuraDateCheck` 不該把整份帶進 bundle——sakura 頁的 server 端用 `sakuraStations()` 挑 13 城當 props 傳進去）。**沒有地圖**（氣象廳沒給座標，不手填）。今年預測只放連結（tenki.jp／Weathernews），不抄數字
- 測試：`features/koyo/lib/data.test.ts`（日期是真的日期、每站有中文名與地區、跟 `/tools/sakura` 的 13 城一致、手算對照東京楓葉 11/28 等、狀態判斷）、`e2e/koyo.spec.ts`、`e2e/sakura.spec.ts` 的日期檢查兩項。部落格草稿 `content/blog/sakura-koyo-north-south.mdx`（福岡→札幌櫻花差 36 天、札幌→福岡楓葉差 34 天）

### 結論先行包：櫻花、紅葉的「今天」一句話（2026-12-10；Meta AI 健檢 P0-3）
- 起因：Meta AI 清單說「工具頁先講規則、答案在後面」。總機先量實際手機 390×844（正式站，見下表）——**清單的螢幕數有些已經過時**：年末年始 12/06 就改成一句總結＋時間軸（2.5 屏、結論 0.30 屏）、METAR 已把分類收進 `CollapsePanel`（2.4 屏、白話摘要 0.40 屏），這兩頁**沒有再動**；真正缺的是櫻花（結論在 1.23 屏）跟紅葉（沒有「今天」結論，要選日期才有）。
- 櫻花 `/tools/sakura`：最上面（標題下、「預測還沒公布」卡片之前）放兩句——`SakuraToday`（`features/sakura/components/`，client）「今天（12/10）福岡的櫻花：…」＋ `SakuraLead`（`SakuraList.tsx` 匯出，從原本列表裡的 `SakuraSummary` 拆出來；中英日三頁都用，英日沒有「今天」那句）「平年最早開的是…」。時間軸圖 `SakuraTimeline` 留在日期檢查後面。
- 紅葉 `/tools/koyo`：`KoyoTool` 最上面加 `data-testid="koyo-today"`，跟著下面選的城市換（預設東京）：先講離今天最近的現象（銀杏或楓葉），第二個現象小字放在下面；離季節超過 45 天就改講「不是東京的紅葉季：最近的是…平年幾號開始、約 N 天後」。
- 判斷在 `features/koyo/lib/today.ts`（純函式，**不讀時間**，今天由呼叫端傳進來，`today.test.ts` 指定日期驗）：沿用 `status.ts` 的平年日與粗估門檻，所以那些門檻改了這兩句自動跟著變。**不是今年的預測**，兩句旁邊都有寫。
- 「今天」怎麼取：`shared/client/use-today.ts` 的 `useTodayMd()`／`useTodayYmd()`＝`useSyncExternalStore`，server 與 hydration 第一次回 `""`（所以靜態外殼不會把 build 那天凍進 HTML，不需要 `connection()`＋Suspense），hydration 後換成台灣日期（`twYmd`）。呼叫端要**預留高度**（`min-h-*`）免得 CLS。e2e 用 `page.clock.setFixedTime()` 定日期。
- 還沒選日期的預設答案（Meta AI 第二版真瀏覽器實測：判定區空白）：`today.ts` 的 `sakuraNormal`（`SakuraDateCheck` 結果框，「東京的櫻花平年 3/24 開花、3/31 滿開，建議安排 3/28～4/4」）、`autumnNormal`（`KoyoTool` 的 `sk-normal` 列表，銀杏、楓葉各一列）。紅葉頁點快速日期／選日期後 `setReveal` → effect 檢查 `sk-result` 在不在視窗內，不在就 `scrollIntoView({ block: "nearest" })`（`prefers-reduced-motion` 時 `behavior: "auto"`）；櫻花頁結果框就在按鈕下面，不需要捲。**這輪 e2e 新增的兩個測試因為總機暫停測試站，沒跑過，只過 tsc、oxlint、vitest。**
- 年末年始、METAR 不加錨點目錄：頁面各 2.5／2.4 屏，目錄比內容還長（站長：頁尾不能比主角長）。要加之前先量。
- 手機 390×844 量測（正式站→改後，實測；`min-h-*` 預留高度是照這個量的）：
  - 櫻花：總高 7,033→7,074px（8.3→8.4 屏）；「平年一句話」從 y=1,038（1.23 屏）→ 320（0.38 屏），新增的「今天」句 y=228（0.27 屏）
  - 紅葉：總高 1,798→1,966px（2.1→2.3 屏）；沒有結論（要選日期才有）→ 今天句 y=260（0.31 屏，112px）
  - 年末年始 2.5 屏（結論 0.30 屏）、METAR 2.4 屏（白話摘要 0.40 屏）：沒改
- ⚠️ 桌機記憶體吃緊時（可認可記憶體長期 < 6 GB），冷 build 會 `Zone Allocation failed`／exit 134：試過在**自己 worktree** 暫時把 `next.config.ts` 的 `experimental.cpus` 設 4～6（19→4 個 worker）就過了，**build 完立刻 `git checkout next.config.ts`，不要 commit**。另外 `test-server.js` 自動挑的 port 會跟別的 session 搶（3201 同時被兩邊拿到、log 互蓋），自己指定 `--port 32xx`。

### 日本 47 都道府縣・台灣人住宿熱度地圖 `/tools/japan-stays`（2026-12-14，大工具 B：使用者「大家都想玩、像選舉地圖」，三家 AI 討論後選這個；細節決定由總機代決）
- **資料**：觀光廳「宿泊旅行統計調査」第 2 次速報 Excel 的「参考第1表」（47 縣 × 國籍別 外国人延べ宿泊者数，人泊）。授權＝**公共データ利用規約（第1.0版）**：出處＋「加工註記」都寫在 ToolNote。
  `python3 scripts/build-japan-stays.py`（列表頁找 xlsx → 解析 → `src/features/japan-stays/data/stays.json`，2015-01 起每月，約 158KB）：只抓 JSON 沒有的月份、下載間隔 3 秒、xlsx 留在 `%TEMP%\kbs0830-japan-stays`；
  欄位照表頭名稱找（台湾／韓国／香港／外国人合計）、47 縣對不齊或沒有台湾欄的月份記進 `missing`（頁面標「沒有資料」，不硬套）；解析方式改了把 `PARSER` 加 1。單元測試 `python3 -m unittest scripts/test_build_japan_stays.py`。
  **每月一次**：觀光廳月底公布（12/24 出 10 月、2027/1/29 出 11 月），跑完 `git diff` 看最新月份，commit。
- **兩個要誠實標的地方**：2026-01 起國籍別範圍從「從業者 10 人以上」改成「客室 20 室以上」（`b` 欄位；跨過的比較標「統計範圍不同，僅供參考」）；觀光廳標 `*`（標準誤差率 ≥ 30%）的縣淡化＋「誤差大」、排行預設不列（`e`）。
- **畫面**：第一屏＝最新月份台灣人泊前 5 縣（server 算、`BarList`）；地圖顏色預設「占外國旅客比例」（主指標，同表同範圍，受改範圍影響小），可切人泊；台灣／韓國／香港切換；明細同時比去年同月與 2019 同月、近 25 個月小長條圖；排行高→低／低→高、先 10 個；分享圖卡（`CardDownload`）。預設選福岡（網站定位）。
  第一次只傳 3 個月給 client（`lib/data.ts` 的 `firstSlice`），整份歷史在掛上後 `import()` 資料檔（獨立 chunk）。
- **共用日本地圖** `src/shared/japan-map/`（都道府県踏破地圖也用）：`JapanMap`（實際形狀，Natural Earth 10m public domain，`scripts/build-japan-geo.py` 自己讀 shp／dbf、簡化成 20KB 的 `geo-pref.json`，沖繩在左上小框）、`JapanTileMap`（9 欄 × 13 列方塊地圖，手機 < 640px 用、撐滿內容寬：390 寬每格約 35px、360 寬約 32px，格內短名 1～2 字、完整名在 `corner`；左上空白 `TILE_CORNER` 放 `corner`；選取用格子內側框，不改大小；格子 < 44px，排行是可點的替代清單）、`prefectures.ts`（JIS 代碼、中日文名、方塊位置）、`types.ts`（`cells: Record<代碼, {fill, tip, dark?, dim?, nodata?}>`）。
  鍵盤導覽 `shared/client/map-nav.ts`（從 election-map 搬來，選舉地圖改 import 這裡）。
- E2E `e2e/japan-stays.spec.ts`（桌機 1440＋手機 390／360：方塊每格 ≥ 30px、字不裁、沒有橫向捲動）；單元測試 `features/japan-stays/lib/model.test.ts`（含真資料對觀光廳原表的抽查）、`shared/japan-map/prefectures.test.ts`。

### 日本 47 都道府縣踏破地圖 `/tools/japan-visited`（2026-12-15，大工具 D：台灣人視角、能分享能引流）
- **操作**：選「筆刷」（住過／玩過／路過／擦掉，預設玩過）再點縣；同一種再點一次＝取消。住過＝過夜、玩過＝下車玩沒過夜、路過＝只經過。分數住 3／玩 2／路 1（經縣值滿分 141），踏破＝三種都算。
- **狀態**：`useLocalStorage("japan-visited:v1")`（存 `?v=` 同一串）＋暱稱 `japan-visited:name`；每次改都 `replaceQuery` 寫回網址。編碼在 `features/japan-visited/lib/model.ts`：每縣 2 bit、3 縣一個 base64url 字元＝16 字元，尾巴的「沒去過」省略；格式不對回 null（不當成全空）。
- **分享連結打開＝唯讀**（`?v=` 跟自己存的不同時）：上方一條「存成我的地圖」（自己有紀錄先 `ConfirmModal`）／「回到我的地圖」，不會默默蓋掉自己的紀錄。
- **台灣人視角**：`lib/tw-pop.ts`（server-only）用 japan-stays 的 `STAYS` 最新 12 個月台灣人泊 → 各縣占比＋名次，只傳 47 個數字給 client。「台灣人在日本住的每 100 晚，有幾晚在你去過的縣」、熱門（前 10）／冷門（31 名後）、王道派／均衡派／秘境派（平均名次 ≤12／≥26）、「下一站」（差 1～2 縣就制霸的地方優先）。japan-stays 的 `index.ts` 因此多公開 `lib/data`、`lib/source`。
- **畫面**：桌機實際形狀地圖、手機方塊地圖（左上角放踏破率＋稱號）；方塊 < 44px，所以 `VisitedList`（`<details>`，八地方分組，每縣 4 顆 44px 按鈕）是後備。八地方踏破率可依踏破率高→低／低→高或北→南排（`SortControl`）。分享圖 `VisitedCard`（540×675 SVG → `CardDownload` 1080×1350 PNG，顏色照 levelFill 比例先混好寫死；`CardDownload` 只有 32px 高，外面包一層撐到 44px，沒改共用元件）＋複製連結＋`navigator.share`。
- 測試：`features/japan-visited/lib/model.test.ts`（編碼來回、壞網址、稱號、制霸、台灣人視角、下一站）、`e2e/japan-visited.spec.ts`（點縣→踏破率、重新整理還在、取消、九州制霸、排序、PNG 下載、分享連結唯讀→存成我的、手機 390／360 方塊＋44px 清單、沒有橫向捲動）。
