### /tools 小工具（2026-11-24，決策表 J 系列）
- 清單在 `shared/registry/tool-registry.ts` 的 `TOOL_PAGES`（`/tools` 總覽、選單、Ctrl+K、sitemap、llms.txt 都讀這份）；頁尾只放一個「小工具」入口（7 個放進頁尾會擠成兩行，試過）
- 共同規則：能在瀏覽器算的在瀏覽器算；輸入放網址參數（`useSearchParams`，頁面要包 `<Suspense>`）可以分享結果；不存訪客輸入；
  每頁最下面 `ToolNote`（資料來源＋連回對應作品／頁面）。新增工具的步驟見下一節
- **改了要看得到**（2026-12-13，稽核 `content/drafts/_research/tool-ux-patterns-2026-12-13.md` 模式 1）：手機上輸入跟結論隔一屏以上的頁，用 `shared/tool-kit/AnswerBar`（底部答案摘要列）：
  結論在輸入下面（租屋、買房、留學生活費）不給 `watchId`；結論可能在上面（行動電源、海關、紅葉、櫻花、電器）給 `watchId`＝輸入區、`armed`＝動過了才浮。
  單一選擇（點日期、點電器）用 `answer-in-view.ts` 的 `revealAnswer`（捲到剛好看得到）／`peekAnswer`（長細節捲到約 1/3 高，新年時間軸）。E2E：`e2e/tools-answer-bar.spec.ts`

### 新增一個工具頁：改哪些檔（2026-12-07 工具頁登記檔整併）
以前要改 6～7 個登記檔（site-map、tools-overview 的 TOOL_LINES、tools-overview.test、tool-faq、e2e-map，有時再加 sitemap、llms.txt），好幾個工人同時加頁時一直衝突。現在**共用檔只改 2 個**：
1. **`shared/registry/tool-registry.ts` 的 `TOOL_PAGES` 加一筆**：`group`、`href`、`zh`、`en`、`desc`（Ctrl+K 說明＋關鍵字）。這支會進 client（QuickJump、選單），**只放 Ctrl+K 用得到的欄位**，其他一律放第 2 步（上線日 `added` 就是因此搬過去：36 筆約 680 B 原本跟著進 Ctrl+K chunk）
2. **`features/tool-catalog/lib/tool-details.ts` 的 `TOOL_DETAILS` 加一筆**（`import "server-only"`）：`added`（上線日，git 第一次出現頁面的那天；「新」標籤自動過期）、`line`（/tools 一句話，中文 ≤ 22 全形字）、`faq`（問答陣列）、有子頁就加 `subPages`（sitemap 自動展開）、
   頻率不是每週 0.6 就加 `sitemap`、llms.txt 要多一段就加 `llms`。型別是 `Record<ToolHref, …>`：第 1 步加了、這步忘了，**tsc 直接紅**
3. **新增 `src/features/<slug>/`**（2026-12-09 起一個工具一個資料夾，`<slug>`＝網址；規則在 `docs/architecture.md`）：
   `components/`（畫面）、`lib/`（邏輯、單元測試；問答 `lib/faq.ts`，型別與共用出處 `shared/registry/faq-sources.ts`）、要放資料檔才開 `data/`；
   別的功能要用到這個工具的東西時，在 `src/features/<slug>/index.ts` 加一行（eslint 照這份放行；跑 `node scripts/refactor/move-features.mjs --index` 會照實際 import 重新產生）。
   頁面 `src/app/(zh)/tools/<slug>/page.tsx`（只組裝，import `@/features/<slug>/...`；新路由先 `next typegen`）。
   E2E `e2e/<slug>.spec.ts`——**照工具網址命名就不用改 `e2e-map.json`**（`scripts/lib/e2e-select.js` 的慣例：改到 `src/app/{(zh),en,ja}/tools/<slug>/**` 或 `src/features/<slug>/**` 自動跑同名 spec）
自動跟上的：選單、/tools 與「新」標籤、Ctrl+K、sitemap（含英日版 hreflang）、llms.txt（「小工具」清單＋常見問答）、Markdown 版、FAQPage JSON-LD、
還是要另外做的：英文版（`shared/i18n/config.ts` 的 `HAS_ENGLISH`＋`shared/registry/tool-en.ts`）、日文版（`HAS_JAPANESE`＋`tool-ja.ts`）——`shared/i18n/routes.test.ts` 會擋漏登記或登記了沒頁面。
擋漏的測試：`features/tool-catalog/lib/tool-registry.test.ts`（`src/app/(zh)/tools/` 每個目錄都要在名單；刻意不進總覽的放 `WEATHER_CITY_PAGES`／`JAPAN_MONTH_PAGES`／`DIRECT_FLIGHT_PAGES`，sitemap 在 `tool-details.ts` 的 `UNLISTED_TOOL_SITEMAP`）、
`tool-faq.test`（每個工具 ≥ 2 題）、`tools-overview.test`（一句話長度）、`sitemap-coverage.test`。2026-12-07 實際假裝加一個工具走過一次：改 2 個共用檔＋3 個新檔，上面全部自動出現
