# kbs0830_web — PINGWEI LI Personal Website

個人作品集網站，部署於桌機本地端（RTX 3070 + i7-12700），透過 Cloudflare Tunnel 對外提供服務。

**Live:** https://kbs0830.com

---

## 開發流程

```
任一台改（worktree 裡）→ git push → GitHub Actions（桌機 self-hosted runner）→ 乾淨副本 .live 裡 build → 換槽重啟 → 健檢
```

### 本機開發
```powershell
node node_modules/next/dist/bin/next dev
```

在桌機（正式站那台）要看 production build：`node scripts/test-server.js start|e2e|stop`（自動挑 3200～3299 的 port、
自己的 build 資料夾跟暫存 data／logs，不會跟部署搶）。**不要**手動 `next build`＋`node scripts/server.js`。

commit 前會自動跑 Husky pre-commit hook（`lint-staged` + 全專案 `tsc --noEmit`），
擋下型別錯誤或壞掉的程式碼，細節見 `CLAUDE.md`。

想看哪個套件佔了多少 bundle 大小：`pnpm analyze`。沒用 `@next/bundle-analyzer`——
它官方明講不支援 Turbopack（這專案的 build 就是走 Turbopack），改用 Next 16 內建的
`next experimental-analyze`，跑起來會開一個互動式 treemap 網頁（預設 port 4000）。

E2E 測試：`pnpm test:e2e`（Playwright，`e2e/*.spec.ts`）。CI 是獨立的
`.github/workflows/e2e.yml`，跟部署 pipeline 平行跑、不會互相擋，細節見 `.claude/skills/kbs-testing/`。

### 手動部署（桌機）
```powershell
.\deploy.bat
```

---

## 部署架構

```
訪客 → https://kbs0830.com
      → Cloudflare CDN + HTTPS
      → Cloudflare Tunnel（outbound，繞過 ISP port 封鎖）
      → localhost:3000（Next.js production server）
```

### 服務清單（桌機）

| 服務 | 管理方式 | 說明 |
|---|---|---|
| Next.js | 工作排程器 `kbs0830_NextJS` | port 3000，Action 直接執行 `node.exe scripts\server.js`（不可加 wrapper，見 `.claude/skills/kbs-ops/`） |
| Cloudflare Tunnel | Windows 服務 `Cloudflared` | Tunnel ID: `925b8046-8d6f-487f-8a88-70bb3d70410c` |
| GitHub Actions Runner | 工作排程器 `GitHubActionsRunner` | `C:\actions-runner` |
| 健康監控 Watchdog | 工作排程器 `kbs0830_Watchdog` | 每 5 分鐘跑 `scripts\watchdog.ps1`，異常自動重啟 Next.js |

重啟 Next.js 一律透過 `Stop-ScheduledTask` / `Start-ScheduledTask`，不要直接 `taskkill /im node.exe`
（會 access denied，且殺不乾淨孤兒行程，細節見 `CLAUDE.md`）。

### 開機自動啟動
四個服務皆已設定開機自動啟動（不需要登入），由 `scripts/setup-autostart.ps1`（管理員執行）設定，
重開機後無需手動操作。

手動一鍵啟動（若需要）：
```
start-server.bat
```

---

## 自動部署（CI/CD）

GitHub Actions self-hosted runner 跑在桌機上。

push 到 `main` branch 後自動執行（`scripts/deploy.ps1`）：
1. `git fetch origin main`，正式站資料夾 fast-forward 到 origin/main（排程跑的 `scripts\` 才會是新版）
2. 在乾淨副本 `.live`（`git worktree`，只有已 push 的程式碼）checkout 同一版
3. `pnpm install --frozen-lockfile`（只在 `pnpm-lock.yaml` 有變時）、重畫架構圖
4. `next build` 到沒在線上的那個 build 槽（`.live/.next-a`／`.next-b` 輪流用，build 失敗不影響線上；失敗會清快取重 build 一次）
5. 切換槽位，透過 Task Scheduler 重啟 `kbs0830_NextJS`（停站約 1～2 秒）
6. `scripts/verify-deploy.ps1` 健康檢查（首頁 200、JS chunk 載得到）——沒過就**自動退回上一版**並寄信通知
7. 清 Cloudflare 快取、背景預熱邊緣快取、通知 IndexNow／Google；`/resume` 內容有變時自動重印 `public/resume.pdf` 並 commit

`.live` 裡不要改檔案、不要刪（部署自己管）；多個 Claude session 同時開時的規則見 `CLAUDE.md`。

Workflow 設定：`.github/workflows/deploy.yml`；手動部署 `deploy.bat` 呼叫同一份
`deploy.ps1`，跟 CI 共用邏輯。

另有 `.github/workflows/renovate.yml`：每週一用同一台 self-hosted runner 自動跑 Renovate
開 dependency update PR（不需要裝 GitHub App，也不會自動合併），細節見 `.claude/skills/kbs-ops/`。

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack) |
| Language | TypeScript 7（型別檢查；typescript-eslint／next build 用 TS 6 API 別名） |
| UI | React 19.3（Server Components、React Compiler（Rust 版）、`<ViewTransition>`） |
| 3D / WebGL | Three.js + React Three Fiber + Drei（首頁：桌機細線＋偶爾一顆流星；WebGPU 粒子版用 `?hero=webgpu` 看，手機 Canvas 2D 輕量版） |
| Animation | 純 CSS（scroll-driven animation、`@starting-style`、原生 `<dialog>`／`<details>`），沒有動畫函式庫 |
| Styling | Tailwind CSS v4 |
| Package manager | pnpm 12 |
| Tunnel | Cloudflare Tunnel (cloudflared) |
| DNS | Cloudflare |

---

## Spotify「正在聽」設定

About section 的 Spotify 小工具需要三個環境變數（`.env.local`，不進版控，範本見
`.env.local.example`）：

```
SPOTIFY_CLIENT_ID=
SPOTIFY_CLIENT_SECRET=
SPOTIFY_REFRESH_TOKEN=
```

`SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` 從 [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
的 app 設定頁取得；`SPOTIFY_REFRESH_TOKEN` 用 `scripts/spotify-get-refresh-token.js` 取得：

```powershell
node scripts/spotify-get-refresh-token.js          # 印出授權網址，登入同意
node scripts/spotify-get-refresh-token.js <code>   # 用導回網址裡的 code 換 refresh token
```

三個變數缺任何一個時，`/api/spotify/now-playing` 直接回傳 `isPlaying:false`，前端不顯示，
不影響其他功能。改完環境變數要重啟 server 才會生效。

---

## 訪客統計與報表

不用第三方統計服務：每頁的 `VisitBeacon` 把「路徑、來源網域、是不是新訪客」POST 到 `/api/visitor-stats`，
伺服器用 Cloudflare 帶的 `cf-ipcountry` 記國家，只存分類次數（不存 IP、完整 UA、完整網址、cookie），
檔案在 `data/`（不進版控）。看結果：

- `/stats`：公開的訪客分析
- `/admin/reports`：日報／週報／月報（站長後台；週報、月報另外寄信，`scripts/report-mail.ps1`）

細節見 `.claude/skills/kbs-integrations/SKILL.md`。

---

## 程式結構（共用的東西先找再寫）

| 要做的事 | 用這個 |
|---|---|
| 讀寫 `data/`、`logs/` 的檔案 | `src/shared/server/data-file.ts`（`dataFile`、`readJsonFile`、`writeJsonFile`） |
| 台灣日期／小時（當 key 用） | `scripts/lib/tw-time.js`（`twDate`、`twHour`、`twStamp`；`src/` 跟 `scripts/` 共用） |
| 判斷 User-Agent 是真人還是爬蟲 | `scripts/lib/bot-patterns.js`（`classify`、`isBrowserUA`） |
| client 元件抓 JSON | `src/shared/client/hooks.ts` 的 `useJson`（async/await＋卸載就中斷） |
| 抓外部 API 並快取 | `src/shared/server/live-cache.ts`（`cached`、`fetchJson`） |
| 數字千分位、月/日、畫面上的台灣時間 | `src/shared/format.ts`（`nf`、`monthDay`、`twClock`、`twClockSec`、`twDateTime`、`twStamp`；不要再自己 new `Intl.DateTimeFormat` 或加 8 小時） |
| 讀寫 `.env.local`（腳本） | `scripts/lib/env-file.js`（`readEnvFile`、`writeEnvVar`，用 Node 內建 `util.parseEnv`） |
| 瀏覽器 localStorage 的值 | `src/shared/client/hooks.ts` 的 `useLocalStorage`（同頁、跨分頁都會更新） |
| 分享圖（OG） | `src/shared/site/og-card.tsx`（`pageCardImage`、`ogCardImage`） |
| 路徑 → 頁名（統計、報表） | `src/features/seo/lib/page-title.ts` |
| 頁面外框、小節標題、圖表 | `PageShell`、`SectionHeading`、`StatCharts` |

資料夾怎麼分見 `CLAUDE.md`「找檔案：目錄地圖」；完整樹狀圖跟每支檔案的用途見 `.claude/skills/kbs-site/parts/14.md`。

---

## 外部資料（伺服器端抓、存記憶體快取）

訪客的瀏覽器不直接連第三方：伺服器去抓、快取在記憶體（`src/shared/server/live-cache.ts`），抓不到就繼續給上一次成功的資料，
完全沒有就那一塊不顯示。不用改 CSP，也不會把訪客 IP 給別人。

| 用在哪 | 來源 | 金鑰 | 多久抓一次 |
|---|---|---|---|
| 頁尾高雄／福岡天氣 | [Open-Meteo](https://open-meteo.com/) | 不用 | 30 分鐘 |
| `/radar` 機型統計 | [adsbdb](https://www.adsbdb.com/)（用飛機識別碼查機型，存 `data/aircraft-types.json`） | 不用 | 新收到的飛機才查，每 30 秒最多 4 架 |
| 日圓匯率作品頁：即時牌價 | 台灣銀行牌價 CSV、玉山銀行外匯頁（JSON-LD） | 不用 | 10 分鐘 |
| 日圓匯率作品頁：近 90 天走勢 | Yahoo Finance `JPYTWD=X` | 不用 | 6 小時 |
| 空氣品質作品頁：高雄 AQI | [Open-Meteo Air Quality](https://open-meteo.com/en/docs/air-quality-api)（CAMS 模型），用環境部公式算 | 不用 | 30 分鐘 |
| `/airports` 小港 | 高雄國際航空站即時航班（政府開放資料） | 不用 | 3 分鐘 |
| `/airports` 福岡 | 福岡空港官網航班資料（非正式 API，改版可能會壞） | 不用 | 3 分鐘 |

---

## 技術部落格與履歷 PDF

`/blog`：文章放在 `content/blog/*.mdx`（frontmatter 用 `gray-matter` 解析），`next-mdx-remote/rsc`
渲染。新增文章請放真的踩過的坑，不要為了湊數編內容。

`/resume`：內容取自網站上已有的真實資料（教育／技能／作品），套用既有的 `@media print` 樣式。
`public/resume.pdf` 是靜態快照；部署時偵測到 `/resume` 內容來源有變會自動重印並 commit，
要手動重印的話：

```powershell
pnpm resume:pdf                              # 預設打 http://localhost:3000
node scripts/generate-resume-pdf.js <url>    # 或指定其他 URL（例如本機 next dev 的 port）
```

---

## 注意事項

- pnpm 11 起（現在 12）：`dev` / `build` / `start` 直接呼叫 `node node_modules/next/dist/bin/next`
- ISP 封鎖 inbound port 80/443，故改用 Cloudflare Tunnel
- 區網內裝置需將 DNS 改為 `8.8.8.8` 才能解析 `kbs0830.com`
- 監控、Email 通知、每日自動備份、部署：見 `.claude/skills/kbs-ops/SKILL.md`
- 待辦跟完成紀錄在站長後台資料庫（`/admin/todo`、`/admin/done`，指令 `node scripts/admin-db.js`）；每次都要遵守的規則見 `CLAUDE.md`，各主題的完整紀錄在 `.claude/skills/`
- 計畫文件放 `docs/`（`make-money.md`），舊的一次性報告放 `docs/archive/`

---

## 授權 · License

程式碼以 **PolyForm Noncommercial 1.0.0** 授權：非商業用途（個人學習、研究、興趣專案、學校、非營利組織）可以自由使用、修改、分享；商業使用請先聯絡。
文章、照片、名字與個人資料不在授權內（保留所有權利）。範圍與全文見 [`LICENSE.md`](LICENSE.md)，白話說明見 <https://kbs0830.com/license>。
