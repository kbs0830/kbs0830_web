### 航班號查詢（2026-12-09，使用者：「輸入航班號，看自家雷達有沒有收到過、哪幾天收到」）
- **為什麼另做索引**：`radar.json` 只有每天各家「幾架」、沒有班號；有班號的只有下面的每小時 CSV（站長版，有 icao24／註冊號／起降地、只留 90 天、整點才寫），公開查詢不能讀它。
  所以 `scripts/lib/radar-callsigns.js` 在 `radar.js` 的輪詢旁記一份**只有「日期 → 商用航班呼號」**的索引 `data/radar-callsigns.json`（`RADAR_CALLSIGNS_FILE` 可換）：
  `{ v: 1, since, backfilled, days: { "YYYY-MM-DD": ["CAL104", …] } }`。
- **規則**：只收 `commercialCallsign()`＝航空公司三碼＋班號（跟 `airlineOf`／「航班」數同一個定義；`B55507`、`JA123A`、`N123AB` 這類註冊號當呼號的私人機、沒呼號的軍機不收）；
  只有日期（沒有時間、位置、高度、icao24、註冊號）；保留天數＝`radar.js` 的 `KEEP_DAYS`（120，由 radar.js 傳進來，測試擋兩邊一樣）；接收器在線的日子就算沒收到商用航班也記一格空陣列（查詢的「N 天」＝有在收的天數）；接收器離線、卡在 shutdown 不記。
- **回填**：索引沒有 `backfilled` 時，從 `data/radar-csv/*-flights.csv` 只讀 `callsign` 欄回填（聯集、重跑不重複、超過 120 天的檔跳過）。2026-12-09 實測 12/03～12/09 共 7 天、每天 37～176 班（整份約 8 KB；120 天估約 140 KB），查一次 < 1 ms。
- **寫檔**：索引放記憶體、有新呼號才寫（暫存檔＋rename）；檔案 mtime 不是自己上次寫的（換版時新舊前門短暫同時跑）就重讀再聯集。`onSample` 自己包 try/catch，不影響雷達統計。⚠️ 被前門 require，改了要重啟前門（部署的 frontdoor-ctl 會處理）。
- **查詢**：`GET /api/radar/flight?q=`（ƒ、no-store、每 IP 每分鐘 30 次）→ `lookupFlight()`：`{ flight, days, hits, last, from, to, dates }`，班號看不懂 400。
  比對鍵 `flightKey()`＝對旅客的班號去前導零：`CAL0126`、`CAL126`、`CI 126`、`ci-0126` 都是 `CI126`（ICAO→IATA 用 `airline-codes.js` 的同一張表）。有些航空公司的無線電呼號數字跟機票班號不同，查不到時畫面提示改用呼號查。
- **畫面**：`features/radar/components/RadarFlightLookup.tsx`（client），放在 `/radar`、`/en/radar`「現在收到的航班」之後；雷達統計讀不到時也照樣放（只需要索引）。
  只顯示「記錄的 N 天中有 M 天收到、最近一次是 M/D」＋一天一格的日期條（`aria-hidden`，另有 sr-only 的日期清單）；**不顯示時間到分鐘、位置、高度、軌跡**。
  放 `/radar` 底下而不是獨立工具頁：查的是這台雷達自己的紀錄，離開 /radar 沒有上下文，只有一個輸入框不值得一頁（工具頁要 tool-registry、sitemap、llms.txt、FAQ）。
- **隱私取捨**：「某班有沒有被收到」是日期層級，比 `/radar` 已公開的「現在收到的航班」與研究版 CSV 的 callsign 欄位更粗；不能拿來即時追蹤，也沒有位置。
- 測試：`scripts/lib/radar-callsigns.test.ts`（商用判斷、班號正規化、同日去重、離線不記、120 天、CSV 回填只拿呼號、mtime 變了重讀不蓋掉）、`src/app/api/radar/flight/route.test.ts`（回傳、400、沒索引、429）、`e2e/radar-flight.spec.ts`（測試站寫假索引：中英查詢三種結果、日期格數、axe、英文沒漢字、畫面沒有時間／距離字樣）。
