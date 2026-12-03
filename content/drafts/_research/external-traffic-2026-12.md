# 外部流量（YouTube 直播 ↔ 網站）調查與建議 · 2026-12-03

## 網站這邊已做（commit 在 worktree，未 push）
- 首頁 About 區的連結列加「YouTube 24 小時直播 · Live ↗」（中英文；`/radar` 頁本來就有直播連結）
- 部落格〈自架 ADS-B 接收器教學〉內文的「YouTube 直播」改成連到直播網址
- `/tools` 小工具總覽加專屬分享圖（原本跟首頁共用「PINGWEI LI — Portfolio」，貼 LINE／Facebook 看不出是工具頁）
- 沒做 LIVE 紅點：站上沒有可讀的直播狀態，也不另打 YouTube API（照規則只放常駐連結）

## 查核結果
| 項目 | 結果 |
|---|---|
| IndexNow | 每次「src／content／public 有變」的部署都送；12/02 的紀錄 783～927 個網址、HTTP 200；金鑰檔在。**沒變的部署不送**（設計如此） |
| robots.txt | 有 `Sitemap:`；`/go/`、`/radar/live` disallow；sitemap 目前 913 個網址 |
| /ja | `<html lang="ja">`；hreflang zh-Hant／en／ja／x-default 四個都在且互指 |
| OG 圖 | 首頁、`/radar` 都是 1200×630、文字沒被裁。`/tools` 已補。**各小工具頁（/tools/mrt 等幾十頁）仍共用首頁那張**——要逐頁做專屬圖是另一個工程，建議只挑熱門的 5～10 個（看 /admin 工具瀏覽排行）再做 |

## 直播結構化資料（VideoObject＋BroadcastEvent）：這次**沒加**，原因
官方規格 <https://developers.google.com/search/docs/appearance/structured-data/video>：
- VideoObject 必填：`name`、`thumbnailUrl`、`uploadDate`；要 LIVE 標記要再加 `publication`（BroadcastEvent：`isLiveBroadcast: true`、`startDate`，結束後必須補 `endDate`）
- 官方建議用 **Indexing API** 在開播、停播、標記有變時通知 Google（Indexing API 只收直播影片），需要在 Google Cloud 申請並授權（要使用者登入帳號）
- 卡住的點：我們的直播 **每次 OBS 重開就是新的影片 ID**，沒有穩定的 `uploadDate`／縮圖／embedUrl 可以如實填；24 小時不停播的 `endDate` 官方文件沒說明（我沒讀到，不確定）。依「拿不到的不要編」先不放，免得標記跟實際不符被視為垃圾結構化資料
- 若使用者想做：需要（1）頁面上實際嵌入直播播放器（點了才載入的 facade）；（2）每次開播由腳本寫入當次影片 ID、開播時間；（3）Indexing API 設定。工程量中等、效益不確定，建議先觀察下面的文字建議效果再決定

## YouTube 建議文字（**只是建議，請使用者決定；我沒改任何 YouTube 設定**）
> 注意：官方 YouTube 說明頁我這次沒能讀到（`support.google.com/youtube/answer/9227511` 回 404），以下是一般做法，**不是已用官方文件逐條驗證**，標 (?)。

**標題（約 60 字內、關鍵字在前）**
`高雄 ADS-B 飛機雷達 24 小時直播｜即時看飛機 Live Flight Radar`
（不寫位置細節、不寫離哪個機場多近）

**說明（第一行放網址，因為摺疊前只看得到前兩三行）**
```
👉 即時雷達與飛機統計：https://kbs0830.com/radar
自己用樹莓派＋電視棒（SDR）接收飛機的 ADS-B 廣播，分享給 Flightradar24。
畫面：地圖上的飛機即時位置；沒有飛機時輪播機場時刻表、METAR 天氣電報、近三天統計。

🔗 相關
・小港機場今日航班：https://kbs0830.com/airports/khh
・METAR 天氣電報翻譯：https://kbs0830.com/tools/metar
・怎麼架的（教學）：https://kbs0830.com/blog/diy-adsb-receiver-raspberry-pi-rtl-sdr
・怎麼做成直播畫面：https://kbs0830.com/blog

⏱ 畫面說明：左上為目前收到的飛機數；機型、航空公司來自 ADS-B 資料。
```
（網址請上線前逐一點開確認；說明內的路徑我只確認 `/radar` 與該篇文章存在，其餘請總機核對）

**置頂留言**
`想知道現在天上是哪些飛機、今天收了幾架、有哪些航空公司？即時統計在 https://kbs0830.com/radar ，教學：https://kbs0830.com/blog/diy-adsb-receiver-raspberry-pi-rtl-sdr`

**其他 (?)**：類別選「科學與技術」或「旅遊」；標籤放 ADS-B、飛機雷達、Flightradar24、高雄；縮圖用乾淨的畫面截圖（不要有位置資訊）。

## 要使用者自己做的步驟
1. **Bing Webmaster Tools**：登入 <https://www.bing.com/webmasters> → 新增網站 `https://kbs0830.com` → 驗證方式選「匯入 Google Search Console」（最快）→ 到 Sitemaps 加 `https://kbs0830.com/sitemap.xml`。IndexNow 已在送，這步是為了看收錄報表。
2. 決定是否採用上面的 YouTube 標題／說明／置頂留言（都在 YouTube Studio 手動改，只改直播那一場）。
3. （選）要不要做直播結構化資料：需要 Google Cloud Indexing API 授權，見上。
