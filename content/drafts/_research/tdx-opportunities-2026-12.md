# TDX 還能做什麼：資料調查與排名（2026-12-03）

> 只調查、沒實作（機場 FIDS 那項另一個工人正在擴充雷達 CSV 的小港看板配對，先不動 `board-match`）。
> 以下「實測」＝2026-12-03 用學生研究版金鑰真的打過一次、回 200 並看過欄位；「未實測」＝只看文件、沒打。

## 先講最重要的限制：每分鐘只有 5 次

這把金鑰的回應標頭是 `x-ratelimit-limit-minute: 5`（超過回 429，標頭 `retry-after` 是還要等幾秒）。實測：連打 6 次就被擋，之後要等一分鐘才恢復。
**整把金鑰整個網站共用**（台鐵即時、高鐵座位、客運腳本、之後的新工具都吃同一份）。所以：

- 每個新工具先算「每分鐘會打幾次」：快取時間＝（來源數 ÷ 4）分鐘以上；不要「一個訪客一次請求」。
- 一個端點能一次拿全部（例如整個高雄的 YouBike、全國道路況）比「每站一個請求」好得多。
- 用戶端（`src/lib/tdx/client.ts`）遇到 429 會記下 retry-after、期間不再打網路、直接讓快取給上一次的資料。
- 建置腳本（`scripts/lib/tdx.mjs`）遇到 429 會睡到可以再打。客運那支一次要打 4 個大端點（路線、站序、時刻表、票價）＋高鐵 1 個，一輪約 1～2 分鐘。
- 如果之後 TDX 上調額度（學生研究版文件沒寫數字，這個值是回應標頭實測的），快取時間可以縮短；先看 `x-ratelimit-limit-minute`。

## 排名前 5

| # | 項目 | 為什麼值得做 | 工作量 |
|---|---|---|---|
| 1 | **機場航班 FIDS**（小港、桃園、松山、台中、臺南…即時起降） | 站上已有 `/airports`、雷達、直飛日本；FIDS 補上「表定 vs 實際、延誤、登機門」 | 中 |
| 2 | **航空表定 GeneralSchedule 自動更新直飛日本航班表** | `/tools/direct-flights-japan` 現在是人工整理，改成每天從 TDX 重建，永遠新 | 小～中 |
| 3 | **國道路況（壅塞等級、旅行時間）＋ CCTV** | 連假、春節「國道 塞車」搜尋量是全年最高峰；一個端點全國 | 中 |
| 4 | **捷運即時到站（高捷、北捷）** | 站上有 `/tools/mrt` 月台資料；加即時到站成完整的「高雄捷運」頁，離使用者（高科大）最近 | 中 |
| 5 | **YouBike 即時可借／可還** | 「YouBike 哪裡還有車」在地查詢量大；高雄一次一個請求拿全市 | 小～中 |

### 1. 機場航班 FIDS（實測）
- 端點：`GET /v2/Air/FIDS/Airport/Departure/{IATA}`、`/Arrival/{IATA}`（例：`KHH`、`TPE`、`TSA`、`RMQ`、`TNN`）。實測 KHH 出發、TPE 抵達回 200。
- 欄位：`FlightDate`、`FlightNumber`、`AirlineID`、起訖機場、`ScheduleDepartureTime`／`ActualDepartureTime`／`ScheduleArrivalTime`／`ActualArrivalTime`／`EstimatedArrivalTime`、`DepartureRemark`／`ArrivalRemark`（準時、延遲、取消、已起飛…）、`Terminal`、`Gate`。
- 更新頻率：官方約每幾分鐘；網站快取 5 分鐘就夠。每個機場每個方向 1 次請求 → 小港＋桃園出入共 4 次／5 分鐘，≈0.8 次／分，在額度內。
- 能做：`/airports` 每個機場頁的「今日起降＋延誤率」、雷達 CSV 的表定／實際時間補欄位（但要等另一個工人的 `board-match` 做完再接）、「小港機場 今日延誤」。
- 大家會搜：高雄機場航班查詢、小港機場 出境 / 入境、桃園機場 第二航廈 航班、航班延誤 查詢、某航班 幾點到。
- 要注意：FIDS 只有「今天前後」的班次、沒有歷史；要做延誤統計得自己每天存。

### 2. 航空表定 GeneralSchedule（實測）
- 端點：`GET /v2/Air/GeneralSchedule/International`、`/Domestic`（回 `AirlineID`、`FlightNumber`、起訖機場、`DepartureTime`、`ArrivalTime`、`ScheduleStartDate`／`EndDate`、週一～日是否飛、`CodeShare`）。另有 `/v2/Air/Airport`（469 個機場，含 IATA／ICAO／座標，實測）。
- 更新頻率：每季換季一次。**用建置腳本每天（或每週）重建 JSON 就好，網站執行時不打 API，零額度壓力。**
- 能做：`direct-flights-japan`、`taiwan-fukuoka`、`flight-time` 的資料自動化；「台北到福岡 哪家航空 幾點」；各機場有哪些航點。
- 大家會搜：高雄到福岡 直飛、台灣直飛日本 航點、桃園飛大阪 航班時刻。

### 3. 國道路況（實測）
- 端點：`/v2/Road/Traffic/Live/Freeway`（每路段 `TravelTime`、`TravelSpeed`、`CongestionLevel`）、`/v2/Road/Traffic/CCTV/Freeway`（影像串流 URL、座標）、`/v2/Road/Traffic/Live/News/Freeway`（事件，**未實測**）。
- 更新頻率：路況約 1～5 分鐘；網站快取 3～5 分鐘，一次請求拿全國。
- 能做：「現在國道 哪裡塞」排行（可排序）、六都往返的預估行車時間（跟國道客運工具合在一起很順）、連假專題頁。
- 大家會搜：國道 即時路況、國道一號 塞車、連假 國道 預測、台北到高雄 開車 多久。
- 注意：CCTV 影像是政府的串流網址，嵌入要查 CSP 跟授權條款；比較穩的是只做壅塞文字＋地圖，不嵌影像。

### 4. 捷運即時到站（實測）
- 端點：`/v2/Rail/Metro/LiveBoard/{KRTC|TRTC|TYMC|…}`（每站每方向到站秒數、`ServiceStatus`）、`/v2/Rail/Metro/Station/{業者}`（實測，含座標、縣市）。北捷高捷都實測回 200。
- 更新頻率：約 20～30 秒；**額度擋住即時**，所以只能做「快取 3～5 分鐘的概況」，不適合做逐秒倒數。
- 能做：高雄捷運「各站下一班車幾分鐘」概況頁、跟現有 `/tools/mrt` 月台資料連動（哪個出口、哪個月台）。
- 大家會搜：高雄捷運 時刻表、高雄捷運 到站、捷運 末班車 幾點、美麗島站 轉乘。
- 風險：額度低時畫面資訊會是 3～5 分鐘前的，頁面必須標「更新於 HH:MM」。

### 5. YouBike 即時（實測）
- 端點：`/v2/Bike/Availability/City/{City}`（`AvailableRentBikes`、`AvailableReturnBikes`、`ServiceStatus`；實測高雄回 200）、`/v2/Bike/Station/City/{City}`（站名、座標）。
- 更新頻率：約 1～2 分鐘；快取 3 分鐘，高雄一次請求拿全市。
- 能做：高科大各校區附近站點的車況、「最近有車的站」（要手機定位，需處理隱私）；列表可依距離、可借數排序。
- 大家會搜：YouBike 站點、高雄 YouBike 哪裡有車、公共自行車 還車。

## 其他（沒進前 5）

- **停車場剩餘車位**（實測：`/v1/Parking/OffStreet/ParkingAvailability/City/{City}`，含總車位、剩餘、`FullStatus`）：高雄、台北市區停車的搜尋量不小，但要一城一個請求。可當第 6 名。
- **高鐵通阻資訊**（實測：`/v2/Rail/THSR/AlertInfo`，一次回目前的公告）：資料很小，最便宜的加值——高鐵頁加「目前有公告」提示，一個請求。**建議順手做。**
- **台鐵即時**（實測：`/v3/Rail/TRA/StationLiveBoard`）：另一個工人（`tdx-tra-live`）正在做。
- **國道客運即時**（實測：`/v2/Bus/EstimatedTimeOfArrival/InterCity`、`/RealTimeNearStop/InterCity` 都回 200）：評估後這次**不加**——額度每分鐘 5 次，整個國道客運全國資料一次會很大、而且「客運即時到站」要做到好用得按路線、按站查，一個訪客一個請求馬上超額；站牌到站的搜尋量也遠低於班表。等額度提高再說。
- **各縣市公車即時**（實測：`/v2/Bus/EstimatedTimeOfArrival/City/{City}`）：搜尋量最大（「高雄公車 動態」），但競品（官方 App、Google 地圖）已經很強、而且逐站查詢跟額度完全不合，不建議。
- **渡輪**：`/v2/Ship/Route/Taiwan` 回 404（路徑不對，未再找；也許要用 `/v3/Ship/...`），先不排。
- 電動車充電站：`/v1/EV/ChargingStation/City/Kaohsiung` 回 404（未實測成功）。

## 資料來源標示（TDX 規範）
頁面一律標「資料來源：交通部運輸資料流通服務平臺（TDX）」並連到 https://tdx.transportdata.tw/，授權是政府資料開放授權條款第 1 版。共用文字在 `src/lib/tdx/attribution.ts`。
