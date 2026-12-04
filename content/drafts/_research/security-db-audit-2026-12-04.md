# 資安檢查：資料儲存與寫入路徑（2026-12-04）

範圍：SQLite（`data/admin.db`）、所有寫入 API、admin 驗證、機密、回應標頭。
方法：讀程式碼＋實際打請求（正式站用 `curl`；繞過 Cloudflare 的情境用 `scripts/test-server.js` 起的 production build 重現）。
本文只寫事實與重現方式，不含金鑰、不含雷達位置、不含內網位址。

## 結論一覽

| # | 嚴重度 | 問題 | 狀態 |
|---|---|---|---|
| 1 | **高** | 區網直連 `:3000` 不帶 Cloudflare 標頭 → 被當「本機」＝站長，後台全開 | **已修**（待部署＋前門重啟後回查） |
| 2 | 中 | `/api/web-vitals` 的 key 沒有數量上限，可無限灌大資料檔、拖垮事件迴圈 | **已修** |
| 3 | 低 | 防火牆 TCP 3000 對 Any 開放（問題 1 的前提） | 需使用者（管理員權限） |
| 4 | 低 | 舊的 `logs/server.log.1` 內有 2 行含雷達直播金鑰的網址 | 需使用者決定（要不要換金鑰） |
| 5 | 低 | `/api/presence` 沒有頻率限制，「いま N 人」可被灌到 2000 | 未修（見下方理由） |
| 6 | 低 | `/api/events`、`/api/web-vitals`、`/api/csp-report` 只驗格式不驗「是不是真的路由」，可把當天 key 額度灌滿讓真資料被丟 | 未修（建議） |
| 7 | 資訊 | admin 頁面（`page.tsx`）本身不再驗身分，只靠 `proxy.ts`；API 才是兩層 | 未修（建議） |

沒發現問題的項目見後面「檢查過、沒問題」。

---

## 發現 1（高）：區網直連繞過後台門禁 — 已修

**位置**：`src/lib/admin/auth.ts` 的 `isLocalRequest()`；同一個判斷也被 `/radar-data` 門禁（`lib/radar-data/access.ts`）、`/api/radar-data/key`、`isSameOriginWrite()` 用；`/api/reports` 自己寫了一份一樣的判斷。

**原因**：「本機」的定義是「沒有 `cf-connecting-ip` 也沒有 `cf-ipcountry`」。經過 Cloudflare 的請求一定有這兩個標頭，所以外網進不來（這點正確）。但前門（`scripts/server.js`）用 `server.listen(port)` 沒指定位址 → 監聽所有網卡（實測 `::` 3000），Windows 防火牆又有一條「TCP 3000 Any 允許」的規則。區網內任何裝置（訪客手機、IoT）直連 `http://<桌機區網IP>:3000` 同樣沒有那兩個標頭 → 被當站長。

**重現（修之前，對正式站）**：

```powershell
# 在桌機上，用桌機自己的區網 IP（對端位址不是 loopback，跟區網其他裝置看起來一樣）
curl.exe -s http://<桌機區網IP>:3000/api/admin/me     # → {"ok":true}  200（應該是 404）
```

連帶影響（同一個根因）：`/admin/*` 全部頁面與 `/api/admin/*`（待辦、完成紀錄、雷達 CSV 含航跡點檔、工人看板）、`/api/reports`、`/radar-data`、`/api/radar-data/key`（可替 "local" 產生 API 金鑰並拿到明文）。

**不受影響（已驗）**：外網。正式站 `curl -sI https://kbs0830.com/admin` 等 12 條路徑都是 302（Cloudflare Access 導向登入）或 404；偽造 `x-forwarded-for`、`x-real-ip`、`Connection: cf-connecting-ip, cf-ipcountry`、`x-middleware-subrequest` 都沒用；偽造 `cf-connecting-ip: 127.0.0.1` 被 Cloudflare 擋 403；`Host: localhost` 403。

**修法**：
1. 前門在兩個入口（`scripts/server.js` 的 `withAccessLog`、`scripts/lib/front-door.js` 的 `forwardHeaders`＋upgrade）用 socket 真實對端位址**蓋掉** `x-kbs-peer` 標頭，外面送什麼都被覆蓋（`scripts/lib/peer-header.js`）。
2. `isLocalRequest()` 除了「沒 Cloudflare 標頭」，還要求對端位址是 loopback（127.0.0.0/8、::1）、Tailscale（100.64.0.0/10、fd7a:115c:a1e0::/48），或 `.env.local` 的 `ADMIN_LOCAL_NETS` 指名的 IPv4／CIDR（`src/lib/admin/peer.ts`）。區網預設不信任。
3. 正式站（`NODE_ENV=production`）收不到 `x-kbs-peer` 一律不信任（fail closed）；`next dev`、單元測試沒有前門，維持原行為。
4. `/api/reports` 改用同一個 `isLocalRequest()`。
5. `.env.local.example` 加 `ADMIN_LOCAL_NETS` 說明。

**驗證（修之後，production build 的測試伺服器）**：

| 請求 | 結果 |
|---|---|
| loopback `/api/admin/me`、`/admin/todo`、`/api/reports` | 200 |
| 區網 IP `/admin`、`/admin/todo`、`/api/admin/me`、`/api/admin/workers`、`/api/reports`、`/radar-data`、`POST /api/radar-data/key` | 全部 404 |
| 區網 IP ＋ 偽造 `x-kbs-peer: 127.0.0.1` | 404 |
| 區網 IP ＋ `Connection: x-kbs-peer` ＋ 偽造標頭 | 404 |
| 區網 IP ＋ 偽造 `x-forwarded-for: 127.0.0.1` | 404 |
| loopback ＋ `cf-connecting-ip`（模擬經 Cloudflare）：`/api/admin/me`、`/%61dmin/todo`、`/admin/todo` RSC 請求、`x-middleware-subrequest`、`radar-csv` 航跡檔 | 404（`/admin/`、`//admin` 先 308 到 `/admin` 再 404） |

**測試**：
- `src/lib/admin/peer.test.ts`（新）：位址分類（loopback／Tailscale／IPv4-mapped／區網／格式怪的）、`ADMIN_LOCAL_NETS`、正式站沒標頭 fail closed、後台／雷達資料門禁區網被擋。
- `src/app/api/reports/route.test.ts`（新）。
- `scripts/lib/front-door.test.ts`：外面送的 `x-kbs-peer` 被蓋掉（一般請求與 upgrade）。
- `e2e/admin.spec.ts`：用這台機器自己的區網 IP 連回測試伺服器，重現修之前的 200（沒有區網 IP 時自動跳過）。

**部署注意（需使用者回查）**：前門是常駐 process，部署只換 Next 槽；`scripts/server.js`／`lib/front-door.js` 改了要等 deploy 的「前門程式版本比對」重啟前門才生效（`frontdoor-ctl.js code`）。在前門重啟**之前**，新的 Next 槽會因為收不到 `x-kbs-peer` 而把「本機／Tailscale 直連」當不信任（外網的 Cloudflare Access 登入不受影響）。部署完請這樣回查：

```powershell
curl.exe -s -o NUL -w "%{http_code}`n" http://127.0.0.1:3000/api/admin/me          # 要 200（本機）
curl.exe -s -o NUL -w "%{http_code}`n" http://<桌機區網IP>:3000/api/admin/me       # 要 404（修之前是 200）
```

第一條如果是 404：前門還在跑舊程式，重啟 `kbs0830_NextJS` 排程工作（`Stop-ScheduledTask`／`Start-ScheduledTask`）。筆電走 Tailscale 直連要另外確認一次還進得去後台。

---

## 發現 2（中）：`/api/web-vitals` key 無上限 — 已修

**位置**：`src/app/api/web-vitals/route.ts`。

**原因**：`page` 欄位只用 `PATH_PATTERN` 驗形狀（`/[a-z0-9-]+(/[a-z0-9-]+(/slug)?)?`），`/a1`、`/a2`… 每個都合格，每個新頁面都在 `data/web-vitals.json` 開一個新 key；沒有頻率限制、沒有 key 數量上限，而且每個請求都是同步「整檔讀＋整檔寫」。經過 Cloudflare 的請求 `cf-ipcountry` 一定有，UA 用一般瀏覽器字串即可通過 `isBrowserUA`，所以不用繞過 Cloudflare 就能打。檔案越大每個請求越慢，最後事件迴圈被占住，整站變慢。

**重現**：單元測試先把檔案塞到 `MAX_KEYS - 1` 個 key，再送 3 個新頁面。修之前全部會被寫入；實際資料量：正式站 199 個 key、42 KB、約 104 頁。

**修法**：`MAX_KEYS = 1500`（實際用量的 7 倍多）；滿了新 key 回 204 不寫入，已存在的 key 照收。

**測試**：`src/app/api/web-vitals/route.test.ts` 的「key 總數有上限」。

---

## 發現 3（低）：防火牆 TCP 3000 對 Any 開放 — 需使用者

`Get-NetFirewallRule` 看到兩條 Inbound Allow：`kbs0830_web HTTP`（TCP 80）、`kbs0830_web`（TCP 3000），遠端位址 Any、三個設定檔都套用；80 埠連線失敗（沒有程序在聽）。cloudflared 是從 loopback 連 3000，不受防火牆影響，所以這兩條**多半用不到**。

程式端的問題 1 修好後，區網直連只剩公開頁面可看，但還是建議收窄：

```powershell
# 管理員 PowerShell。先看現況
Get-NetFirewallRule -DisplayName 'kbs0830_web*' | Get-NetFirewallPortFilter | Format-Table Protocol,LocalPort
# 只允許 Tailscale 網段（要保留區網直連測試就改成 LocalSubnet；完全不要就 Disable-NetFirewallRule）
Set-NetFirewallRule -DisplayName 'kbs0830_web' -RemoteAddress 100.64.0.0/10
```

這項我沒動（需要管理員權限、也會影響使用者的區網用法，請使用者決定）。

## 發現 4（低）：舊 log 內有雷達直播金鑰 — 需使用者決定

用 `.env.local` 裡每個長度 ≥ 12 的值去比對 `data/`、`logs/`、`.git/config`（沒印出值）：只有 `RADAR_LIVE_KEY` 出現在 `logs/server.log.1` 的 2 行（2026-12-03 09:08、09:11 的 `GET /radar/live?...&k=…`）。現在的 `scripts/lib/redact-url.js` 已經會把 `k=` 遮成 `***`，新的 log 不會再有；這是遮蔽上線前的舊輪替檔。log 只在本機、不進 git、`backup.ps1` 只備份 deploy／watchdog／backup 三個 log。

選項（使用者決定）：①不處理（只在本機）；②刪掉 `logs/server.log.1`（輪替檔，Git 與備份都沒有）；③換 `RADAR_LIVE_KEY`（要同步改 OBS／直播端的網址）。

## 發現 5（低）：`/api/presence` 無頻率限制 — 未修

記憶體上限已有（2000 筆、超過不收），不會把記憶體吃光；但任何人經過 Cloudflare 送 2000 個隨機 id 就能把「いま N 人」灌到 2000（誠信問題，不是安全問題，不寫檔、不存 IP）。沒修的理由：正常訪客每個分頁 30 秒一次，家庭／學校 NAT 後面多人共用 IP，每 IP 上限很難抓得準又不誤傷；要修比較適合「每 IP 同時最多 N 個 id」。

## 發現 6（低）：key 額度可被灌滿 — 未修（建議）

`/api/events`（每天每類 1500～4000 個 key）、`/api/web-vitals`、`/api/csp-report`（300 個 key）都靠形狀白名單加 key 數量上限擋住無限成長（檔案不會爆），但「路徑」只驗形狀不驗是否真的存在：攻擊者可以用 `/aaa/bbb` 這類合格但不存在的路徑把當天額度灌滿，當天之後的真實事件就被丟掉（資料被污染，不是外洩）。`/api/events` 有每 IP 每分鐘 20 批的限制，`/api/csp-report` 沒有頻率限制、沒有 UA 檢查（每個請求會寫一次檔，但檔案大小有上限）。

建議：路徑改成「sitemap 內的路由＋動態路由的 slug 字面值」白名單（`validPath` 與 web-vitals 的 `PATH_PATTERN` 共用同一份）；`/api/csp-report` 補 `RateLimiter`。這會動到統計的正確性與前端傳的路徑格式，我沒有順手改。

## 發現 7（資訊）：admin 頁面只有一層門禁

`src/lib/admin/auth.ts` 開頭的註解寫「proxy.ts 先擋一次，頁面／API 裡再各自呼叫一次」，實際上 `src/app/(zh)/admin/**/page.tsx` 與 `layout.tsx` 都沒有呼叫 `isAdmin`（只有 `/api/admin/**` 的 9 支 route 有）。頁面只靠 `proxy.ts` 的 matcher（`/admin`、`/admin/:path*`）。我實測了 `/%61dmin/…`、結尾斜線、RSC 請求、`x-middleware-subrequest` 都被擋（見發現 1 表格），所以目前沒有可重現的繞過；但單層防線一旦 matcher 漏寫就全開。建議在 `admin/layout.tsx` 加一層 `isAdmin` 檢查（要包在 `<Suspense>` 裡，不然 Cache Components 會把整個 layout 變成阻塞路由），我沒有改，避免動到 build。

---

## 檢查過、沒問題

**SQLite（`data/admin.db`）**
- 所有 SQL 都參數化：`src/lib/admin/db.ts`、`scripts/admin-db.js`、`lib/radar-data/api-keys.ts` 逐一看過。唯一的字串組合是 `PRAGMA user_version = ${i + 1}`（常數索引）、`VACUUM INTO '<路徑>'`（單引號已跳脫、路徑來自 CLI 參數）、`SELECT * FROM todos ${…}`（兩個固定字串二選一）。FTS 的 `MATCH ?` 與 `LIKE ? ESCAPE` 都是參數。
- 只有 admin 能碰：資料庫由 `lib/admin/*` 與 `lib/radar-data/api-keys.ts` 讀寫；呼叫它們的 route 都在 `isAdminRequest` 之後（`/api/admin/*` 9 支，寫入類另外要 `isSameOriginWrite`＋`readLimitedJson` 大小上限）；雷達 API 金鑰走 Bearer（只存 SHA-256 雜湊、錯誤嘗試按 IP 限流、金鑰不收網址參數）。
- 不可能經 HTTP 被讀：`data/` 不在 `public/`、沒有任何 route 把 `data/` 當靜態目錄；唯一讀 `data/` 檔案給使用者的是 `/api/admin/radar-csv`（檔名白名單 regex，擋路徑穿越）與 `/api/v1/radar-data/[file]`（同一份白名單＋金鑰）。`.live/`（部署副本）沒有 `data/`，資料用 `DATA_DIR` 指回正式站資料夾。
- 備份：`scripts/backup.ps1` 用 `VACUUM INTO` 產生一致單檔，放 repo 之外的本機備份資料夾，再 AES-256 加密後推私有 repo。`git ls-files` 沒有任何 `.db`／`.env.local`／金鑰檔（只有 `.env.local.example`）；`.gitignore` 有 `/data/`、`/logs/`、`*.pem`。本機備份資料夾裡 `.env.local` 與加密金鑰副本放在一起（同一台機器、同等信任，沒有列為問題）。

**寫入 API（逐一）**

| API | 驗證／限制 | 備註 |
|---|---|---|
| `/api/admin/*`（9 支） | `isAdminRequest`（proxy＋route 各一次）；POST 另有同源檢查、body 上限 128～4096 B | 驗不過一律 404 |
| `/api/events` | 要 Cloudflare＋瀏覽器 UA；4 KB；每 IP 20 批／分、全站 1200／分；事件型別、欄位 regex 白名單；每天每類 key 上限；90 天自動刪 | 不存 IP／UA；見發現 6 |
| `/api/visitor-stats` | 要 Cloudflare＋UA；body 2 KB；每 IP 10 分鐘 20 次；國碼只收兩個英文字母；明細有頁面 200／來源 100 個上限 | 不存 IP；UA 只被分類成「裝置／瀏覽器／系統」摘要（`classifyUA`），不存原字串 |
| `/api/web-vitals` | 要 Cloudflare＋UA；1 KB；指標白名單、數值範圍、路徑形狀；每組最多 200 筆 | **key 數量上限已補（發現 2）**；仍無頻率限制 |
| `/api/presence` | 要 Cloudflare；200 B；id 格式 `[a-z0-9-]{8,40}`；2000 筆上限 | 見發現 5；只在記憶體 |
| `/api/feedback`、`/api/site-search`、`/api/hero-stats` | 要 Cloudflare＋UA；500／400／300 B；slug 必須是真文章；欄位白名單；feedback、site-search 有每 IP＋全站限流 | hero-stats 無頻率限制，但只有 3 個 variant＋4 個 fallback 分類、天數上限 120 |
| `/api/csp-report` | 要 Cloudflare；20 KB；只存「指令＋來源網域＋頁面→次數」，各欄位截斷、最多 300 個 key | 無頻率限制（見發現 6） |
| `/api/chat`、`/api/chat/private` | body 上限＋每 IP／全站限流＋同時處理上限；私有文件問答不存檔、不記 IP | 這兩支讀過程式碼 |
| `/api/chat/warm`、`/mcp` | warm：不收資料、全站 3 分鐘最多暖一次；`/mcp` 只看了檔頭說明（有 `aiLimit`） | `/mcp` 沒逐行審 |
| `/api/radar-data/key`（POST/DELETE） | Access 身分＋同源檢查＋限流 | 受發現 1 影響（"local" 身分），已隨之修正 |
| `/api/tools/robots`（會對外抓網址） | 網域格式驗證、連線當下檢查解析出的 IP 是否內網／保留位址（防 DNS rebinding）、最多 3 次轉址、200 KB 上限、每 IP 15／10 分＋全站 300／小時 | 只看了檔頭說明與 `safe-fetch` 的關鍵行，沒有逐行審 |

路徑穿越：使用者字串變成檔名的地方只有 `/api/admin/radar-csv`、`/api/v1/radar-data/[file]`，都是固定 regex 白名單；其餘寫入都是固定檔名＋JSON key（不是檔名）。`data/usage-events/<日期>.json` 的日期由伺服器算。
資料檔無限成長：除了發現 2 之外都有上限（見表）。
IP／UA 原字串：訪客端 API 都不存；後台登入紀錄只存「iPhone · Safari」這類摘要與國碼；`logs/server.log` 會有請求行（網址已過 `redactUrl`），不含 IP。

**admin 驗證本身**
- JWT：RS256 簽章、`iss`、`aud`、`exp`、`nbf`、email 全驗；公鑰快取一小時、舊公鑰最多用 6 小時（fail closed）；`/radar-data` 的 app 與後台的 app 用不同 AUD，互相不通用（有測試）。
- `ADMIN_ALLOW_IPS` 比對的是 `cf-connecting-ip`（Cloudflare 會覆寫，外面偽造不了）。
- 所有 `/admin/**`、`/api/admin/**` 都在 `proxy.ts` matcher 內；沒有漏網的 route（`find` 列出 16 個 admin 頁、9 個 admin API，逐一確認）。`/demo/admin` 是公開的範例資料，設計如此。

**機密**
- `git log --all -p`（1243 個 commit）掃 Google／GitHub／OpenAI／Anthropic／Slack／AWS／Cloudflare 金鑰格式、私鑰標頭、JWT、`*_SECRET/TOKEN/PASSWORD/API_KEY` 賦值：沒有真正的金鑰。符合的 11 筆都是 `process.env.XXX` 讀取語句（`src/lib/tdx/client.ts`、`scripts/cf-access-radar-data.js`、`scripts/lib/youtube.js`、`scripts/youtube-auth.js`、`src/lib/admin/cf-access.ts`、`src/lib/cloudflare-analytics.ts`、`scripts/spotify-get-refresh-token.js`、`src/app/api/spotify/now-playing/route.ts`）。歷史裡 `.env.local`、金鑰檔、`admin.db`、`data/`、`logs/` 都沒進過 git。
- `CLAUDE.md` 提過的 2026-07 外部 MCP 事件：HEAD 只有 `CLAUDE.md` 這 1 處提到那個網域（當作警告說明文字），程式碼與設定檔裡沒有。
- `.env.local` 的值只有發現 4 的那一個出現在本機 log；`data/`、`logs/` 掃金鑰格式 0 筆。

**回應標頭**（`curl -sI https://kbs0830.com`）
有：`Strict-Transport-Security`（1 年、includeSubDomains）、`Content-Security-Policy`（`default-src 'self'`、`object-src 'none'`、`frame-ancestors 'none'`、`base-uri 'self'`、`form-action 'self'`、`report-uri`）、Trusted Types 的 Report-Only、`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy`（camera／microphone／geolocation 關閉）。
可留意（沒改）：`script-src` 有 `'unsafe-inline'`（Next 的行內腳本沒用 nonce；已知取捨，Trusted Types 回報中）；沒有 COOP／CORP（這個網站沒有敏感的跨來源資料，影響小）。Cloudflare 設定沒動。

---

## 需要使用者處理的清單

1. **部署後回查發現 1**（上面兩條 `curl`）；若本機那條是 404，重啟 `kbs0830_NextJS`（前門換新程式）；筆電走 Tailscale 進後台再確認一次。
2. （選）**收窄防火牆**的 TCP 3000／80 規則（需管理員視窗，指令在發現 3）。
3. （選）處理 `logs/server.log.1` 或換 `RADAR_LIVE_KEY`（發現 4）。
4. （選）要讓區網某台裝置直連後台：`.env.local` 加 `ADMIN_LOCAL_NETS=<它的 IP>` 後重啟。
5. （選）接受／排入待辦：發現 5、6、7 的建議。
