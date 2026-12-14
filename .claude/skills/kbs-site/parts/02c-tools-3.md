## /tools 各工具細節（3/3：地震、JR Pass、我的旅程、清單合併、班號、實玩回饋）

### 日本地震即時・旅客版 `/tools/japan-earthquake`（2026-12-08，新工具挑題第 3 名；只有中文版）
- 為什麼：每次大地震「日本地震」在台灣爆量搜尋，新聞站只報「哪裡地震」；這頁多做旅客要的：最大震度在室內是什麼感覺、電車會不會停、該做什麼，**每一句附官方出處**（`features/japan-earthquake/lib/guide.ts`，查證日 `CHECKED`）。
- 資料：氣象廳 `bosai/quake/data/list.json`（公開、免金鑰，約 300 筆＝最近一個月）。一個地震（`eid`）會有 震度速報 → 震源に関する情報 → 震源・震度情報（→ 顕著な地震の震源要素更新，座標是**度分**格式 `+3218.4+13026.5`）好幾筆電文，`parse.ts` 照 `ctt` 先後合併；遠地地震、南海トラフ「関連解説情報」（定期）不進清單；標題含「臨時情報／後発地震注意情報」的只照抄標題當提醒，不自己解讀。
- 抓取：`source.ts`（`server-only`）**最快 3 分鐘一次、失敗也算一次**（使用者：外部 API 不要太頻繁），快照存 `data/jma-quake.json`（解析後最新 150 筆，跨重啟也守住 3 分鐘、氣象廳掛掉給上一份並標「連不到」）；同時只抓一次（globalThis promise）。瀏覽器不連 jma.go.jp（CSP 不用改）。
- 測試站：`scripts/test-server.js` 設 `JMA_QUAKE_OFFLINE=1`＝只讀快照、永遠不連氣象廳；`e2e/japan-earthquake.spec.ts` 在 `%TEMP%/kbs0830-test/<port>/data/` 寫快照決定畫面（有資料／舊資料＋臨時情報／沒資料後備），最後刪掉。單元測試 `parse.test.ts`（真資料剪的 fixture `fixtures/list-sample.json`）、`source.test.ts`（3 分鐘、失敗冷卻、同時一次、offline）。
- 頁面：`features/japan-earthquake/components/QuakeView.tsx`——外殼（頁首、震度說明、行動卡、問答、出處）build 時畫好，只有即時那塊在 `<Suspense>` 裡（`await connection()`、`Date.now()` 在 `loadQuakes()`）；`AutoRefresh` 3 分鐘、背景分頁不刷。地圖 `QuakeMap.tsx` 是零 JS SVG，陸地輪廓用 `features/japan-earthquake/lib/jp-outline.ts`（手工簡化海岸線，2026-12-12 取代原本 82 個機場的淡點排），圓大小＝規模、顏色＝震度三段（1–2 灰、3–4 `--accent`、5 弱以上 `--warn`）。
- 版面（2026-12-08 Gemini neon-medium 看 11 張截圖後調整）：大震度方塊上面加小字「震度」（只有數字會被看成「第 1 筆」）；時間寫「台灣 …（日本 …）」＋「N 小時前」；7 天統計下補「最大一次」（可能已掉出最近 12 次清單）；地圖畫的是**最近 7 天**（跟統計同範圍，標題寫個數），一般點不畫外框、只有最新一筆有外圈，城市名最後畫、帶 `--bg` 描邊；清單第二行補「最強的縣」（不自己推震央在哪縣）；各級室內描述收進每段的原生 `<details>`（手機 5.8 → 5.4 屏）。7 天長條 0 次的格子用 `--border`，不上 `--warn`。沒採用：收手機清單（頁長已夠短）、回頂端按鈕壓字（全站元件）。
- 查不到所以沒寫：JR 東日本的旅客說明 PDF 對自動抓取回 403（沒讀到內容）；海嘯「現在有沒有生效」（`bosai/tsunami/data/list.json` 要解析解除電文，怕誤報）只給氣象廳地圖連結；東海道新幹線「震度 4 程度」出自 JR 東海 2012 新聞稿，頁面有寫年份。

### JR Pass 划算計算機 `/tools/jr-pass`（2026-12-09，使用者選的新工具；只有中文版）
- 做什麼：選區段（可重複、可來回）＋行程天數 → 「每段單買／全國 JR Pass／地區周遊券組合」三條長條＋一句白話結論（例：「你的行程單買便宜 14,670 日圓，不建議買全國 JR Pass」），規則說明收在原生 `<details>`。分組 `jp-trip`
- **單程票價不另抄**：`features/jr-pass/lib/segments.ts` 直接從 `features/japan-intercity/lib/japan-intercity.ts` 的 `ROUTES` 取 20 段 JR 票價（大阪／京都→奈良取 JR 不取近鐵；富士回遊、小田急、近鐵不收），另加東京→博多 23,810（同一次マイ・ダイヤ查詢）。japan-intercity 重查票價後這頁自動跟上；`segments.ts` import 整份 japan-intercity，**只在 server 用**，client 元件從 props 拿 `SEGMENTS`
- 券價與のぞみ利用券在 `features/jr-pass/lib/passes.ts`（`PASS_SRC`、`PASS_CHECKED`）：全國 JR Pass 用**官網購買價**（7 日 50,000）；2023-10 漲價前 29,650、2026-10-01 起海外代理店 53,000（官網「一定期間」維持原價）都出自 JR 集團新聞稿 PDF。地區券 10 張：JR 九州全九州／北九州、JR 西日本關西廣域／關西廣島／山陽山陰、JR 北海道全線／札幌富良野，以及 **JR 東日本 3 張（2026-12-10 用瀏覽器讀官網頁，curl 會 403；`EAST_CHECKED`）**：東京廣域券 3 日 16,000（涵蓋只有東京→輕井澤；東北新幹線只到那須鹽原、北陸只到佐久平，仙台金澤不算）、東日本券 5 日 35,000／10 日 50,000（仙台、輕井澤；北陸只到上越妙高不含金澤）、東日本・南北海道券 6 日 40,000（仙台、札幌→小樽、札幌→函館；路線圖寫旭川與輕井澤在範圍外）。涵蓋範圍只收官方路線圖明確畫出的；富士急、箱根不是 JR 且沒有新宿→河口湖區段，所以東京廣域券的富士急用法沒算進去（要補得先查富士急票價）；官網另有「JR 東北・南北海道券」32,000／6 日沒收。
  ⚠️ のぞみ利用券以官網「全區段價格表」PDF 為準：博多～熊本 2,890、博多～鹿兒島中央 5,150（2023 新聞稿寫 2,530／4,500，已改過）。JR 西日本地區券官方路線圖寫「Including NOZOMI and MIZUHO」（不用加錢）；JR 九州券不含博多～小倉
- 計算 `features/jr-pass/lib/calc.ts`（純函式，瀏覽器跟測試共用）：全國 JR Pass 取 7／14／21 日第一個 ≥ 行程天數；地區券把所有組合（目前 10 張券，最多 1,023 種）全算、挑最便宜，組合裡每張券都要有「只有它涵蓋」的區段；只用一張時照行程天數挑幾日券，兩張以上每張用最短天數（畫面寫出天數）。同價時偏向單買。網址 `?s=hakata-hiroshima,osaka-kyoto.2&d=7&nz=1`
- 查不到所以沒放：JR 東日本外國旅客券（官網對自動查詢回 403）→ 東京出發只比單買跟全國券；JR 九州線上預約價（官網只寫「有不同價格」）；JR 西日本頁面寫價格是 2024-08-01 資訊（2026-12-09 打開仍是同樣數字）
- 測試：`features/jr-pass/lib/calc.test.ts`（部落格引用的每個數字都有一條）、`e2e/jr-pass.spec.ts`（工具頁沒有 data-hydrated，用 `gotoIsland` 等常見行程按鈕水合）。查證紀錄：side-session-notes `jr-pass-research-2026-12-09.md`
- 部落格草稿 `jr-pass-after-price-hike-who-still-wins`（6 條行程實算：東京⇄博多來回 47,620 也比 7 日券便宜；北九州券省 19,920）
### 我的日本旅程 `/tools/my-trip`（2026-12-09，使用者選「我的旅程整合頁」；只有中文版）
- 做什麼：填出發日、回程日、城市（13 城，最多 4 個、最長 30 天），一頁六塊「一句白話結論＋補充＋連回原工具」：天氣・穿著、假日・人潮、櫻花・紅葉、日圓匯率、最近地震、出發前準備。**不搬原工具**，每句點進去才是完整內容。
- 為什麼是 `/tools/my-trip` 不是 `/trip`：登記進 `TOOL_PAGES` 就自動有選單、/tools、Ctrl+K、sitemap、llms.txt、FAQ JSON-LD；`/trip` 全要手動加。分組 `jp-trip`，排在組內第一個
- 計算全在 `features/my-trip/lib/plan.ts`（純函式，瀏覽器跟 `plan.test.ts` 共用），資料**全部 import 現有模組**：`jp-holidays`（祝日、連假）、`tw-jp-holidays`（`TW_LONG` 台灣連假，只有 2027；沒資料的年份明說「還沒收錄」）、`sakura`（平年值、`viewingWindow`）、`outfit`、`japan-earthquake/parse`（震度、縣名）、`plug-check`（東 50Hz／西 60Hz）、`power-bank/rules`、`taiwan-customs/rules`、`japan-tax`（退稅門檻）
- 伺服器端 `features/my-trip/lib/live.ts`（server-only）：**不新增外部呼叫**——預報＝`getJapanForecast`（13 城一次請求、3 小時）、匯率＝`getJpyRate`＋`JpyHeadline` 的 `cheapestCashBank`／`cheaperThanPct`、地震＝`getQuakeFeed` 快照（只傳最近 7 天、每筆 4 欄）。月平均 `NORMALS`、紅葉 `KOYO`（city-guide 每月特色裡有「紅葉／楓」的那句）也在這裡算好當 prop，client 不載 13 城氣候 JSON
- `outfitFor` 因此從 `fukuoka-climate.ts` 搬到 `features/japan-weather/lib/outfit.ts`（不帶 JSON）；`fukuoka-climate.ts` 照舊 re-export，其他呼叫端不用改
- 頁面：`features/my-trip/components/MyTripView.tsx`——外殼（頁首、問答、資料說明）靜態，表單＋六塊在 `<Suspense>` 裡（`await connection()`、`Date.now()` 在 `loadTripLive()`），client `TripPlanner.tsx` 用 `useSearchParams`
- 行程來源（先到先用）：這次改過的 → 網址 `from`／`to`／`c` → localStorage `my-trip` → 範例（3 週後、5 天、福岡，畫面標「範例：」）。改了同時寫 localStorage 與 `replaceState`；「清除我的行程」清 localStorage。網址只放日期與城市代碼
- 天氣：行程在今天起 4 天內那幾天用預報（預報不夠長寫「預報只到 M/D」），其他用每月平均；跨兩個月照比較冷的月份給穿著；多城時結論寫最冷的城市
- 紅葉：另一個工人在做紅葉工具；這頁目前用 city-guide 的每月特色（寫「通常」），紅葉工具上線後把 `KOYO` 換成那份資料、連結改連過去
- 測試：`src/features/my-trip/lib/plan.test.ts`（21 題：網址來回、黃金週＋台灣勞動節、跨年、お盆、花期前後、預報不夠長、地震只算要去的縣、臨時情報 warn、50／60Hz）、`e2e/my-trip.spec.ts`（照網址命名自動挑到；測試站沒有地震快照＝「讀不到」後備句）


### /tools 清單合併（2026-12-10，44 → 37 張卡；文章 `tools-44-to-37`）
站長：「幫我整理 tools，能合併就合併」，兩種都做——**網址合併**（頁面真的併成一頁）跟**清單合併**（網址不動，只在 /tools 收成一張卡）。
- **網址合併**（舊網址在 `next.config.ts` 308；canonical、sitemap、FAQ 都跟著；`tool-views.ts` 的 `MERGED` 讓舊網址的瀏覽數算進新頁）：
  `power-cost` → `vram#power`（zh／en；`VramView` 兩個 `Tabs syncHash`，分頁 key＝舊網址最後一段）、`fukuoka-day-trips` → `japan-intercity#fukuoka`（只有中文；**英文頁 `/en/tools/fukuoka-day-trips` 留著**，登記在 `EN_ONLY_TOOL_PAGES`，不進 `TOOL_PAGES`，sitemap／JSON-LD／`/en/tools` 另外補）、三個主題頁（見上）。
  兩份 FAQ 用 `faq-sources.ts` 的 `mergeFaq()` **交錯**合併（`ToolFaq` 與 JSON-LD 只輸出前 3 題，直接串接的話被併進來的那份看不到）；日期排序參數撞名要改（`DayTripsBody sortId="trips-sort"`）
- **清單合併**：`tool-registry.ts` 的 `TOOL_CHILD_PAGES`（子→主）：`power-bank`／`taiwan-customs`／`japan-entry` → `luggage-rules`、`koyo` → `sakura`、`jr-pass` → `japan-intercity`。
  網址、頁面、sitemap、Ctrl+K 都不動，只有 /tools 與首頁張數、右上選單（`isTopLevelTool`）不再單獨列。`rankOverview` 仍回傳完整 groups（每個工具有 `parent`），`foldCards()` 才折成「主卡＋`kids`」；子頁瀏覽數加進主卡排序，最常用與「新」只放主卡
  （「新」略過永久子頁：`newTools` 濾掉 `toolParent`）。`ToolRow` 的子連結 `data-tool-kid`，一行小字「＋ 行動電源 · 回台免稅 · 日本入境」，手機 `min-h-11` 觸控區、不讓卡片變長；名稱用 `ToolDetail.short`。
  搜尋與我的最愛仍包含子頁（`SearchItem.row` 指向主卡那一列）。**英文版**：主卡沒有英文頁的子頁自己升格成卡（`/en/tools` 的 `taiwan-customs`／`japan-entry`）
- **季節收合**：`ToolDetail.season = {from,to,parent}`（MM-DD，可跨年）；今天（`toolsToday()`，不能 `new Date()`）不在季節內就收成 `parent` 的子連結。目前只有 `japan-new-year`（12-01～01-04 → jp-holidays）、`sapporo-snow-festival`（12-01～02-11 → ski-weather）。sakura／koyo、ski-weather、new-year-holiday-2027 沒做（沒有乾淨的父卡）。右上選單是靜態的，不收合
- **張數的唯一出處**：`tool-catalog/lib/tool-cards.ts` 的 `toolCardCount(locale)`（首頁「全部 N 個 →」、`home-evidence` 用）；不要再 `TOOL_PAGES.length`。**12/13 起改成 `shared/registry/tool-list.ts` 的 `toolCount`，5 個子頁全部升格，見下一節**
- 擋漏：`tool-registry.test`（子頁完整性、season、`isTopLevelTool`）、`tools-overview.test`「清單合併」、`e2e/tools-merge.spec.ts`（308＋錨點不被導覽列蓋住＋兩個分頁）、`e2e/tools-children.spec.ts`（子連結、390px 一行、搜尋、最愛、選單、英文）

### /tools 依旅程階段分組＋5 個小連結升格（2026-12-13）
使用者 12/13：「全部都升格，但是 tools 的排列方法稍微改變一下～」，排列選「依旅程階段分組」，旗艦大卡「不做」（保留依流量的「最常用」）。依據：麻糬的分類建議 `content/drafts/_research/mochi-tools-taxonomy-2026-12-13.md`＋查證回覆 `kbs0830-taxonomy-reply-2026-12-13.md`。
- **分組（`TOOL_GROUPS`，選單、/tools、日文版、llms.txt、首頁「旅行工具」共用一套）**：出發前・挑日子（`jp-trip`）→ 出發前・錢與行李（`jp-money`）→ 飛機與機場（`air`）→ 在日本・福岡生活（`jp-life`，新）→ 台灣・交通（`transport`）→ 台灣・資料地圖（`data`）→ 架站・寫程式（`dev`）。
  **id 沿用**：`#g-jp-trip`（舊 /tools/japan-guide 308）現在是「出發前・挑日子」、`#g-air`、`#g-data` 不變；只有 `jp-life` 是新的。/tools 自己拆的「季節與活動」（`splitSeasonal`）取消：季節工具本來就是「挑日子」那組。`splitSeasonal` 暫時留成原樣回傳（`tool-search.test.ts` 還在呼叫），之後刪
- **升格**：`TOOL_CHILD_PAGES` 清空（機制留著）。JR Pass 在 `jp-life`（緊接城市間交通）、日本入境／行動電源／回台免稅額在 `jp-money`（緊接行李規定）、紅葉在 `jp-trip`（緊接櫻花）。淡季的年末年始、札幌雪祭照舊收成小連結（`season`）
- **工具數的唯一出處**：`shared/registry/tool-list.ts` 的 `listedTools(locale)`／`toolCount(locale)`（client 也能用）。/tools 標題、搜尋框、右上角選單（N）、首頁「全部 N 個」、Hero（`toolCardCount` 改成直接回 `toolCount`）都讀它。
  數的是「清單上的工具」＝主卡＋淡季收成小連結的季節工具，所以不隨日期變、選單（靜態）跟 /tools 永遠一樣。英文選單改成只列有英文頁的工具（以前連中文頁也列，選單 48 vs /en/tools 35）。
  擋漏：`tools-overview.test`「工具數只有一個出處」（`buildOverview` 畫出來的卡＋小連結＝`toolCount`，中英、季節內外 4 個日期）、`tools-count.test`（原始碼層級：總覽、選單不能再自己數）
- **排序切換**（使用者 12/02「有排名就要能選高到低、低到高」）：`ToolSort.tsx`（client）在清單上方「常用 多→少／少→多／新上線」，用 CSS `order` 重排組內順序（`:where([data-tools-list]) [data-tool=…]`，權重比搜尋的相關度排序低，搜尋時搜尋優先）；瀏覽資料不夠（manual）時只有「站長推薦／新上線」
- 清單邏輯從 `ToolsOverview.tsx` 搬到 `tool-cards.ts` 的 `buildOverview(locale, views, today)`（單元測試要用）。首頁 `home-tools.ts` 的 `TRAVEL_GROUPS` 加 `jp-life`（挑的範圍不變）
- 測試：`tools-overview.test`、`tool-registry.test`、`tools-count.test`、`e2e/tools-children.spec.ts`（改寫：升格、數字一致含選單、排序切換、英文）、`tools-overview.spec`／`tools-merge.spec` 的組名

### 日本買房・持有成本試算 `/tools/japan-home-cost`（2026-12-10，工具盤點 N1；中文＋英文，沒有日文版）
- 給「考慮在日本買小套房、不長住」的台灣人的**通用試算**：不放站長物件的任何資料、不放推廣連結。分組 `jp-money`。站長經驗文章草稿 slug `fukuoka-35sqm-condo-costs-taiwanese-buyer`（content/drafts，待 /admin/blog 核准；只用私人檔 A 級數字）
- 稅率與參考值全在 `features/japan-home-cost/lib/rates.ts`（`SRC` 官方出處、`CHECKED` 查證日、`EXPIRY` 快到期的特例，頁面「稅率出處」段落照這份列）；計算 `lib/calc.ts`（純函式，`asOf` 由呼叫端傳，決定特例過期與第 1 年是哪個年度）；單元測試 `lib/calc.test.ts`（仲介上限、登錄免許、取得稅住宅特例、固都稅減額與免稅點、10 年合計、FAQ 引用的預設值總額）
- 畫面：`components/HomeCost.tsx`（client；有改的欄位寫進網址 `p a y new self ag lv bv la cp fp m r rb s1 o1 oy sc rm tf mf`）、`StackBar.tsx`（一次性／每年堆疊長條，強調色深淺 `color-mix`）、`TenYearChart.tsx`（三情境累計折線，純 SVG）、`JapanHomeCostView.tsx`（頁框、非居住者注意、出處＋查證日、免責一句）。換台幣打既有 `/api/jpy-rate`（臺灣銀行即期賣出），只抓一次
- ⚠️ 查證時的發現：**國稅廳網站 2026-12-09 起暫停服務**（偵測到可疑通信，全站 503）→ 登錄免許稅、印紙稅、所得稅改用 e-Gov 法令 API v2（`laws.e-gov.go.jp/api/2/law_data/<lawId>?asof=YYYY-MM-DD`，`law_full_text` 是 base64 XML）讀法條。**v1 API 給的是舊版**（措置法 §72 土地 1.5% 寫到 2026-03-31，v2 是 2029-03-31），一定用 v2＋asof
- ⚠️ 2026-04-01 起改了一批門檻：不動產取得稅免稅點（土地 16 萬、売買家屋 34 萬）、中古／新築控除面積 40～240㎡（原 50）、新築固定資產稅減額 40～240㎡（原 50～280，到 2031-03-31）；固定資產稅家屋免稅點令和 9 年度起 30 萬。網路文章多半還是舊數字
- 簡化（頁面 ToolNote 有寫）：面積用專有面積、固都稅不算負擔調整、評價額 10 年不變、只填年份時跨規則那年取對使用者較貴的一邊；評價額留白 → 成交價 × 30%（土地 40%）估算，**沒有官方比例**；管理費留白 → 令和5年度マンション総合調査 每戶 11,503；修繕積立金留白 → 國交省指引平均（<5,000㎡ 335 円/㎡・月）× 面積；修繕情境「溫和」「2 倍」＝第 6 年起 ×1.3／×2（假設）
- 查不到：臺灣銀行匯出匯款收費（官網與 data.gov.tw CSV 都被機器人驗證擋，沒繞過）→ 手續費讓使用者填，不給預設；司法書士報酬沒有法定價 → 預設 0。查證紀錄：side-session-notes `japan-home-cost-research-2026-12-10.md`
- E2E `e2e/japan-home-cost.spec.ts`（照網址命名自動挑到；`gotoIsland` 等 `hc-reset`；瀏覽器時鐘固定 2026-12-10；英文頁沒有漢字的檢查寫在自己的 spec，沒動共用 i18n spec）

### 班號查詢 `/tools/flight-number`（2026-12-10，後台待辦「【GSC】班號搜尋」＋工具整併報告 N3；有英文版 `/en/tools/flight-number`，日文版沒做）
- 做什麼：輸入班號（`CI110`、`ci 110`、`ＣＩ１１０`、`CI-0110`、雷達呼號 `CAL110`、`B7 8689`、共掛班號 `JL5126` 都行）→ 航空公司、起降機場、表定時間（台灣時間＋當地時間）、週幾飛、飛行時間、通常機型（有查過才顯示）、**今天**的即時狀態、近 28 天在小港看板的準點紀錄、自家雷達有沒有收到過、同航線其他班號；查不到給同一家航空公司相近的班號
- 做法：GET 表單 `?q=`（`next/form`，有沒有 JS 都能查、網址可分享）；頁面讀 `searchParams` → Cache Components 下頁首＋輸入框＋說明是外殼，結果在 `<Suspense>` 裡（`loadLookup` 先 `await connection()` 再 `Date.now()`）。build 表上是 ◐
- **資料全是站上本來就有的，沒有新增任何外部請求**（TDX 每分鐘 5 次額度一次都沒動）：
  - 表定：`public/air-schedule/tw-jp.json`（TDX 台日直飛班表，`scripts/build-air-schedule.mjs` 每週抓）。`lib/schedule.ts` 依班號重建索引、**保留每一段班表期間**（航線頁的 `air-schedule.ts` 把同班號合併成「最常見的」，這裡要照期間列，例：CI2131 同一個起飛時間在班表裡有三種抵達時間；369 班裡 85 班分成不只一段）。2026-12-07 版：369 個營運班號、含共掛共 644 個可查、110 條單向航線、37 個機場、17 家營運航空公司（只涵蓋台灣⇄日本直飛，未來約 4 週）
  - 今天：`getBoards()`（小港、福岡看板，3 分鐘快取）。比對規則在 `lookup.ts` 的 `matchesBoard`：班號（含看板列出的共掛班號）＋方向＋對方機場要跟表定航線一致；航線不經過小港／福岡的不看（畫面寫「本站只接這兩座機場的看板」）。看板抓不到＝「暫時抓不到」，今天沒對到＝「看板上找不到這班」，三種都是清楚的文字
  - 近 28 天：`data/airport-delays.json`（11/25 起每 20 分鐘記的小港看板）→ `lib/history.ts`。口徑跟 `/airports/khh` 一致（晚 15 分鐘內算準點、取消不算、已結束少於 5 班不給百分比），一天一格；**只有高雄那一端、記錄偶爾會漏，所以不把「看板上沒有」寫成「沒飛」**。不在台日班表、只在小港看板出現過的班號（香港、首爾、澎湖…，約 230 個）也查得到，畫面標「不在台日直飛班表，只有看板上的紀錄」
  - 雷達：`scripts/lib/radar-callsigns.js` 的 `lookupFlight`（跟 `/api/radar/flight`、`/radar` 的班號查詢同一份日期索引），只在跟小港有關時顯示，**只寫「高雄機場周圍」與日期（M/D）**，沒有時間、位置、涵蓋範圍；e2e 有擋
  - 通常機型：`features/travel/lib/aircraft.ts`（站長 2026-12-01 查 FR24 的手動筆記，只有約 40 班）。英文頁遇到含漢字的值（例：「787-9（長榮彩繪機）」）整條不顯示
- 檔案：`features/flight-number/lib/`（`normalize.ts` 班號正規化、`schedule.ts` 表定索引與相近班號、`times.ts` 時間算術、`history.ts`、`lookup.ts` 純函式組合結果、`load.ts` server-only 讀檔、`airports.ts`／`airlines.ts` 名稱表、`faq.ts`）＋`components/`（`LegCard` 航線圖說、`TodayBlock`、`HistoryBlock`、`FlightResult`、`SearchForm`、`FlightNumberView`）
- 時間：表定都是當地時間；日本 UTC+9、台灣 UTC+8、兩邊無夏令時間，所以用分鐘數加減（`times.ts`），**不用 Temporal／Date 算時差**；「今天」用起飛機場的當地日期（`zoneToday`＋`format.ts` 的 `zoneParts`）。飛行時間是班表算出來的，頁面寫「表定飛行時間」
- 視覺：航線示意圖說（出發機場代碼＋時間 → 抵達，中間飛行時間與細線）→ 台灣時間 24 小時軸（跨午夜切兩段）→ 週一到週日七格（今天加外框）；表格只有「同一班有多段班表期間」時當補充。唯一強調色，延誤／取消用 `--warn`
- 新增機場／航空公司：班表出現沒登記的代碼時 `schedule.test.ts` 會紅（逐一檢查所有班次的兩端機場與航空公司都有中英名稱）；`airports.ts` 補一行就好
- 沒做：每班一頁（400 頁薄內容的 SEO 風險）、日文版、凍結頁（routes、direct-flights-japan*、/airports*、airport-distance）的任何改動——12/23 後再從航線頁、`/airports/khh` 加入口連過來
- 測試：`lib/*.test.ts`（正規化各種輸入、表定、時間、歷史、查詢組合含查不到與相近建議）、`e2e/flight-number.spec.ts`（輸入→結果、共掛、查不到→點建議、看不懂、英文頁無漢字、390px、a11y 淺深色、雷達隱私）
- 部落格草稿：`班號查詢怎麼做`（`content/blog/flight-number-lookup-no-new-api.mdx`）

### 實玩回饋第一輪（2026-12-12，使用者與「麻糬」手機 390px 實玩；第八～十批）
使用者的定位結論：網站是「高雄人去福岡的規劃站」，工具要串成動線；稱讚「平年值／今年公告／去年做法分清楚」，這種誠實標示不要為版面簡潔拿掉。
| 頁 | 改了什麼 | 在哪 |
|---|---|---|
| `/tools` 搜尋 | 狀態列「搜尋「x」：找到 N 個，共 M 個」＋清除搜尋；工具數單一來源；**相關度排序**（名稱開頭 0 > 名稱包含 1 > 一句話 2 > 長說明／組名 3，同級照畫面順序），Enter 開最上面那列 | `features/tool-catalog/lib/tool-search.ts`（`rankHits`）、`ToolSearch.tsx`（用 CSS `order` 重排） |
| 櫻花 | 約幾分開（估計）、快速日期標月日、下拉依地區 `<optgroup>`（`REGION_ORDER` 在 sakura.ts，`koyo/lib/data.test.ts` 對照 `REGIONS`）、倒數 `daysUntilMd` 真實日期相減 | `features/koyo/lib/status.ts`（`bloomEstimate`）、`features/sakura/` |
| 紅葉 | 秋天結論**楓葉永遠先講**，銀杏接後面（`autumnHeadline`） | `features/koyo/lib/status.ts`、`today.ts` |
| 年末年始 | 超商「大多開」（7-Eleven、Lawson 官方 FAQ）、日本郵便配達表、博多阪急、ゆうちょ；表上方註明「以福岡為例」；新狀態 `mostly`；圖例改形狀＋文字 | `features/japan-new-year/lib/japan-new-year.ts` |
| 租屋初期費用 | 手機（<1024px）吸底合計條，明細進畫面就收（IntersectionObserver）、`inert`；sr-only status 延遲 1 秒念 | `features/rent-cost/components/RentCost.tsx`；`globals.css` 合計條出現時藏回頂端鈕 |
| 祝日連假 | 年份欄另存文字、`parseYearInput`（ok／partial／out）打滿 4 碼才換年；月份列拿掉像按鈕的列高；人少／人多＝該月日本連休＋お盆＋台灣連假聯集天數 0–3／4–8／9+，每月寫「原因：台灣…；日本…」 | `features/jp-holidays/lib/jp-holidays.ts`、`tw-jp-holidays.ts` |
| 地震 | 手工簡化海岸線（`jp-outline.ts`）、主框本州～九州＋左上奄美以南小框、點震央 44px 內最近的、同一帶列出全部、方向鍵切換 | `features/japan-earthquake/`（`QuakeMapClient.tsx`、`tier-style.ts`） |
| 電器相容 | 點電器後結果不在畫面就捲回（減少動態直接跳）；上段固定「台灣電器帶去日本」、下段可選國家且**標明不連動**（要連動得每國補一份電器資料）；出處移到第一屏（沒有查證日，等站長給） | `features/plug-check/` |
| 包裹運費 | 結論用**計費重量**（實重 vs 材積 ÷6000 取大；e 小包只看實重，混合時分開寫）`weightPhrase`；第一屏「郵資：中華郵政官網 <CHECKED> 查證」 | `features/tw-jp-parcel/lib/compare.ts` |
| 福岡票券 | 地下鐵一日券有搭地下鐵就一定列出，有觸碰支付時附「用觸碰支付就不必買」（`Option.note`） | `features/fukuoka-transit-pass/lib/compare.ts` |

延到 12/23 後（CTR 凍結）：機場距離上下不同步＋距離取整打架、消費稅切分頁金額重置＋匯率時間、換匯只列 4 家（華南從桌機連不上）。首頁：使用者選「都不要放」，維持作品集現狀。

### /tools/freeway-holiday 國道連假塞車時光機（2026-12-14）
- 資料：高公局交通資料庫（TISV）M05A 每日 tar.gz（門架間每 5 分鐘區間車速），**不吃 TDX**。`scripts/fetch-freeway-holiday.mjs` 一次性下載（單執行緒、每請求 ≥61 秒、可續傳、非 200 就停；原始檔在 `data/freeway-holiday-raw/` 不進 git）→ `scripts/build-freeway-holiday.mjs` 降採樣成 `public/freeway-holiday/<cny|228>-<1|3|5|1h>-<s|n>.json`（16 檔，頁面一次只載一份；預設那份的「初二」由 server 先給，第一屏不用抓）
- 降採樣（`features/freeway-holiday/lib/downsample.ts`，有單元測試）：只用小客車、車輛數加權、30 分鐘一格；單筆 >160 km/h 丟掉、30 分鐘不到 20 輛當沒資料；門架用**每個連假當時的 ETag 清單**依里程換算到 `features/freeway/data/sections.json` 的 SectionID（門架移位會換號，不寫死配對）
- 範圍：春節 2022～2026（農曆對齊）、228 2022/2023/2025/2026（第 N 天；2024 只放一天不收）、每個連假多收前一天；只有國 1、國 3、國 5、汐五高架（國 3 甲方向對不上、五楊高架沒有路段）。頁面要寫「不是預報」和顯名「交通部高速公路局「交通資料庫」」（注意事項第 9 點）
- 每年春節後約 5 週 tar.gz 才出來：在 `lib/holidays.ts` 加一年 → fetch（只抓缺的）→ build。可行性調查：`content/drafts/_research/freeway-holiday-feasibility-2026-12-14.md`
