### 雷達 MQTT 推播（2026-12-15，期末專題：Android App 訂閱、實驗 D「HTTP 輪詢 vs MQTT」）

給組員的連線說明（網址、主題、payload、HiveMQ／Paho 程式碼）在 `docs/mqtt.md`，這裡只記維運與設計決定。

- **開關**：`.env.local` 的 `MQTT_ENABLED=1`＋重啟前門才載入。沒開＝跟以前完全一樣（模組不 require；`/mqtt` 一般請求 Next 404、WebSocket 前門 426）
- **掛在哪**：`scripts/server.js` 前門的 `upgrade` 事件，路徑 `/mqtt` 交給 `scripts/lib/mqtt-broker.js`（維修模式照樣 503）；一般請求 `GET /mqtt`（426 說明）、`GET /mqtt/recent`（HTTP 對照組）在轉給 Next 之前攔下。
  經 Cloudflare Tunnel → `wss://kbs0830.com/mqtt`，不開 port、不加服務。2026-12-15 實測：外面帶 Upgrade 打 `/mqtt` 會到前門（server.log 有 `UPGRADE /mqtt websocket`），Cloudflare 不用改設定
- **為什麼自己寫、不用 aedes＋ws**：新套件要使用者產生 lockfile、部署時停站安裝，worktree／test-server 用正式站的 node_modules 推上去前測不到（`ws` 只是間接依賴，require 不到）。
  只需要「只能訂閱、QoS 0」：`ws-frame.js`（RFC 6455 握手＋frame）、`mqtt-codec.js`（3.1.1／5.0 的 CONNECT／SUBSCRIBE／UNSUBSCRIBE／PING 解析、CONNACK／SUBACK／PUBLISH 編碼）約 500 行
- **安全**：只能訂 `kbs/radar` 底下（其他 SUBACK 失敗）；客戶端 PUBLISH、CONNECT 帶 Will → 斷線；總連線 200、每 IP 同時 10、每 IP 每分鐘 30 次新連線（IP＝本機進來時信 `cf-connecting-ip`，其他用 socket 位址）、
  封包 4 KB、訂閱 16 個、送不出去積 256 KB 就斷、連上 10 秒沒 CONNECT 就斷、keep-alive 1.5 倍沒動靜就斷（5.0 客戶端說 0 或 >120 秒改由伺服器指定 60）。帳密選用：`MQTT_USERNAME`＋`MQTT_PASSWORD`（設了 `/mqtt/recent` 也要同一組 HTTP Basic）；WebSocket 一則訊息最多 64 段、ping 的 pong 也過緩衝上限（12-15 安全審查）
- **事件**（`scripts/lib/radar-mqtt.js`，`radar.js` 的 `startRadarPoller({ onTick })` 每輪呼叫）：status（上下線，30 秒寬限，retain）、stats（每分鐘，retain）、aircraft/new（等呼號最多 60 秒）、
  emergency（7500／7600／7700 連續兩輪）、khh（`radar-phase.js` 同一套起降判斷，用 `radar-flights.js` 正在累積的架次 `flights.state.open`；也等呼號最多 60 秒）。前門剛開／接收站回來的第一輪只記錄不發
- **隱私**：payload 沒有座標、ICAO 識別碼、距離；高度四捨五入到 1,000 ft（跟 /radar「現在收到的航班」一樣）。`radar-mqtt.test.ts` 會擋
- **實驗 D**：`node scripts/mqtt-bench.mjs`（預設一小時；`--http` 預設接收器的 aircraft.json，`--http https://kbs0830.com/mqtt/recent` 比同一批事件）。位元組用自己開的 TCP socket 算（含 TLS／標頭／ping），
  延遲＝收到時間 − payload 的 `pub`（伺服器時鐘，在桌機上跑最準）。輸出 `logs/mqtt-bench/<時間>-traffic.csv`、`-events.csv`＋一行摘要
- 測試：`scripts/lib/mqtt-broker.test.ts`（客戶端封包照規格手寫、用 Node 內建 WebSocket，不拿自己的 codec 測自己）、`radar-mqtt.test.ts`。測試站：`MQTT_ENABLED=1` 再 `test-server.js start --radar`；
  ⚠️ worktree 沒有 `.env.local`，`--radar` 讀不到 RADAR_HOST，要從正式站的 `.env.local` 帶進環境變數（不要印出來）
- 部落格草稿（2026-12-15，待站長在 /admin/blog 核准；在 `content/drafts/`、不進 git）：`mqtt-over-websocket-own-broker-http-polling-vs-mqtt`（series 自家雷達 #14；含實驗 D 實測：90 秒 HTTP 45 次請求收 58.9 KB／送 8.7 KB，MQTT 4 則收 6.2 KB／送 2.0 KB、重連 0；10 分鐘：HTTP 287 次收 373.6 KB 送 47.0 KB，MQTT 15 則收 9.0 KB 送 2.5 KB，約 36 倍，延遲 p50 HTTP 1571 ms／MQTT 141 ms）
