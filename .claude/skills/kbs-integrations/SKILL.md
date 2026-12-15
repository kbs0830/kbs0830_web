---
name: kbs-integrations
description: kbs0830_web 第三方整合與 SEO：本地 AI 聊天 API（Ollama／gemma3、/api/chat）、自架訪客來源統計、未過濾流量、Cloudflare 設定腳本、CSP、/stats 訪客分析、Web Vitals、Sentry 前端錯誤回報、自家 FR24 雷達、Spotify 正在聽，以及 SEO（metadata、canonical、sitemap、JSON-LD、llms.txt、OG 圖）。碰 CSP、Cloudflare API、統計資料、Spotify、雷達、metadata／sitemap／robots，或新增頁面要補 SEO 時先讀。
---

# kbs-integrations：第三方整合與 SEO

**怎麼讀**：先看目錄，只讀這次工作有關的 `parts/NN.md`；檔案大小以 `ls -l` 為準（`09.md` 雷達、`11.md` SEO、`12.md` 本地 AI 都很大，用 `grep -n "^### "` 找小節）。
**隱私**：雷達相關內容寫進這裡前，對照記憶 `project-home-radar-privacy`——公開 repo 不寫接收器位置、距離、涵蓋範圍、雷達代碼。
外部 API 的快取與輪詢約 3 分鐘一次（使用者 2026-12-03：「對更新頻率不要太高，太高像是在攻擊API!大概3MIN吧?」）。

## 目錄

| 想做什麼 | 讀 | 內容 |
|---|---|---|
| 訪客來源統計、未過濾流量（含 AI 爬蟲）、Cloudflare 流量數字 | `parts/01.md`、`02.md`、`07.md` | 自架統計 |
| Cloudflare 設定腳本 | `parts/03.md` | `scripts/cloudflare-config.ps1` |
| CSP（新增外部資源被擋時） | `parts/04.md` | CSP |
| /stats 訪客分析 | `parts/05.md`（現行）、`parts/06.md`（第一版歷史紀錄） | 訪客分析 |
| Web Vitals | `parts/08.md` | 真實訪客效能（自架） |
| 自家 FR24 雷達、/radar、直播 | `parts/09.md` | 雷達（健康檢查另見使用者層技能 `kbs-radar-check`）；直播／Shorts 2026-12-09 起暫停 |
| 班號查詢（雷達有沒有收過） | `parts/09b-flight-number.md` | 航班號查詢 |
| 每小時 CSV 匯出、雷達公開 API | `parts/09c-csv-export.md` | CSV 匯出 |
| 雷達事件 MQTT 推播（`wss://kbs0830.com/mqtt`、期末專題 App、HTTP 輪詢 vs MQTT 實驗） | `parts/09d-mqtt.md`（組員用的說明在 `docs/mqtt.md`） | MQTT over WebSocket |
| Spotify「正在聽」 | `parts/10.md` | Spotify |
| SEO：metadata、canonical、sitemap、JSON-LD、llms.txt、OG 圖、Search Console 報表 | `parts/11.md` | SEO |
| 本地 AI：/api/chat、/ask、知識庫、提問紀錄、雷達 AI 日報、/hire | `parts/12.md` | Ollama |
| 交通部 TDX（用戶端、每分鐘 5 次額度、高鐵、客運票價） | `parts/13.md` | TDX |
| 匿名使用數據（捲動深度、`data-track` 互動、前端錯誤、停留時間、交通熱門起訖、`/api/events`、`/admin/usage`） | `parts/14.md` | 不用 cookie 的使用分析 |
| Sentry 前端錯誤回報（自己寫的 envelope 回報器、DSN／CSP、怎麼關、隱私選擇） | `parts/15.md` | Sentry |
