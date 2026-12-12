import type { NextConfig } from "next";
import { execFileSync, execSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";
import { GISCUS } from "./src/features/blog/lib/giscus";
import { hiddenProjectRedirects } from "./src/features/projects/lib/projects";
import { LEGACY_TAG_REDIRECTS } from "./src/features/blog/lib/blog-topics";
import { parseSentryDsn } from "./src/shared/client/error-report";

// 頁尾的「版本＋最後更新時間」：build 當下 HEAD 的 commit（hash 跟 commit 時間）。
// 部署一定是在 git repo 裡 build；萬一讀不到（沒有 git）就顯示 dev，不讓 build 失敗
function gitHead() {
  try {
    const [sha, time] = execSync("git log -1 --format=%H%n%cI", { encoding: "utf8" }).trim().split("\n");
    // 全部 commit 數＋第一個 commit 的時間（/2026 年度回顧用，TODO B18）
    const count = execFileSync("git", ["rev-list", "--count", "HEAD"], { encoding: "utf8", windowsHide: true }).trim();
    const first = execFileSync("git", ["log", "--reverse", "--format=%cI", "--max-parents=0"], { encoding: "utf8", windowsHide: true }).trim().split("\n")[0];
    return { sha, time, count, first };
  } catch {
    return { sha: "", time: "", count: "", first: "" };
  }
}
const head = gitHead();

// 前端錯誤回報到 Sentry（2026-12-12，shared/client/error-report.ts）：build 時讀 .env.local 的 SENTRY_DSN（deploy.ps1 會複製一份進 .live），
// 只把公開的部分（送件網址）放進 SENTRY_ENVELOPE_URL 給瀏覽器、CSP connect-src 只放行那一個 ingest 主機。沒設 DSN＝不回報、CSP 也不多開。
// 改了 DSN 要重新部署才生效（值在 build 時寫死）
const sentry = parseSentryDsn(process.env.SENTRY_DSN);

// /changelog 的資料（features/ops/lib/changelog.ts）：只留 feat commit 的「短 hash␟時間␟標題」。
// 在這裡讀、用 env 傳給頁面——2026-11-21 第一次上線時頁面自己在產生靜態頁的 worker 裡跑 git log，
// 自己 build 正常、CI runner 部署的 build 卻是空的（next.config 這裡的 git 一直正常），所以改成在這裡讀。
// 第二次（同一天）改到這裡還是空的、也沒有錯誤：git 有跑、但輸出裡找不到 feat 那幾行。
// 改成不經過 cmd.exe 直接執行 git（格式字串裡的 % 不會被 shell 碰到），找不到時把輸出的樣子記進 build log。
function gitFeatLog() {
  try {
    const raw = execFileSync("git", ["log", "--no-merges", "--format=%h%x1f%cI%x1f%s"], {
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    });
    const lines = raw.split("\n").filter((line) => /\x1ffeat[(!:]/.test(line));
    if (lines.length === 0) {
      console.warn(`[changelog] git log 有輸出但沒有 feat：${raw.split("\n").length} 行，第一行 ${JSON.stringify(raw.split("\n")[0])}`);
    }
    return lines.join("\n");
  } catch (e) {
    console.warn(`[changelog] git log 失敗：${e instanceof Error ? e.message : e}`);
    return "";
  }
}

// dev（next dev、CI 的 E2E）多給兩個：React Fast Refresh 要 eval、熱更新要 websocket。正式站沒有
// selfFraming：只有 /radar/live 開（2026-12-01，新技術第四輪 B2「彈出小視窗」）——Document Picture-in-Picture 的小視窗裡放
// <iframe src="/radar/live">，要「同網域可以嵌入」；小視窗的空白文件沿用開啟它那頁的 CSP，所以 frame-src 也要有 'self'
function contentSecurityPolicy(dev: boolean, extraConnect = "", selfFraming = false) {
  return [
    "default-src 'self'",
    // static.cloudflareinsights.com：Cloudflare Web Analytics 的 beacon，Cloudflare 在 edge 只對真的瀏覽器插入，
    // 本機、curl、E2E 都看不到——正式開 CSP 後幾分鐘就從 /api/csp-report 抓到它被擋（2026-11-09）
    // 'wasm-unsafe-eval'：只允許編譯 WebAssembly（不開放 eval）。FoodLens 作品頁的瀏覽器端辨識（ONNX Runtime Web）要用
    `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://static.cloudflareinsights.com${GISCUS ? " https://giscus.app" : ""}${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://ghchart.rshah.org https://i.scdn.co",
    "font-src 'self' data:",
    // cloudflareinsights.com：上面那支 beacon 把數據送回這裡（/cdn-cgi/rum）
    // Sentry 的 ingest 主機（有設 SENTRY_DSN 才有）：前端錯誤回報，見上面 sentry
    `connect-src 'self' https://cloudflareinsights.com${sentry ? ` ${sentry.origin}` : ""}${dev ? " ws: wss:" : ""}${extraConnect}`,
    "worker-src 'self' blob:",
    // 文章留言（features/blog/lib/giscus.ts 有設定才開）：giscus 的 iframe
    ...(GISCUS || selfFraming ? [`frame-src${selfFraming ? " 'self'" : ""}${GISCUS ? " https://giscus.app" : ""}`] : []),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${selfFraming ? "'self'" : "'none'"}`,
    "report-uri /api/csp-report",
  ].join("; ");
}

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Content-Security-Policy（2026-11-09 先 report-only，同一天正式開：全站每一頁用強制模式跑過 E2E、
  // Chrome＋Firefox 都沒有違規，線上回報也是 0 筆）。被擋的東西照樣回報到 /api/csp-report，
  // `curl https://kbs0830.com/api/csp-report` 看得到。新增外部資源（圖片網域、script、API）要加進這裡。
  // 'unsafe-inline'：<head> 的深色模式 inline script、JSON-LD、Next 的 inline hydration script 都需要（要拿掉得改 nonce，頁面會變動態）
  // Cloudflare 的 email 保護會插 /cdn-cgi/scripts/…/email-decode.min.js，同網域，'self' 就涵蓋
  { key: "Content-Security-Policy", value: contentSecurityPolicy(process.env.NODE_ENV !== "production") },
  // Trusted Types 先只收資料（2026-12-01，新技術第五輪 C4）：字串直接塞進 innerHTML、script.src、eval 這類 sink 時回報、不擋。
  // 回報記成「sink ← 程式檔」，後台 /admin/ops 的「Trusted Types 違規」看得到；test-server 上逛一輪的結果跟各來源怎麼處理
  // 在 kbs-integrations parts/04.md。要真的開：把這行搬進上面的 contentSecurityPolicy()（＋trusted-types 列出允許的 policy 名稱）
  { key: "Content-Security-Policy-Report-Only", value: "require-trusted-types-for 'script'; report-uri /api/csp-report" },
];

const distDir = process.env.NEXT_DIST_DIR || ".next";

// 在正式站資料夾底下的 git worktree 裡 build／dev／執行（2026-11-28）：Claude Code 的 session worktree
// （.claude/worktrees/<名字>，TODO C14）、部署用的乾淨副本 .live/（TODO C13）。它們沒有自己的 node_modules
// （套件只在正式站資料夾那份，由 deploy.ps1 維護），Node 會往上層找到，但 Turbopack 只在「最近的 lockfile 那層」裡找檔案
// → 報 Could not find the Next.js package。這裡沒有 node_modules 就往上找有 next 的那層當 root；正式站資料夾本身有，不受影響
function findWorktreeRoot(dir: string): string | undefined {
  // 看 node_modules/next 不是 node_modules：worktree 裡跑過 vitest 會自己長出只有快取的 node_modules/.vite（2026-11-29 踩到）
  if (existsSync(path.join(dir, "node_modules", "next", "package.json"))) return undefined;
  for (let d = path.dirname(dir); d !== path.dirname(d); d = path.dirname(d)) {
    if (existsSync(path.join(d, "node_modules", "next", "package.json"))) return d;
  }
  return undefined;
}
const worktreeRoot = findWorktreeRoot(process.cwd());

// tsconfig.deploy.json 是 gitignore 的副本，平常由 deploy.ps1 建；新開的 worktree／新 clone 沒有，
// build 到 .next-test 會報 tsconfig not found → 沒有就先從 tsconfig.json 複製一份
if (distDir !== ".next" && !existsSync("tsconfig.deploy.json")) copyFileSync("tsconfig.json", "tsconfig.deploy.json");

const nextConfig: NextConfig = {
  // deploy.ps1 輪流 build 到 .next-a / .next-b（線上那槽照常服務），scripts/server.js 依
  // data/next-dist-dir.txt 決定用哪槽。平常（dev、手動 build、E2E）沒設這個變數，一律是 .next
  distDir,
  ...(worktreeRoot && { turbopack: { root: worktreeRoot }, outputFileTracingRoot: worktreeRoot }),
  // 部署 build 時 Next 會把 <distDir>/types 自動寫進 tsconfig 的 include：讓它改那份 gitignore
  // 的副本，不要弄髒 tsconfig.json（VS Code 也就不會去監看、鎖住那兩槽）
  // 部署／測試 build 不再跑 build 內建的型別檢查（2026-12-02）：它走 `typescript` 這個名字＝TS 6 別名，全專案要 87～99 秒
  // （部署總時間 53 秒 → 149 秒的主因，靜態頁產生只佔 12～15 秒）；同一份檢查 TS 7（@typescript/native）只要 6 秒。
  // 型別錯誤照樣擋在 pre-commit（全專案 tsc 7）跟 pr-check.ps1，只有 push 上來的程式碼才會部署。要加回去：拿掉 ignoreBuildErrors。
  typescript: distDir === ".next" ? undefined : { tsconfigPath: "tsconfig.deploy.json", ignoreBuildErrors: true },
  // React Compiler：自動 memoization，取代手寫 useMemo/useCallback（2026-10 升級加入）
  reactCompiler: true,
  experimental: {
    // React Compiler 用 Rust 版、直接在 Turbopack 裡跑（2026-11-30，Next 16.4 實驗功能）：不用再裝 babel-plugin-react-compiler，
    // 也不再佔用 Turbopack 跑 Babel／PostCSS 的 Node 子程序池（11-29 部署就是那個池子的 postcss 逾時連續失敗）。
    // 實測：編譯 22.6 → 19.9 秒（同時段前後各 build 一次）、頁面 load 前的 JS 一模一樣（首頁 203、/blog 176 KB）、E2E 208 個全過；
    // memo 區塊 775 → 804 個（Rust 版多記憶化幾處）。出問題就拿掉這行、把 babel-plugin-react-compiler 裝回 devDependencies
    turbopackRustReactCompiler: true,
    // CSS 直接內嵌進 HTML 的 <style>，不再用 <link>（2026-11-30，Next 16.4 實驗功能）：第一次來的訪客少一個擋住首屏的請求。
    // 實測（手機慢速網路：RTT 150ms、1.6Mbps、CPU 慢 4 倍，每頁 5 次取中位數）：首頁 FCP 1628 → 904ms、LCP 1944 → 1128ms，
    // /blog、/tools/jpy、/colophon 的 FCP 快 26～44%；回訪（CSS 已在快取）也沒變慢。代價：HTML 每頁多 57～75 KB（gzip 後；
    // 照 Next 的已知限制，第一次載入時 CSS 在 <style> 跟 RSC payload 各一份），站內換頁到預先產生的頁面時照舊用 <link>。
    // 量法跟數字在 kbs-site details.md「inlineCss」；真實訪客的 Web Vitals 變差就拿掉這行
    inlineCss: true,
    // 離線時站內換頁不丟錯、連上網路自動繼續（2026-11-30，Next 16.4 實驗功能）；畫面上的提示是 shared/layout/OfflineNotice.tsx。
    // 實測（Playwright 換頁途中斷網，開關前後各 4 種情境 × 3 次）：沒預先載入的頁面（/radar）原本整頁跳到 /offline.html 或 Chrome 錯誤頁、
    // 連上網路也回不來 → 開了之後停在原頁顯示「離線中」，網路一恢復自動換過去（6／6）；已預先載入的文章照樣直接打得開。代價：每頁 JS 多 1 KB。
    // 同一天也試了兩個、都沒留（數字在 kbs-site details.md「Next 16.4 實驗功能」）：
    //   sri：Turbopack 只幫一半的 <script> 加 integrity（各頁自己的 chunk 沒有），CSP 拿掉 'unsafe-inline' 照樣 62 個違規、React 接不起來
    //   turbopackModuleFragments：build 直接 panic（切 mermaid 的模組時 ModuleId not found）
    useOffline: true,
    // 頁面的 props／回傳值照路由檢查（2026-11-30，新技術第三輪）：預設的檢查放過 params 的 key 寫錯（[slug] 頁寫成 { id }），開了 tsc 就擋；
    // 也抓到 /reports 只呼叫 notFound() 被推成回傳 void。只影響型別檢查，build 出來的東西不變
    strictRouteTypes: true,
    // 對不到任何路由的網址用 app/global-not-found.tsx（2026-12-01 雙語版，待辦 A4）：中文 (zh)、英文 en 是兩個 root layout，
    // 沒有共同的 layout 可以包 404，官方文件（file-conventions/not-found.md）說這種情況要開這個
    globalNotFound: true,
    // 第三輪量過、沒留（數字在 kbs-site details.md「新技術第三輪」）：
    //   webVitalsAttribution：App Router 的 useReportWebVitals 直接用不含歸因的 web-vitals，開了 beacon 照樣沒有 attribution（只對 Pages Router 有效）；
    //     「是哪個元素造成的」改成 WebVitals.tsx 自己從 metric.entries 組選擇器
    //   cachedNavigations：「回到動態頁」「整頁打開後換走再換回」兩種情境，外殼／內容時間跟 RSC 請求數開關前後一樣（外殼本來就 20～40ms）
    //   turbopackCrossModuleConstants＋turbopackCjsTreeShaking：全部 chunk 只少 749 bytes（brotli 後 172），卻讓 20 個 chunk 換檔名
    //   typedEnv：只在 next dev 產生、而且 process.env 本來就有索引簽章，打錯字照樣不報錯
  },
  // 不送 x-powered-by: Next.js（2026-11-25 安全檢查：不必告訴別人用什麼框架、哪一版）
  poweredByHeader: false,
  // <Link href> 寫錯路徑（打錯字、頁面改名刪掉）在 tsc／build 就會報錯，不會上線才發現 404
  typedRoutes: true,
  // Cache Components（2026-11-25，TODO C13）：頁面＝build 時畫好的靜態外殼＋<Suspense> 串流補進來的即時資料；
  // 快取改用 "use cache"＋cacheLife，路由的 dynamic／revalidate／dynamicParams 設定不能再用。Next 17 會變預設
  cacheComponents: true,
  // 換頁時先預先載入下一頁的靜態外殼（官方要求跟 cacheComponents 一起明講）
  partialPrefetching: true,
  // next/image 優先給 AVIF（比 WebP 再小 20～30%），不支援的瀏覽器照舊拿 WebP
  // 尺寸清單縮短（TODO Q2）：預設 8＋8 個寬度，每張圖的 srcset 都帶 9 組完整網址（首頁 29 張圖光 <img> 就 40KB，HTML 跟 RSC 各一份）。
  // 這個網站最大的圖是作品卡（頁面寬的一半），手機 2x 約 800px、桌機 2x 約 1300px：4 個斷點夠用，也少產生一堆用不到的轉檔快取
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 828, 1080, 1920],
    imageSizes: [32, 64, 128, 256],
  },
  env: { BUILD_COMMIT_SHA: head.sha, BUILD_COMMIT_TIME: head.time, BUILD_COMMIT_COUNT: head.count, BUILD_FIRST_COMMIT_TIME: head.first, BUILD_FEAT_LOG: gitFeatLog(), SENTRY_ENVELOPE_URL: sentry?.envelopeUrl ?? "" },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      // 後台不收 Trusted Types 回報（2026-12-03，/admin 加速）：站長自己逛後台，每開一頁就為了 Next 載入 chunk 的 script.src 回報 5～10 次（實測：待辦頁 10 次、其他頁 5 次，
      // 每次一個 POST ＋ 伺服器寫一次 csp-reports.json），而且混進 /admin/ops 的違規統計、算不出訪客的真實情況。
      // 同一個 header 有多條規則時後面的蓋掉前面的（Next 文件 headers）：換成一條放行所有 script 的 report-only，不會有違規、也不會有回報；強制的 CSP 不受影響
      {
        source: "/admin/:path*",
        headers: [{ key: "Content-Security-Policy-Report-Only", value: "script-src * 'unsafe-inline' 'unsafe-eval' blob: data:" }],
      },
      // 高雄 YouBike「離我最近」（/tools/kaohsiung-transit-live，2026-12-06）：使用者按了按鈕才用定位，座標只在瀏覽器比對、不送伺服器。
      // 只有這一頁放行 geolocation=(self)（沒有它 getCurrentPosition 一律被擋），其他頁全關。後面的規則蓋掉前面的，所以整串寫出來
      {
        source: "/tools/kaohsiung-transit-live",
        headers: [{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" }],
      },
      // 直播畫面的塔台音量條（AtcMeter，網址 ?audio=1 才會用到）要讀「音訊輸入」：只有這一頁放行麥克風（只量音量，不錄音不上傳），全站其他頁仍然全關
      {
        source: "/radar/live",
        // connect-src 多放行 ws://localhost:*：音量條連 OBS 內建的 WebSocket 伺服器（localhost:4455）讀混音器音量，只有這一頁
        headers: [
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
          { key: "Content-Security-Policy", value: contentSecurityPolicy(process.env.NODE_ENV !== "production", " ws://localhost:* ws://127.0.0.1:*", true) },
          // 「彈出小視窗」（RadarPipButton）把這頁放進 iframe：只准同網域，別的網站照樣不能嵌入
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      // Service Worker 檔（public/sw.js，TODO B10）：瀏覽器本來就會自己檢查更新，但中間的 Cloudflare 預設會把 .js 快取起來，
      // 改了 sw.js 卻一直拿到舊的。要求每次都回源（不快取）
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "private, no-cache, max-age=0, must-revalidate" }],
      },
      // 自架的 Noto Serif JP 切片＋CSS（scripts/build-serif-webfont.mjs）：檔名都帶內容雜湊，內容不會變，快取一年。
      // 沒這條的話 public/ 的檔案 Next 預設送 max-age=0，每次換頁都要回來問
      {
        source: "/fonts/serif/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  // Markdown for Agents（features/seo/lib/markdown.ts）：AI 工具帶 `Accept: text/markdown`、或網址加 `.md`，
  // 就改回 app/md 產生的 Markdown 版。靜態設定、在 Next 內部比對，每個請求不用多跑任何程式。
  // 只列有 Markdown 版的頁面，不要寫成 /:path*（會把 /_next、/api 也一起轉走）
  async rewrites() {
    const acceptsMarkdown = [{ type: "header" as const, key: "accept", value: ".*text/markdown.*" }];
    // 英文版（2026-12-01 雙語版）：/en、/en/resume、/en/projects/:slug 也有 Markdown 版（/en/index.md、/en/resume.md、/en/projects/x.md）
    const pages = ["/", "/resume", "/now", "/uses", "/flights", "/hotels", "/travel", "/changelog", "/developers", "/blog", "/blog/:slug", "/blog/tags/:tag", "/projects/:slug", "/tools/:slug", "/en", "/en/resume", "/en/projects/:slug", "/en/blog", "/en/blog/:slug", "/en/now", "/en/uses", "/en/developers"];
    return {
      beforeFiles: [
        ...pages.map((source) => ({
          source,
          has: acceptsMarkdown,
          destination: source === "/" ? "/md" : `/md${source}`,
        })),
        { source: "/index.md", destination: "/md" },
        { source: "/:page(resume|now|uses|flights|hotels|travel|changelog|developers|blog).md", destination: "/md/:page" },
        { source: "/:section(blog|projects|tools)/:slug.md", destination: "/md/:section/:slug" },
        { source: "/blog/tags/:tag.md", destination: "/md/blog/tags/:tag" },
        { source: "/en/index.md", destination: "/md/en" },
        { source: "/en/resume.md", destination: "/md/en/resume" },
        { source: "/en/projects/:slug.md", destination: "/md/en/projects/:slug" },
        // 英文文章（2026-12-01，待辦 A5）
        { source: "/en/blog.md", destination: "/md/en/blog" },
        { source: "/en/:page(now|uses|developers).md", destination: "/md/en/:page" },
        { source: "/en/blog/:slug.md", destination: "/md/en/blog/:slug" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      {
        source: "/projects/yartix-ticketing",
        destination: "/projects/ticketing-system",
        permanent: true,
      },
      // 隱藏的作品（projects.ts 的 hidden＋hiddenRedirect）：舊網址轉到有提到它的頁面，不拿 404（TODO R1）
      ...hiddenProjectRedirects,
      // 有些瀏覽器／工具照舊慣例要 /site.webmanifest，本站的是 /manifest.webmanifest（app/manifest.ts）
      // Search Console 回報 /hire 404（2026-11-29 Google 發現，repo 從沒有這頁，應是外部連結）：找人／履歷的意思，轉到履歷
      { source: "/hire", destination: "/resume", permanent: true },
      { source: "/site.webmanifest", destination: "/manifest.webmanifest", permanent: true },
      // 雷達 CSV 下載頁的好記入口（2026-12-03，給 @nkust.edu.tw 的同學）：/nkust 轉到 /radar-data，那邊才有 Cloudflare Access 登入，登入完直接落在下載頁。不是永久轉址（目的地要登入）
      { source: "/nkust", destination: "/radar-data", permanent: false },
      // 小工具合併（2026-11-30）：舊網址轉到合併後那頁的指定分頁（Tabs 認得 #<分頁 key>）。
      // /tools/flight-time 要改參數名，另外寫在 app/tools/flight-time/route.ts
      // 猜錯的網址（2026-12-12 使用者實玩打到 404；站內沒有連過去，推測是瀏覽器補完或瀏覽工具猜的）
      { source: "/tools/baggage-rules", destination: "/tools/luggage-rules", permanent: true },
      // 機場頁的網址是機場代碼（/fuk），打城市名（/fukuoka）的轉到對應機場；東京有成田、羽田兩個，轉回總覽
      ...(
        [
          ["fukuoka", "fuk"],
          ["osaka", "kix"],
          ["nagoya", "ngo"],
          ["sapporo", "cts"],
          ["okinawa", "oka"],
          ["naha", "oka"],
          ["tokyo", ""],
        ] as const
      ).flatMap(([city, code]) =>
        ["", "/en"].map((p) => ({ source: `${p}/tools/airport-to-city/${city}`, destination: `${p}/tools/airport-to-city${code ? `/${code}` : ""}`, permanent: true })),
      ),
      { source: "/tools/user-agent", destination: "/tools/ai-crawlers#ua", permanent: true },
      { source: "/tools/kanji-n5", destination: "/tools/kanji-jp#n5", permanent: true },
      { source: "/tools/tailwind-v4-vars", destination: "/tools/csp#tailwind-v4-vars", permanent: true },
      { source: "/en/tools/tailwind-v4-vars", destination: "/en/tools/csp#tailwind-v4-vars", permanent: true },
      { source: "/tools/ps1-encoding", destination: "/tools/csp#ps1-encoding", permanent: true },
      { source: "/en/tools/ps1-encoding", destination: "/en/tools/csp#ps1-encoding", permanent: true },
      { source: "/tools/task-xml", destination: "/tools/csp#task-xml", permanent: true },
      { source: "/en/tools/task-xml", destination: "/en/tools/csp#task-xml", permanent: true },
      { source: "/tools/tunnel-config", destination: "/tools/csp#tunnel-config", permanent: true },
      { source: "/en/tools/tunnel-config", destination: "/en/tools/csp#tunnel-config", permanent: true },
      { source: "/tools/cron", destination: "/tools/timestamp#cron", permanent: true },
      { source: "/en/tools/cron", destination: "/en/tools/timestamp#cron", permanent: true },
      { source: "/tools/encode", destination: "/tools/timestamp#encode", permanent: true },
      { source: "/en/tools/encode", destination: "/en/tools/timestamp#encode", permanent: true },
      { source: "/tools/squawk", destination: "/tools/metar#squawk", permanent: true },
      { source: "/en/tools/squawk", destination: "/en/tools/metar#squawk", permanent: true },
      { source: "/tools/yen-card", destination: "/tools/jpy#card", permanent: true },
      { source: "/en/tools/yen-card", destination: "/en/tools/jpy#card", permanent: true },
      { source: "/tools/era", destination: "/tools/area#era", permanent: true },
      { source: "/en/tools/era", destination: "/en/tools/area#era", permanent: true },
      { source: "/tools/romaji", destination: "/tools/kanji-jp#romaji", permanent: true },
      { source: "/en/tools/romaji", destination: "/en/tools/kanji-jp#romaji", permanent: true },
      // 色彩對比度檢查（0 瀏覽）移除，舊網址回工具總覽
      { source: "/tools/contrast", destination: "/tools", permanent: true },
      { source: "/en/tools/contrast", destination: "/en#home-tools", permanent: true },
      { source: "/tools/tax-free", destination: "/tools/japan-tax#refund", permanent: true },
      { source: "/en/tools/tax-free", destination: "/en/tools/japan-tax#refund", permanent: true },
      { source: "/ja/tools/tax-free", destination: "/ja/tools/japan-tax#refund", permanent: true },
      // 小工具整理（2026-12-10，站長：「幫我整理 tools，能合併就合併」）：網址合併，舊網址 308、帶查詢參數與 hash 的分頁。清單合併（網址不變）不在這裡，見 tool-registry.ts 的 TOOL_CHILD_PAGES
      // 架站電費併進顯存計算機的 #power 分頁（中英都有）
      { source: "/tools/power-cost", destination: "/tools/vram#power", permanent: true },
      { source: "/en/tools/power-cost", destination: "/en/tools/vram#power", permanent: true },
      { source: "/tools/power-cost.md", destination: "/tools/vram.md", permanent: true },
      // 福岡一日遊併進日本城市間交通的 #fukuoka 分頁：只轉中文，英文一日遊頁（/en/tools/fukuoka-day-trips）先留著，因為城市間交通還沒有英文版
      { source: "/tools/fukuoka-day-trips", destination: "/tools/japan-intercity#fukuoka", permanent: true },
      { source: "/tools/fukuoka-day-trips.md", destination: "/tools/japan-intercity.md", permanent: true },
      // 三個主題頁拆掉，轉到 /tools 對應那一組的錨點（組 id 見 tool-registry.ts 的 TOOL_GROUPS；日文版從來沒有主題頁）
      { source: "/tools/air-tools", destination: "/tools#g-air", permanent: true },
      { source: "/en/tools/air-tools", destination: "/en/tools#g-air", permanent: true },
      { source: "/tools/japan-guide", destination: "/tools#g-jp-trip", permanent: true },
      { source: "/en/tools/japan-guide", destination: "/en/tools#g-jp-trip", permanent: true },
      { source: "/tools/open-data", destination: "/tools#g-data", permanent: true },
      { source: "/en/tools/open-data", destination: "/en/tools#g-data", permanent: true },
      // 部落格 45 個 tag 收成 11 個主題（2026-11-29，features/blog/lib/blog-topics.ts）：舊 tag 頁轉到併進去的主題，Markdown 版也一樣
      ...Object.entries(LEGACY_TAG_REDIRECTS).flatMap(([from, to]) => [
        { source: `/blog/tags/${from}`, destination: `/blog/tags/${to}`, permanent: true },
        { source: `/blog/tags/${from}.md`, destination: `/blog/tags/${to}.md`, permanent: true },
      ]),
      // 404 紀錄裡有人手打的（2026-12-02 後台 404 統計）：聯絡在首頁的區塊裡（/en/tools 2026-12-03 包 B 起是真的頁面，轉址拿掉）
      // 2026-12-07 首頁改版第二批：/projects（全部作品）、/about（完整自介）、/en/projects、/en/about 都是真的頁面了，轉址拿掉；
      // 舊的 /#portfolio、/#about 錨點仍然有效（首頁留著精選作品、精簡自介兩個區塊，id 沒變）
      { source: "/contact", destination: "/#contact", permanent: false },
      { source: "/en/contact", destination: "/en#contact", permanent: false },
    ];
  },
};

export default nextConfig;
