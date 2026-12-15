# 自家雷達 MQTT 推播：連線說明（給 Android App）

kbs0830.com 的 ADS-B 接收站（高雄小港機場旁）把事件用 **MQTT over WebSocket** 推出來。App 只要訂閱，就會即時收到「新飛機」、「小港起飛／降落」、「緊急代碼」、每分鐘的統計和接收站上線狀態。

| 項目 | 值 |
|---|---|
| 網址 | `wss://kbs0830.com/mqtt`（主機 `kbs0830.com`、port **443**、路徑 **`/mqtt`**、TLS） |
| WebSocket 子協定 | `mqtt` |
| MQTT 版本 | 3.1.1 或 5.0（建議 3.1.1） |
| 帳密 | 目前不用（之後如果加，會另外給；不要寫進 git） |
| 可以訂閱 | `kbs/radar/#`（或底下任一個主題） |
| QoS | 只有 0（掉了就等下一筆；`status`、`stats` 有 retain，重連後馬上拿到最新一份） |
| keep-alive | 建議 **30 秒**（Cloudflare 大約 100 秒沒資料就會切斷閒置的 WebSocket） |

> 只能訂閱、**不能發布**：送 PUBLISH 或在 CONNECT 帶 Will 會被斷線；訂閱 `kbs/radar` 以外的主題，SUBACK 回失敗（3.1.1 是 `0x80`）。
> 每個 IP 同時最多 10 條連線、每分鐘最多 30 次新連線，全部最多 200 條；超過會在握手時回 429／503。App 斷線重連請等幾秒（HiveMQ／Paho 的自動重連預設就有退避）。

## 主題

| 主題 | 什麼時候發 | retain |
|---|---|---|
| `kbs/radar/status` | 接收站上線／離線時（讀不到要連續 30 秒才算離線） | ✅ |
| `kbs/radar/stats` | 每分鐘一次 | ✅ |
| `kbs/radar/aircraft/new` | 新出現一架飛機（同一架 5 分鐘沒收到才算下一次；等到呼號才發，60 秒還沒有呼號就發 `callsign: null`） | |
| `kbs/radar/khh` | 小港起飛（`departure`）／降落（`arrival`），同一架 30 分鐘內只發一次 | |
| `kbs/radar/emergency` | Squawk 7500 劫機／7600 無線電失效／7700 一般緊急（連續兩次輪詢都收到才發） | |

伺服器每 2 秒讀一次接收器，所以事件最多比實際晚約 2 秒＋網路延遲。

## Payload（JSON，UTF-8）

所有訊息都有：`v`（格式版本，現在是 1）、`id`（流水號，伺服器重啟會從 1 重來）、`pub`（伺服器發布的時間，Unix 毫秒）。
`at` 是台灣時間 ISO 字串、`t` 是同一個時間的 Unix 毫秒。**沒有座標**（接收站在私人住家，座標只出現在網站延遲 5 分鐘的地圖）；高度四捨五入到 1,000 ft。

`kbs/radar/status`
```json
{"v":1,"online":true,"reason":null,"since":"2026-12-15T15:20:02+08:00","t":1797319202000,"id":1,"pub":1797319202001}
```
`reason`：`null`（在線）、`unreachable`（讀不到接收器）、`receiver-disconnected`、`shutdown`、`not-configured`（測試站沒接雷達）。

`kbs/radar/stats`
```json
{"v":1,"online":true,"aircraftNow":9,"today":{"date":"2026-12-15","unique":214,"flights":176,"peak":17},"at":"2026-12-15T15:21:02+08:00","t":1797319262000,"id":31,"pub":1797319262003}
```
`aircraftNow`＝現在收得到幾架；`today.unique`＝今天不重複的飛機（含沒有呼號的）、`today.flights`＝其中有航班呼號的、`today.peak`＝今天最多同時幾架。

`kbs/radar/aircraft/new`
```json
{"v":1,"callsign":"EVA8","airline":"EVA","airlineName":"長榮航空","type":"B77W","typeName":"777-300ER","alt":35000,"phase":"cruise","at":"2026-12-15T15:22:10+08:00","t":1797319330000,"id":32,"pub":1797319336011}
```
`type`／`typeName` 查不到時是 `null`（新飛機的機型是背景慢慢查的）。`phase`：`ground`、`takeoff`、`landing`、`approach`、`cruise`、`overflight` 或 `null`（剛出現還判斷不出來）。
`t` 是伺服器估計「第一次收到這架」的時間，`pub` 是發出去的時間（等呼號會晚幾秒）。

`kbs/radar/khh`
```json
{"v":1,"op":"departure","opZh":"起飛","callsign":"UIA8701","airline":"UIA","airlineName":"立榮航空","type":"AT76","typeName":"ATR 72-600","runway":"09","phase":"takeoff","alt":2000,"from":"KHH","to":"MZG","at":"2026-12-15T15:30:44+08:00","t":1797319844000,"id":58,"pub":1797319844002}
```
`runway`：`09`／`27`／`null`（推不出來）；`from`／`to`：IATA 機場代碼，查不到航線是 `null`。

`kbs/radar/emergency`
```json
{"v":1,"squawk":"7700","meaning":"一般緊急","callsign":"CAL123","airline":"CAL","airlineName":"中華航空","type":"A359","typeName":"A350-900","alt":8000,"phase":"approach","at":"2026-12-15T16:02:10+08:00","t":1797321730000,"id":120,"pub":1797321730001}
```
很少發生，展示時可能一整天都沒有。

> 上面的數字是範例格式；欄位名稱以這份為準。之後只會「加欄位」，不會改名或改型別（要改會把 `v` 加 1）。

## Android（Kotlin）最小程式碼

`AndroidManifest.xml` 要有網路權限：`<uses-permission android:name="android.permission.INTERNET" />`。
兩個函式庫的回呼都在背景執行緒，更新畫面要切回主執行緒（`runOnUiThread`、`lifecycleScope.launch(Dispatchers.Main)`…）。

### 做法 A：HiveMQ MQTT Client

```kotlin
// build.gradle.kts（版本用 Maven Central 上最新的 1.3.x）
dependencies { implementation("com.hivemq:hivemq-mqtt-client:1.3.+") }
// HiveMQ 的 README（Android 一節）要求排除這兩個檔案，不然打包會撞名：
android { packaging { resources { excludes += setOf("META-INF/INDEX.LIST", "META-INF/io.netty.versions.properties") } } }
```

```kotlin
import com.hivemq.client.mqtt.MqttClient
import com.hivemq.client.mqtt.datatypes.MqttQos
import java.util.UUID

val client = MqttClient.builder()
    .useMqttVersion3()
    .identifier("android-${UUID.randomUUID()}")
    .serverHost("kbs0830.com")
    .serverPort(443)
    .sslWithDefaultConfig()
    .webSocketConfig().serverPath("mqtt").applyWebSocketConfig()
    .automaticReconnectWithDefaultConfig()
    .buildAsync()

client.connectWith().keepAlive(30).send().whenComplete { _, err ->
    if (err != null) { Log.e("radar", "連不上", err); return@whenComplete }
    client.subscribeWith()
        .topicFilter("kbs/radar/#")
        .qos(MqttQos.AT_MOST_ONCE)
        .callback { msg ->
            val topic = msg.topic.toString()
            val json = String(msg.payloadAsBytes, Charsets.UTF_8)
            Log.d("radar", "$topic $json")   // 用 org.json.JSONObject(json) 或 kotlinx.serialization 解析
        }
        .send()
}
// 離開畫面時：client.disconnect()
```

### 做法 B：Eclipse Paho（Java 版，Android 也能用）

```kotlin
// build.gradle.kts
dependencies { implementation("org.eclipse.paho:org.eclipse.paho.client.mqttv3:1.2.5") }
```

```kotlin
import org.eclipse.paho.client.mqttv3.*
import org.eclipse.paho.client.mqttv3.persist.MemoryPersistence
import java.util.UUID

val client = MqttAsyncClient("wss://kbs0830.com:443/mqtt", "android-${UUID.randomUUID()}", MemoryPersistence())
client.setCallback(object : MqttCallbackExtended {
    override fun connectComplete(reconnect: Boolean, serverURI: String) {
        client.subscribe("kbs/radar/#", 0)          // 重連後也要重新訂閱（clean session）
    }
    override fun messageArrived(topic: String, message: MqttMessage) {
        val json = String(message.payload, Charsets.UTF_8)
        Log.d("radar", "$topic $json")
    }
    override fun connectionLost(cause: Throwable?) { Log.w("radar", "斷線，會自動重連", cause) }
    override fun deliveryComplete(token: IMqttDeliveryToken?) {}
})
client.connect(MqttConnectOptions().apply {
    mqttVersion = MqttConnectOptions.MQTT_VERSION_3_1_1
    isCleanSession = true
    keepAliveInterval = 30
    isAutomaticReconnect = true
})
// 離開畫面時：client.disconnect()
```

不要用已停止維護的 `org.eclipse.paho.android.service`（Android 12 以後會因為 PendingIntent 規則當掉）；上面直接用 `mqttv3` 就好。

### 先用電腦確認連得上

[MQTTX](https://mqttx.app/)（桌面版）：Host 選 `wss://`、填 `kbs0830.com`，Port `443`，Path `/mqtt`，MQTT Version 3.1.1 → Connect → 訂閱 `kbs/radar/#`。
連上的瞬間就會收到 retain 的 `status` 和 `stats`。

## HTTP 對照組（期末實驗 D）

同一批事件也有 HTTP 版：`GET https://kbs0830.com/mqtt/recent?since=<上次看到的 id>`，回
`{ "now": 毫秒, "lastId": 最新 id, "retained": { 主題: 最新一份 }, "events": [ { "id", "topic", "payload" } ] }`（最多最近 100 筆）。
App 想做「輪詢 vs 推播」的比較時，每 2 秒打這個網址，跟 MQTT 收到的 `id` 對照即可。

站長端的量測腳本：`node scripts/mqtt-bench.mjs`（預設一小時；HTTP 每 2 秒讀接收器的 `aircraft.json`，MQTT 訂閱 `kbs/radar/#`），
`--http https://kbs0830.com/mqtt/recent` 改成輪詢同一批事件。輸出每分鐘流量、每個事件延遲兩份 CSV（`logs/mqtt-bench/`）和一行摘要。
位元組是 TCP 上實際收送的量（含 TLS、HTTP 標頭、WebSocket／MQTT 標頭、keep-alive ping）；延遲用伺服器的發布時間 `pub` 算，在正式站那台桌機上跑最準。

## 站長維運

- 開關：正式站 `.env.local` 的 `MQTT_ENABLED=1`，**重啟前門**才生效（`Stop-ScheduledTask`／`Start-ScheduledTask kbs0830_NextJS`）。沒開時 `/mqtt` 一般請求 404、WebSocket 426，跟加這功能之前一樣。
- 選用設定（`.env.local`）：`MQTT_USERNAME`＋`MQTT_PASSWORD`（兩個都設才要求帳密；`/mqtt/recent` 也改成要同一組 HTTP Basic）、`MQTT_MAX_CONN`（200）、`MQTT_MAX_PER_IP`（10）、`MQTT_RATE_PER_IP`（每分鐘 30）。
- 程式：`scripts/lib/mqtt-broker.js`（broker，掛在 `scripts/server.js` 前門的 upgrade）、`scripts/lib/radar-mqtt.js`（事件規則）、`scripts/lib/mqtt-codec.js`、`scripts/lib/ws-frame.js`。沒有用外部套件（不用部署時裝套件、停站）。
- log：`logs/server.log` 裡 `MQTT +`（連上）、`MQTT -`（斷線、連了幾秒、送了多少）、`MQTT 拒絕：…`（同一種原因一分鐘只記一行）。
- 經過 Cloudflare Tunnel，不開新 port；Cloudflare 的 WebSockets 預設是開的。
