# 網站架構：以功能為單位（src/features）

> 2026-12-09 整理。使用者原話：「幫我檢查整個網站架構、舊寫法、檔案排放引用位置問題，以及功能都給我模塊化」，選了 `src/features/<功能>/` 一個功能一個資料夾的做法。
> 這份寫「為什麼這樣放、邊界怎麼守」；每個檔在哪看 `scripts/refactor/features-map.json`（舊路徑 → 新路徑，930 筆），日常找檔看 CLAUDE.md「找檔案：目錄地圖」。

## 1. 改之前的問題（`merge/2026-12-09b`，src 1458 個檔）

| 問題 | 數字 | 為什麼是問題 |
|---|---|---|
| 依「檔案種類」分資料夾，同一個功能拆三處 | 一個工具通常是 `components/<x>/`＋`lib/<x>/`＋`lib/content/faq/<x>.ts`＋`components/tools/<X>.tsx` | 改一個工具要開 3～4 個資料夾；刪工具時常漏刪 |
| 雜物抽屜資料夾 | `lib/tools` 76 檔、`components/tools` 73 檔、`lib/travel` 67 檔、`lib/content/faq` 40 檔、`components/content` 40 檔（25 檔以上的資料夾 12 個，不含 `app/`、`generated/`） | 看資料夾名稱猜不出裡面有什麼；`tools` 底下混了 30 幾個互不相干的工具 |
| src 用相對路徑跨出去拿 `scripts/lib` | 57 個檔寫 `../../../scripts/lib/*.js`（tw-time、radar、bot-patterns…） | 搬一層資料夾就要重算 `../`；看不出是「腳本共用模組」 |
| 深層相對 import（`../../` 以上，不含 `public/`） | 76 處（74 處是上面的 scripts/lib） | 同上；CLAUDE.md 規定一律 `@/` |
| 沒有邊界 | 任何檔都能 import 任何檔；`lib/`（共用）反過來 import `components/` 的功能元件 | 改一個功能不知道會影響誰 |
| 超大檔 | `lib/content/projects.ts` 2106 行、`en/projects.ts` 1338 行 | 一次改一個作品也要讀整份；合併時容易衝突 |
| 舊寫法殘留 | 自己 `new Intl.DateTimeFormat` 7 處（6 檔）、`window.innerWidth`／`matchMedia` 22 檔、直接 `localStorage` 5 檔、行內 `prefers-reduced-motion` 判斷 17 處 | 見 §6 |

## 2. 目標結構

```
src/
  app/                 路由（頁面、API、layout）——只組裝，邏輯放 features
    _shell/            SiteDocument（<html> 外殼、主題 inline script）
  features/<功能>/     一個功能（多半＝一個工具網址）的全部東西
    components/        這個功能的 React 元件
    lib/               邏輯、資料讀取、FAQ（lib/faq.ts）、單元測試
    data/              這個功能專用的 JSON／資料檔（有才有）
    index.ts           公開清單：別的功能能用哪些檔（§3）
  shared/              跨功能共用、而且不屬於任何功能的東西
    ui/ layout/        基本元件、頁框（PageShell、NavBar、Footer…）
    client/            只在瀏覽器跑的 hook（useMediaQuery、useLocalStorage…）
    i18n/ site/        雙語文字、網址與站台設定
    registry/          工具登記表（tool-registry、tool-details 的型別、FAQ 型別）
    server/            data-file、request-guard 這類伺服器共用
    tdx/ transport/    TDX 用戶端、交通查詢共用版面
    tool-kit/          工具頁共用的小元件
    format.ts          數字、台灣時間
  config/ generated/ types/   不動
scripts/               排程、部署、伺服器（⚠️ 不搬，排程用絕對路徑）；src 用 `@scripts/lib/*` 引用
```

- **功能名稱＝工具網址的 slug**（`/tools/intercity-bus` → `features/intercity-bus`），找檔時看網址就知道資料夾。沒有網址的功能用它的頁面名（`home`、`blog`、`admin`、`stats`、`radar`…）。
- 13 個日本城市天氣頁共用 `japan-weather`、台灣三城共用 `taiwan-weather`；工具總覽、分類頁、FAQ 元件、DatasetJsonLd 在 `tool-catalog`。
- 65 個功能；最大的資料夾 `features/stats/lib` 40 檔（改前最大 `lib/tools` 76 檔）。

## 3. 邊界規則（eslint `no-restricted-imports`，`eslint.config.mjs` 的 `boundaryBlocks`）

1. **`src/shared` 不能 import `src/features` 和 `src/app`**。shared 要用到功能的東西時，把那個東西搬進 shared，或由呼叫端當參數傳進來。
2. **功能不能 import `src/app`**。
3. **功能之間：只能用對方 `index.ts` 列出的檔，而且直接寫檔案路徑，不 import `index.ts` 本身。**
   - 例：`kaohsiung-transit-live` 要用 `mrt` 的站名資料 → `import { lineOf } from "@/features/mrt/lib/data"`；`mrt/index.ts` 有 `export … from "./lib/data"` 這一行，lint 才放行。
   - 要公開新的東西：在對方的 `index.ts` 加一行（或跑 `node scripts/refactor/move-features.mjs --index` 照目前的 import 重新產生）。
   - 測試檔（`*.test.ts(x)`）不受這條限制（跨功能測試常一次驗好幾個工具的英文版）。
4. **不能用 `../../` 以上的相對路徑跨出資料夾**（功能、shared 都是，測試檔也是）：相對路徑會繞過上面用 `@/` 寫的規則（Copilot 審查抓到的）。
   例外：`public/*.json`（不在 `@/` 底下）、`projects/lib/en/entries/*.ts`（Node 直接執行，見 §4）。shared 用相對路徑碰 `features`／`app` 一樣擋。
5. **不能 import 自己的 `index.ts`**（那是給別的功能看的清單）。
6. `src/app` 可以 import 任何功能——路由本來就是把功能組起來的地方。

規則只管「有沒有用到對方沒公開的檔」，不禁止功能之間互相依賴；還留著的雙向依賴與判斷新東西放哪見 §10。

### 為什麼選「index.ts 當公開清單＋直接 import 檔案」，不選「只能 import index.ts」也不選「完全不准互相 import」

- **不選「完全不准」**：實際的跨功能 import 有 201 組（多半是 `tool-catalog` 要拿每個工具的 FAQ、`my-trip` 要拿天氣／匯率／地震）。全部禁止就得把這些東西搬進 shared，shared 會變回改前的雜物抽屜。
- **不選「只能 import index.ts（barrel）」**：Next.js／Turbopack 對 barrel 的 tree-shaking 不保證，尤其 `"use client"` 元件——從 `@/features/mrt` 拿一個常數，可能把整包 client 元件拖進別頁的 bundle；Server／Client 混在一個 barrel 也容易讓 server-only 模組被 client 引到。
  這個專案又有「改前改後 HTML 要逐字一樣」的要求（12/22 前在觀察 GSC），換成 barrel 會改到 chunk 切法。
- **選的做法**：`index.ts` 只是「清單」（eslint 讀它產生允許的路徑），程式照樣 import 真正的檔，bundle 跟改前一樣；同時一眼看得出「這個功能對外提供什麼、誰在用」（每行後面註 `// ← 使用的功能`）。

## 4. 路徑別名

| 別名 | 指到 | 用在 |
|---|---|---|
| `@/*` | `src/*` | src 裡一律用這個（CLAUDE.md） |
| `@scripts/*` | `scripts/*` | src 要用腳本共用模組（`@scripts/lib/tw-time.js`、`@scripts/lib/radar/*`、`@scripts/lib/bot-patterns.js`）；設在 `tsconfig.json` paths、`vitest.config.mts`、`vitest.browser.config.mts`（Turbopack 讀 tsconfig paths） |

例外：`projects.ts`、`en/projects.ts`、`mermaid-config.ts`、`diagram-key.ts`、`brand-icon.ts` 會被 Node 直接執行（`node --experimental-strip-types`，腳本產生圖表／OG 圖），Node 不認得別名，它們之間保持 `./x.ts` 相對路徑。`import x from "../../../../public/…json"` 也保留（`public/` 不在 `@/` 底下）。

## 5. 搬家怎麼做的（可以重跑）

- `scripts/refactor/build-features-map.mjs`：只在搬之前有用。規則：明確對照（`FILE_RULES`、`DIR_RULES`）→ 工具頁網址 → 從路由反推「只有哪個功能用到」→ 測試檔跟著同名的被測檔。輸出 `features-map.json`。（腳本 12/13 已刪，看 git 歷史）
- `scripts/refactor/move-features.mjs`：照對照表 `git mv`，再改寫所有 import／`vi.mock`／`import()`／`require`，以及 e2e、腳本、文件、技能檔裡的路徑。**冪等**：已經搬過的檔跳過，兩邊都在就報錯停下。`--dry` 只列不改，`--index` 只重新產生各功能的 `index.ts`。
- import 改寫是「用舊世界解析、換成新路徑」：每個 import 先用搬家前的位置找到它指的檔，再換成那個檔的新位置，原本是 `@/` 就寫 `@/`、原本相對就寫相對（只有跨出 src 去拿 scripts 的改成 `@scripts/`）。
- 文字裡的路徑換哪些：`.md`／`.ps1`／`.js`／`.mjs`／`.json`／`.py`／`.yml`（文件、技能檔、腳本）裡「完整的舊路徑」（`src/lib/x.ts`、`@/lib/x`、`lib/x.ts`）；src 與 e2e 只換「整行都是註解」的行（`//`、`/*`、`*`、`{/*` 開頭），程式碼裡的字串一律不碰。
- 不改：`content/`（已發布文章）、`public/`、頁面上會顯示出來的文字（例如作品說明裡提到的舊路徑 `src/lib/live/live-cache.ts`——12/22 前 HTML 不能變，之後再改）。

## 6. 舊寫法修正（另一個 commit）

| 項目 | 改法 | 保留的例外與理由 |
|---|---|---|
| 自己 `new Intl.DateTimeFormat`（7 處） | `shared/format.ts` 加 `zoneClock`／`zoneParts`／`zoneStamp`（任意時區，每個時區只建一次格式器）、`monthNameEn`；`format.test.ts` 逐字比對原本的寫法（8 個時區 × 夏令時間切換、跨年） | 無 |
| `matchMedia("(prefers-reduced-motion: reduce)")` 17 處各寫一份 | `shared/client/motion.ts` 的 `prefersReducedMotion()`、`scrollBehavior()` | 這些都是「點下去那一刻查一次」，換成 `useMediaQuery` 會多訂閱、多一次重畫，所以用函式不用 hook |
| `QueryLayout` 捲動時才查 `(width >= 1024px)` | `useMediaQuery`（視窗拉寬拉窄也會跟著變） | — |
| 其他 `matchMedia`／`innerWidth` | — | `SiteDocument` 主題 inline script（hydration 前、React 還沒跑）；`hooks.ts`（`useMediaQuery` 本身）；`ElectionPanel`、`ProjectFilter`、`WebVitals`、`HeroNameScramble`（事件／effect 裡查一次）；three.js／canvas 每幀讀的 `innerWidth`／`innerHeight`（`HeroScene*`、`usage-tracker`、`ThemeToggle` 圓形擴散半徑）——放進 React state 會每幀重畫 |
| 直接讀寫 `localStorage`（5 檔） | `PostFeedback` 改 `useLocalStorage` | `SiteDocument` 主題 script、`ThemeToggle`（跟主題 script 是一對，React 不存主題 state）、`stats/lib/not-me.ts`（hydration 前、非 React 的地方讀）、`hooks.ts`（`useLocalStorage` 本身）；`VisitBeacon` 同時讀 sessionStorage，沒有對應的 hook |
| 外部 API 的 fetch 沒有逾時 | 全查過：伺服器端打外部 API 的 fetch 都已經有 `AbortSignal.timeout()`，0 處要改 | 瀏覽器打自己站的 8 處（`/api/*`、`/election/*.json`、ONNX 模型）不加：模型檔 36 MB，手機慢網路設逾時反而會失敗；`keepalive` 的回報本來就不等結果 |
| `projects.ts` 2106 行、`en/projects.ts` 1338 行 | `scripts/refactor/split-projects.mjs`（12/13 已刪） 拆成 `lib/entries/<slug>.ts`（17 個）、`lib/en/entries/<slug>.ts`（16 個），原檔只剩型別、順序、篩選（157／50 行）；拆前拆後用 Node 載入輸出 JSON，逐字一樣 | 這些檔會被 Node 直接執行（`render-diagrams.mjs`），彼此用 `./x.ts`；`deploy.ps1` 判斷履歷要不要重印的來源清單加了 `entries/` |
| 深層相對 import | 15 處改 `@/` | `import x from "../../../../public/…json"`（`public/` 不在 `@/` 底下）、測試裡 `import("../../../../next.config")` |

## 7. 驗證方法

- `scripts/refactor/compare-html.mjs`：改前（`merge/2026-12-09b`）與改後各用 `node scripts/test-server.js start` 起一台，抓 sitemap 全部網址＋`/en`、`/ja` 替代網址＋404 頁，去掉 build hash、模組編號、buildId、部署版本後逐頁比；即時資料頁兩台各抓兩次，自己就會變的片段遮掉、只比外殼。（腳本 12/13 已刪，看 git 歷史）
- build 輸出每條路由的型態（○／◐／ƒ／●）逐行比。
- tsc、oxlint、eslint（含邊界規則）、vitest、整套 E2E。

## 8. 前後數字（src，含測試檔；改前＝`merge/2026-12-09b`）

| | 改前 | 改後 | 差 |
|---|---|---|---|
| 檔案數 | 1458 | 1557 | +99（65 個 index.ts、33 個作品檔、motion.ts） |
| 資料夾數（不含 `app/`、`generated/`） | 71 | 224 | +153 |
| 每個資料夾平均幾個檔（同上） | 13.2 | 4.6 | −8.6 |
| 25 個檔以上的資料夾 | 12 | 4 | −8 |
| 最大的資料夾 | `lib/tools` 76 檔 | `features/stats/lib` 40 檔 | −36 |
| 最長的檔 | `projects.ts` 2106 行 | `RadarLiveScreen.tsx` 997 行（projects.ts 剩 157 行） | −1109 |
| 深層相對 import（`../../` 以上，不含 `public/`） | 76 處（其中 74 處是 `../../../scripts/lib`） | 1 處（測試動態載入根目錄 `next.config`） | −75 |
| src 用相對路徑拿 `scripts/` 的檔 | 57 檔 | 0（改 `@scripts/`） | −57 |
| 自己 `new Intl.DateTimeFormat`（`format.ts` 以外） | 7 處（6 檔） | 0 | −7 |
| 行內 `prefers-reduced-motion` 判斷 | 17 處 | 0（`motion.ts` 一份） | −17 |
| 用 `matchMedia`／`innerWidth` 的檔 | 22 | 7（例外見 §6） | −15 |
| 直接讀寫 `localStorage` 的檔 | 5 | 4（例外見 §6） | −1 |
| 功能之間雙向依賴 | （改前沒有功能的概念） | 37 組（§10） | — |

驗證結果（2026-12-09）：
- **HTML**：sitemap 全部＋英日替代網址＋404＋圖示，1230 個網址，改前（3200）vs 改後（搬家後 3201、改舊寫法後 3203）——全部一樣。
  其中 108 頁是即時資料頁，只比外殼；即時資料第一次請求時外部 API 剛好逾時的頁（匯率、機場看板），暖過快取再比也一樣。
  build 雜訊：next/font class 雜湊、metadata 圖片路由（icon、og:image）網址後面的 `?雜湊`（＝那支 .tsx 原始碼的雜湊，改了 import 路徑就變；
  網址路徑沒變，圖片內容抽 9 張 sha256 一樣）、頁尾的部署版本與最後更新時間。Markdown 版 272 頁也一樣。
- **路由型態**（○／◐／ƒ／●）：build 輸出 609 條逐行一樣。
- tsc、oxlint、eslint（含邊界規則）、vitest 231 檔 2207 個測試全過。
- E2E 整套 1153 個（`--merge`）：搬家後 1129 過、改舊寫法後 1130 過；沒過的只有 `weather-en` 13 個（「Same month in other cities」連結預期 12、實際 13——改前的站跑也一樣 13 個沒過，城市加到 14 個後測試沒跟上，跟這次無關）。第一輪另有 `post-translate` 1 個整套跑時逾時，單獨重跑 4／4 過，第二輪沒再出現。

## 9. Copilot 審查（2026-12-09，唯讀 `--available-tools view glob grep`，1.89 credits，0 改檔）

| Copilot 的意見 | 處理 |
|---|---|
| 邊界規則只看 `@/features/…`，相對路徑（`../../other-feature/…`、shared 裡 `../features/…`）可以繞過 | **採用**：功能與 shared 一律禁止往上兩層以上的相對 import（`public/*.json` 除外），剩下的改成 `@/` |
| 沒擋 import 自己的 `index.ts` | **採用**：一起擋（`@/features/<自己>`、`…/index`） |
| `publicFiles()` 用 regex 讀 index.ts 不夠穩，建議 AST | **不採用**：index.ts 是腳本產生的固定格式，而且在 tsc 的範圍內，路徑寫錯 tsc 就失敗；為這個加 TypeScript AST 解析不划算 |
| `radar`／`radar-data` 互相 import，建議合併 | **部分採用**：不合併（`/radar-data` 是獨立頁面，功能＝網址的規則），改把 `radar-csv.ts` 搬到 `radar-data`——它只被 `/radar-data`、後台和 API 用，雷達頁本身不用，搬完就是單向 |
| 搬家腳本要先驗證對照表（一對一、新舊不重疊） | **採用**：`move-features.mjs` 一開始先檢查，有問題就停 |
| 加「第二次 dry-run 零修改」的測試 | **採用為驗證步驟**：搬完再跑一次 `--dry`，結果 0 個要搬、0 處要改（不另寫單元測試：對照表搬完就不會再變） |
| 文件補完成後的數字、說清楚文字替換的範圍、umbrella 功能的判準 | **採用**：§5、§8、§10 |
| 65 個功能粒度合理、`shared/transport`／`tool-kit`／`tdx` 放對了 | 維持 |

## 10. 功能之間的雙向依賴（還留著的）

規則不禁止循環，只管「用了對方沒公開的檔」。2026-12-09 還有 37 組雙向（`radar`↔`radar-data` 已解）：

- **27 組是 `tool-catalog` ↔ 各工具**：工具頁底部的 `<ToolFaq href>` 在 `tool-catalog`，它照網址去各功能的 `lib/faq.ts` 拿問答；`tool-catalog` 的總覽、llms.txt 也要拿各工具的問答。
  要解得把 `ToolFaq` 改成由各頁傳入問答（38 個 View 都要改），12/22 後再評估。
- `admin` ↔ `stats`／`ops`：後台是彙總頁，本來就讀各處的資料；`stats/lib/owner.ts` 反過來用 `admin/lib/auth`（站長辨認）。
- `home` ↔ `about`／`projects`：`/about`、`/projects` 直接重用首頁的 `AboutSection`、`PortfolioSection`。
- 其他：`koyo`↔`sakura`（共用平年日判斷）、`japan-weather`↔`sakura`／`japan-month`／`airport-distance`（城市指南互相連結）、`seo`↔`developers`、`radar`↔`travel`。

判斷新東西放哪：**只有一個功能用 → 放那個功能；兩個以上而且不屬於任何一個 → shared；屬於某個功能、別人順便用 → 留在原功能，加進它的 index.ts**。
沒有網址的「傘」功能（`japan-weather`、`taiwan-weather`、`travel-guides`、`tool-catalog`）只在好幾個網址共用同一套元件與資料時才開。
