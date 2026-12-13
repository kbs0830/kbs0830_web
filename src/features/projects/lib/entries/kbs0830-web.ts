// 作品「kbs0830-web」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
import type { Route } from "next";
import type { Project } from "../projects.ts";

export default {
  // 數字全部有出處：kbs-ops 技能（部署／監控／備份）、後台完成紀錄（/admin/done）、git log。改這裡之前先確認還是真的
  slug: "kbs0830-web",
  thumb: "/image/projects/icons/kbs0830-web.jpg",
  icon: "🌐",
  title: "kbs0830.com: This Site",
  titleJa: "本サイト",
  titleZh: "個人網站（本站）",
  description:
    "This site, self-hosted on a home desktop and exposed through Cloudflare Tunnel. Push-to-deploy with dual-slot builds and automatic rollback, a watchdog that restarts failed services and sends email alerts, and daily encrypted off-site backups.",
  descriptionZh:
    "就是你正在看的這個網站：不租雲端主機，跑在自己的桌機上，經 Cloudflare Tunnel 對外。push 即部署、健檢失敗自動退回，watchdog 每 5 分鐘巡檢並寄信告警，每日加密異地備份。",
  tags: ["Next.js", "React", "TypeScript", "Cloudflare", "GitHub Actions", "PowerShell"],
  github: "https://github.com/kbs0830/kbs0830_web",
  highlight: "Zero-downtime deploys: the new build only takes traffic after its health check, with automatic rollback",
  highlightZh: "部署不停站：新版開好、健檢過才切換，沒過自動退回",
  status: "完成",
  period: { zh: "2026/06 起", en: "Since June 2026" }, // git 第一個 commit 2026-06-17
  // 2026-12-08 擴寫成完整案例研究：文中各段的 links 已經連到細節文章，這裡只留最能「講一整個故事」的幾篇
  relatedPosts: [
    "zero-downtime-deploy-front-door",
    "deploy-from-clean-worktree",
    "turbopack-cache-poisoned-deploy",
    "task-scheduler-72-hours",
    "tunnel-down-four-days",
    "nextjs-cache-components-traps",
    "multiple-ai-sessions-one-folder",
  ],
  // 2026-11-25 圖：正式站首頁截圖
  image: "/image/projects/cover/kbs0830-web-hero-live.webp",
  imageDark: "/image/projects/cover/kbs0830-web-left-dark.webp",
  isPersonal: true,
  live: { href: "/colophon", label: "看架構圖（即時數字）· Colophon" },
  detail: {
    // 2026-12-08 擴寫（使用者：「可以拿去當一個大專案，解釋很久的，流程圖、架構圖、部署流程圖我都需要」）。
    // 每張圖都對應 repo 裡真的程式：scripts/server.js（前門）、scripts/deploy.ps1、scripts/test-server.js、scripts/watchdog.ps1、
    // scripts/backup.ps1／restore-drill.ps1、.github/workflows/uptime.yml、src/shared/server/live-cache.ts、src/features/stats/。
    // 數字出處：logs/deploy.log（2026-12-02～12-08 的部署）、data/uptime.log（watchdog 可用率紀錄）、logs/backup.log、
    // `playwright test --list`、`vitest run`、2026-12-08 用 Playwright 量正式站的 JS、部落格文章裡的實測。改之前先確認還是真的。
    // ⚠️ 不寫：雷達位置、區網 IP、私人信箱、金鑰與 token 放哪、備份 repo 名稱與路徑、後台門禁怎麼判斷
    caseStudy: {
      problem:
        "想要一個能展示作品、本身也算是作品的個人網站，但不想付雲端主機的月費；家用網路又封鎖了對外的 80／443 port。只有一個人維運，所以部署、監控、備份都必須自動化：壞了要自己救回來，救不回來要通知我。網站後來越長越大——工具頁、即時交通與天氣資料、自家雷達、站長後台、本地 AI 問答——而且正式站、CI、好幾個開發中的測試站全都擠在同一台桌機上。問題從「怎麼把網站放上網」變成「一台機器、一個人，怎麼讓網站一天部署幾十次還不停站、開發的負載不拖垮訪客、出事時一定有人知道」。",
      role: "一個人負責全部：需求、設計、前後端、部署與監控腳本、文章。開發時搭配多個 AI 工具分工（見下面的「開發流程」），我負責拆工作、驗收與上線。",
      decisions: [
        {
          what: "用 Cloudflare Tunnel 從家裡的桌機往外連，不開任何 port",
          why: "cloudflared 從桌機主動連到 Cloudflare，不需要固定 IP、不用在路由器開 port；HTTPS、DNS、快取、擋惡意流量都交給 Cloudflare。踩過的坑：有一次重開機後 cloudflared 服務顯示「執行中」、本機檢查也正常，網站卻對外斷了 4 天——服務的啟動指令少帶了 tunnel run。從那之後監控一定要「從外面打一次」，不能只看本機。",
        },
        {
          what: "server.js 當「前門」，Next.js 跑在底下的子行程：新版開好、健檢過才切過去",
          why: "對外的 port 永遠是同一個 process 在聽。部署時新版在旁邊開好，打過首頁和它引用的 JS、預熱完，才把新請求送過去；舊版做完手上的請求再關。以前是「停掉 → 換資料夾 → 再啟動」，每次停 3.5～4.7 秒，一天部署 30～47 次就是每天兩三分鐘打不開。這個做法連 Cloudflare Tunnel 跟排程工作的設定都不用改。",
        },
        {
          what: "兩個 build 資料夾輪流用，而不是「build 好再改名」",
          why: "最常見的原子部署是 build 到暫存資料夾、好了再改名換上去。在 Windows 上第一次跑就 Access denied：開著的 VS Code 的 TypeScript 服務鎖住了 build 資料夾裡的型別檔。改成 .next-a／.next-b 兩槽輪流用、一個指標檔記哪一槽在線上，完全不搬資料夾；build 失敗也只是那一槽沒換上去，線上不受影響。",
        },
        {
          what: "只 build 已經 push 的程式碼（乾淨副本 .live）",
          why: "正式站資料夾同時也是好幾個 AI session 的工作區。以前直接在這裡 build，別人改到一半、沒 commit 的檔案也被一起 build——失敗還好，build 得過的話更糟：上線了、git 裡卻沒有。改成每次在 git worktree .live 裡 checkout origin/main 再 build，資料、log、套件照舊共用原本那份，排程工作一行都不用改。",
        },
        {
          what: "Next.js 16 Cache Components：靜態外殼＋串流即時資料",
          why: "文章、作品頁完全靜態，由 Cloudflare 直接回；即時資料的頁面先送 build 時畫好的外殼，數字再串流補上，訪客不用等最慢的那個 API。這套的坑都是「不會報錯」的：同步讀檔的 API 沒先等 connection() 就在 build 時凍住、不存在的網址回 200、失敗時回的 null 被快取起來。",
        },
        {
          what: "外部 API 一律由伺服器去抓、存在記憶體",
          why: "訪客的瀏覽器不直接連第三方：不用放寬 Content-Security-Policy，也不會把訪客的 IP 交給別人。快取過期才重抓、同一時間只抓一次，對方掛了就繼續給上次成功的資料。交通部 TDX 的額度全站共用，新功能上線前先算用量；抓的頻率也刻意放慢，不要像在攻擊對方。",
        },
        {
          what: "訪客統計自己做，而且分成「造訪」與「未過濾流量」兩本帳",
          why: "不用第三方分析服務、不存 IP、不用 cookie，只存分類後的次數。只算「真的執行了 JS 的瀏覽器」才擋得掉偽裝成瀏覽器的掃描器；但這樣又數不到 AI 爬蟲，所以前門另外對每個請求計數。日報、週報、月報都從同一份資料產生。",
        },
        {
          what: "監控分三層，越外層越不依賴這台桌機",
          why: "第一層是前門自己：子行程掛了原地重開，幾秒內恢復。第二層是 watchdog，每 5 分鐘巡檢、自動重啟、寄信。第三層是 GitHub 的雲端機器，每 10 分鐘從外面打一次網站——停電或整台當機時，桌機上的監控會跟著一起停，只剩這層知道。",
        },
        {
          what: "開發的負載要排隊、要讓路給正式站",
          why: "只有一台桌機：正式站、CI、好幾個測試站一起搶 CPU。曾經 7 台測試站同時 build＋跑 E2E，部署的「產生靜態頁」從 7.6 秒拖到 111 秒；另一次正式站首頁 10 秒沒回應、掛了約 18 分鐘。現在正式站用「高於正常」的 CPU 優先順序、測試站用「低於正常」，build 一次一台、E2E 名額照 CPU 算，部署中一律讓路。",
        },
      ],
      tradeoffs: [
        "整個網站跑在一台桌機上，停電或斷網時就會停站；已經有自動重啟、外部監控跟開機通知，但沒有第二台機器能接手",
        "沒有用雲端平台的現成功能，部署、備份、監控都要自己寫腳本、自己維護；這些腳本本身也要測（例如部署腳本有 -TestRollback，故意讓健檢失敗、確認真的會退回）",
        "前門多一層代理：每個請求多約 1～2.6 毫秒，前門本身也變成單點。所以留了退路：一個旗標檔就退回以前的單一 process 模式；部署腳本找不到前門時自動改用「重啟換槽」，只是會停幾秒",
        "套件有更新的那次部署還是會停站：Windows 會鎖住執行中 process 載入的原生模組（.node 檔），安裝前一定要先停站，不然會裝壞",
        "E2E 不再每次 push 自動跑：只有一台 CI 機器，整套 E2E 會讓部署排在後面等。改成「工人只跑改到的、合併前跑整套、每晚對正式站全掃」，代價是單一 push 不保證跑過完整 E2E",
        "部署後要清 Cloudflare 的頁面快取，清完第一個訪客一定要回桌機拿（約 0.9 秒，命中快取約 0.46 秒），所以部署完再花一點 CPU 在背景把每頁打一次",
      ],
      results: [
        "部署不停站：2026-12-02～12-08 的 54 次部署，53 次成功，其中 52 次由前門無縫切換、1 次前門不能用而自動改用重啟換槽；唯一失敗的那次卡在型別檢查，線上完全沒動",
        "改前每次部署停 3.5～4.7 秒、一天 30～47 次 → 改後 0 秒。切換時壓測 7,124 個請求 0 失敗；前門多出來的延遲首頁 p50 約 1.35 毫秒",
        "一次部署從開始到完成中位數 85 秒（最近 52 次，57～190 秒），其中 build＋型別檢查中位數 64 秒；這段時間線上照常服務",
        "可用率：watchdog 每 5 分鐘記一筆，2026-11-21～12-08 共 4,799 筆，本機與外網都是 99.90%（各 5 筆失敗，約 25 分鐘）",
        "1,948 項單元測試（210 個檔）、1,004 項 Playwright E2E（87 支，含 axe 無障礙、CSP、320px 不能左右滑）",
        "每日加密異地備份；2026-11-23 第一次還原演練通過（從 GitHub 重新下載、解密，21 個檔案跟本機備份逐檔相同），之後每 90 天自動再演練一次",
      ],
    },
    intro:
      "這個網站本身。沒有租雲端主機，跑在家裡的桌機（i7-12700 + RTX 3070）上；家用網路封鎖了對外的 80／443 port，所以用 Cloudflare Tunnel 從桌機往外連。網頁之外，重點是「一個人維運」需要的自動化：部署、監控、告警、備份都不需要人守在旁邊。下面 7 張圖依序是整體架構、一個請求怎麼被回應、push 之後的部署流程、平常怎麼開發、出事時怎麼被發現、桌機掛掉時的備援，以及訪客統計的資料怎麼流——每張圖都對應 repo 裡真的腳本。",
    architectureCaption:
      "實線是請求與資料的方向，虛線是只在特定時候才發生的（部署時才開的另一槽、watchdog 的巡檢、雲端監控、部署後同步到雲端的備援備份）。Cloudflare 快取得到的頁面根本不會回到桌機；回到桌機的請求全部先經過前門，由前門轉給「上線中的那一槽」。",
    sections: [
      {
        heading: "架構",
        headingEn: "Architecture",
        body: [
          "訪客 → Cloudflare（DNS、HTTPS、WAF、靜態頁快取）→ Cloudflare Tunnel → 桌機上的前門 scripts/server.js（port 3000）→ 上線中那一槽的 Next.js 16 子行程",
          "前門是自己寫的 Node.js server：請求 log、未過濾流量、404 統計、回應時間、維修模式、自家雷達的輪詢都在這一層，只有一個 process 寫這些檔案，換槽也不會中斷。Next 子行程只聽本機的隨機 port，跟前門之間的 IPC 一斷就自己結束——以前發生過「外層 process 被停了、子行程還佔著 port」導致全站白畫面，這個設計就是為了不讓它再發生",
          "開機由 Windows 工作排程器啟動，不用登入。踩過的坑：網站每 3 天準時掛一次，比對記憶體 log 排除了 memory leak，最後查到是工作排程器預設「執行超過 72 小時就強制停止」",
          "資料不需要資料庫伺服器：即時數字、統計是 data/ 底下的 JSON 檔，站長後台的待辦與紀錄是 SQLite（Node 內建的 node:sqlite，不用裝套件）。程式在乾淨副本 .live 裡，資料、log、設定檔留在正式站資料夾，部署換程式不會動到資料",
          "本地 AI 問答跑在同一台桌機的 Ollama（小型 Gemma 模型＋embedding 做語意搜尋），問題不會送到外部的 AI 服務",
          "首頁四個區塊都是 Server Component，只有打字效果、3D 背景、作品篩選這類小互動才送 JavaScript 到瀏覽器；Hero 的 3D 背景用 Three.js + React Three Fiber，只在桌機寬度載入，手機完全不下載",
        ],
        links: [{ href: "/blog/task-scheduler-72-hours" as Route, label: "網站每 72 小時準時掛掉 →" }],
      },
      {
        heading: "請求與渲染",
        headingEn: "Rendering",
        diagram: {
          title: "一個請求怎麼被回應",
          caption:
            "由上往下讀：先看 Cloudflare 有沒有快取，再看這條路由在 build 時被標成哪一種。即時頁不會等資料：外殼先送出去，資料從 live-cache 拿到後再串流補進來。虛線是部署時才發生的事：清快取、再預熱。對應的程式：Next.js 16 Cache Components、src/shared/server/live-cache.ts、scripts/cloudflare-config.ps1。",
          chart: `flowchart TD
  A["請求進來"] --> B{{"Cloudflare<br/>有快取嗎？"}}
  B -->|"有：靜態頁"| C["邊緣直接回<br/>不經過桌機"]
  B -->|"沒有"| D["Tunnel → 前門<br/>→ Next.js"]
  D --> E{{"這條路由<br/>build 時標成？"}}
  E -->|"靜態"| F["build 時畫好的<br/>HTML"]
  E -->|"API"| N["每次即時算"]
  E -->|"外殼＋串流"| G["先送靜態外殼<br/>＋Suspense 載入框"]
  G --> H["await connection()<br/>之後才讀資料"]
  H --> I{{"live-cache<br/>還新鮮？"}}
  I -->|"是"| J["記憶體裡的資料"]
  I -->|"過期"| K["抓外部 API<br/>同時只抓一次"]
  K -->|"失敗"| L["給上次成功的<br/>標成舊資料"]
  J --> M["數字串流<br/>補進外殼"]
  K -->|"成功"| M
  L --> M
  P["部署切到新版"] -.-> Q["清頁面快取<br/>保留 /_next/static"]
  Q -.-> R["照 sitemap<br/>背景預熱"]`,
        },
        body: [
          "每條路由在 build 輸出都標得出類型：○ 完全靜態（文章、作品頁）、◐ 靜態外殼＋串流（雷達這類即時頁）、ƒ 每次即時（API）。即時 API 一定要是 ƒ——部署前看一眼 build 輸出，就知道有沒有東西被凍住",
          "即時頁照同一個模式寫：外殼＋<Suspense>，內容元件第一行 await connection()，現在時間要在那之後才讀。為什麼這麼囉嗦：同步讀檔的 API 沒先等 connection()，build 時跑一次結果就被凍住，之後數字永遠不變、也不會報錯；不存在的網址會回 200；快取函式裡失敗回 null 會被快取起來——所以現在失敗一律丟例外",
          "外部 API（交通部 TDX、天氣、匯率、空氣品質、機場看板）走自己寫的 live-cache：存在伺服器記憶體、過期才重抓、同一時間只抓一次，對方掛了就給上次成功的資料。踩過的坑：頁面跟 API route 是分開打包的，各自 import 會各有一份快取，同一筆資料抓兩次、吃兩倍的共用額度；後來掛到 globalThis 讓兩邊共用同一張表",
          "Cloudflare 照 Next.js 送的 Cache-Control 快取：靜態頁存在邊緣，/api/、/stats、給 AI 讀的 Markdown 版不快取。部署後清掉頁面快取，但保留 /_next/static：還拿著舊版 HTML 的訪客，要的是舊版的 JS 檔，那些檔案還在邊緣；邊緣沒有的，前門也會從上一槽的資料夾補給它",
          "清完快取，第一個訪客一定要回桌機拿（約 0.9 秒，命中快取約 0.46 秒），所以部署完在背景照 sitemap 每頁打一次預熱；新版在切換之前也先在本機預熱一輪（實際紀錄：790 頁約 9 秒），訪客不會碰到冷的新版",
        ],
        links: [{ href: "/blog/nextjs-cache-components-traps" as Route, label: "Cache Components 三個不會報錯的坑 →" }],
      },
      {
        heading: "部署",
        headingEn: "Deploy",
        diagram: {
          title: "CI/CD 部署流程",
          caption:
            "從 push 到上線全自動，平常 1～3 分鐘。六角形是判斷點。每一個「失敗」都會走到「中止」——那時新版還沒接到任何請求，線上照舊是上一版；唯一會在切換之後才發現的問題（部署健檢沒過），走 rollback 瞬間切回還開著的舊版。對應的程式：.github/workflows/deploy.yml → scripts/deploy.ps1、scripts/frontdoor-ctl.js。",
          chart: `flowchart TD
  P["git push 到 main"] --> GA{{"只改了 *.md<br/>.claude/ docs/？"}}
  GA -->|"是"| SK["不部署"]
  GA -->|"否"| R["self-hosted runner<br/>一次只跑一個<br/>寫部署鎖"]
  R --> LV[".live 乾淨副本<br/>checkout origin/main"]
  LV --> I{{"lockfile<br/>有變嗎？"}}
  I -->|"有"| IN["停站<br/>pnpm install"]
  I -->|"沒有"| RD["Mermaid 圖<br/>畫成 SVG"]
  IN --> RD
  RD --> B["build 到<br/>沒上線的槽"]
  B -->|"失敗"| BC["清這槽快取<br/>重 build 一次"]
  BC -->|"還是失敗"| FAIL["中止，線上沒動<br/>寄失敗信"]
  BC -->|"成功"| TS
  B -->|"成功"| TS["型別檢查<br/>TypeScript 7"]
  TS -->|"失敗"| FAIL
  TS -->|"通過"| AC["前門 activate<br/>開好 → 健檢<br/>→ 預熱 → 切換"]
  AC -->|"新版健檢沒過"| FAIL
  AC -->|"前門不能用"| RST["退路：重啟換槽<br/>停幾秒"]
  AC -->|"切換成功"| CC["清 Cloudflare<br/>頁面快取"]
  RST --> CC
  CC --> VD{{"部署健檢<br/>首頁＋JS"}}
  VD -->|"沒過"| RB["rollback<br/>瞬間切回、寄信"]
  VD -->|"通過"| CM["commit<br/>舊版做完再關"]
  CM --> FD{{"前門程式<br/>有改？"}}
  FD -->|"有"| RS["重啟前門<br/>再健檢"]
  FD -->|"沒有"| AF["背景：預熱<br/>320px 檢查<br/>通知搜尋引擎<br/>同步備援備份"]
  RS --> AF
  AF --> GEN["產生檔自動 commit<br/>skip ci"]`,
        },
        body: [
          "push 到 main → GitHub Actions 的 self-hosted runner（就在同一台桌機）→ scripts/deploy.ps1。手動部署也呼叫同一支，兩邊不會慢慢長歪。只改 *.md、.claude/、docs/ 的 push 不部署；同時只跑一個部署，排隊的只留最新一個——腳本一開始就抓 origin/main，最新那次一定包含前面所有 commit",
          "套件有沒有變，比的是「lockfile 的雜湊」跟「上次成功安裝時記下的雜湊」，不是 pull 前後有沒有變——曾經 pull 回報已是最新，舊判斷就跳過安裝、build 失敗。要安裝的話必須先停站：Windows 會鎖住執行中 process 載入的原生模組，直接裝會 EPERM，或裝出新舊混雜的 node_modules",
          "build 到沒上線的那一槽，線上照常服務。為了變快保留了 Turbopack 的編譯快取，結果有一次桌機滿載、postcss 子程序逾時，快取壞掉，之後連續 9 次部署都在同一個錯誤失敗——失敗不換槽，每次都讀到同一份壞快取。現在 build 失敗會先清掉這一槽的快取、從頭再 build 一次",
          "型別檢查不用 next build 內建的（走 TypeScript 6，要 88 秒），改在 build 之後用 TypeScript 7 原生版跑，約 6 秒；有人繞過 commit 前的檢查也上不了線。2026-12-08 唯一一次失敗的部署就是在這一步擋下來的",
          "切換交給前門：新版開好 → 健檢（首頁 200、首頁引用的 JS 檔 200）→ 預熱 → 才把新請求送過去。部署腳本再做一次健檢：沒過就 rollback，瞬間切回還開著的舊版、清快取、寄信；過了就 commit，舊版等手上的請求跑完（最多 60 秒）再關。部署腳本中途當掉沒有下指令的話，前門 15 分鐘後自己 commit，不會兩版一直同時開著吃記憶體",
          "前門自己的程式有改就重啟前門：部署只換 Next 那一槽，前門是長駐的 process，不重啟就一直跑舊的——曾經有一個安全修正推上去 33 分鐘都沒生效，就是這個原因。現在前門開機時記下自己載入了哪些檔案、雜湊是多少，部署時比對磁碟，有變才重啟",
          "成功之後在背景做：照 sitemap 預熱邊緣快取、對正式站跑一輪 320px 溢出檢查、網站內容有變就通知 IndexNow 並重新提交 sitemap、檢查 Cloudflare 設定有沒有被改掉、把靜態頁同步到雲端的備援備份（最多每 6 小時一次，見下面「斷線備援」）；架構圖 SVG、履歷 PDF 有變就自動 commit，訊息帶 [skip ci]，不會再觸發一次部署",
          "失敗信附上這次部署的 log 尾巴，收信就看得到卡在哪；之後第一次成功的部署寄一封「已恢復」",
        ],
        links: [
          { href: "/blog/zero-downtime-deploy-front-door" as Route, label: "部署不用再停站：前門的做法與壓測 →" },
          { href: "/blog/vscode-locks-next" as Route, label: "為什麼是兩槽輪流，而不是改名 →" },
          { href: "/blog/deploy-from-clean-worktree" as Route, label: "改在乾淨副本裡 build →" },
          { href: "/blog/turbopack-cache-poisoned-deploy" as Route, label: "壞掉的快取讓部署連續失敗 9 次 →" },
        ],
      },
      {
        heading: "開發流程",
        headingEn: "Development workflow",
        diagram: {
          title: "開發流程：從需求到上線",
          caption:
            "每件事一個 worktree、一個 session，檔案不重疊。最花資源的兩步——build 與 E2E——都要排隊拿名額，部署永遠優先。工人只跑跟自己改動有關的測試，整套留給總機合併時跑一次。對應的程式：git worktree、scripts/test-server.js（測試站與排隊）。",
          chart: `flowchart TD
  U["站長提出需求"] --> M["總機 session<br/>拆工作、派工"]
  M --> W["工人 session<br/>Claude Code<br/>一件事一個 worktree"]
  M -.->|"機械小改"| CP["Copilot CLI<br/>只改 worktree"]
  M -.->|"第二意見"| GM["Gemini<br/>審 diff、看截圖"]
  W --> TS["test-server.js<br/>port 3200～3299<br/>暫存 data／logs"]
  TS --> Q{{"build／E2E<br/>名額"}}
  Q -->|"部署中或額滿"| WT["排隊<br/>部署優先"]
  WT --> Q
  Q -->|"輪到了"| E["e2e --changed<br/>只跑相關 spec"]
  E --> C["commit 前<br/>oxlint → ESLint<br/>＋全專案 tsc"]
  CP --> C
  C --> MG["總機合併<br/>跑整套 E2E"]
  GM -.-> MG
  MG --> PU["git push<br/>origin HEAD:main"]
  PU --> DP["觸發部署<br/>（上一張圖）"]
  NS["每晚 03:00～06:00<br/>正式站全站掃描"] -.->|"有問題寄信"| M`,
        },
        body: [
          "寫程式一律在 git worktree：正式站資料夾裡被 git 追蹤的檔案，用編輯工具改會被擋下；只有 push 的程式碼會上線。為什麼這麼嚴：好幾個 session 都在同一個資料夾改的時候，發生過 commit 夾帶別人的檔案、部署明明沒有新 commit 卻 build 失敗",
          "AI 分工：一個「總機」session 接需求、拆工作，派給工人 session（Claude Code），驗收後合併、推上線；逐處改字、改測試斷言這類機械小改動交給 GitHub Copilot CLI，只開讀寫檔的工具、限定在 worktree 裡；Gemini 當第二意見——合併前分段審 diff、看改前改後的截圖，只讀不改。誰做到哪、測試排到第幾，在後台 /admin/workers 用手機就看得到",
          "驗證不碰正式站：scripts/test-server.js 自動挑 3200～3299 的空 port、build 到自己的資料夾、data 與 logs 用暫存資料夾，預設 2 小時後自己關。port 3000 是正式站、3100 留給 CI。以前大家各自手動 build＋起站，port 跟 build 資料夾撞在一起，還有測試站被丟到背景後開了一個多小時沒人關",
          "排隊：build 同時只跑 1 台；E2E 名額照 CPU 算（20 執行緒的桌機＝3 台），輪到時再量一次負載，CPU 太忙就再等一輪；有部署在跑就不開始新的。卡住的 E2E（底下的 Playwright 早就不在了卻一直佔名額）會被自動放行",
          "只跑改到的：工人跑 e2e --changed（照對照表挑相關的 spec＋smoke），掃整份 sitemap 的三支測試平常只抽樣；整套約 1,000 項留給總機合併後跑。每個工人都跑整套的話，全部會卡在排隊",
          "防呆：commit 前 lint-staged（oxlint → ESLint）＋全專案型別檢查；危險操作（手動砍 node、碰 CI 的 port、建立維修旗標）由 Claude Code 的 hook 擋下；session 結束時，有沒 push 的 commit、或在正式站資料夾留下沒 commit 的檔案，也會被擋",
          "每晚 03:00～06:00 對正式站每一頁完整掃一次（CSP、無障礙、320px 寬不能左右滑），白天抽樣漏掉的晚上補，有問題寄信",
        ],
        links: [
          { href: "/blog/multiple-ai-sessions-one-folder" as Route, label: "好幾個 AI session 擠同一個資料夾的後果 →" },
          { href: "/blog/e2e-faster-sampling-nightly-full" as Route, label: "E2E 只跑改到的、每晚全掃 →" },
        ],
      },
      {
        heading: "維運",
        headingEn: "Operations",
        diagram: {
          title: "監控與告警",
          caption:
            "watchdog 是一輪依序檢查的腳本：先看本機、本機正常才看外網，接著是其他檢查、每日備份和每 90 天的還原演練（都是「到期了才真的跑」）。所有告警都經過同一個寄信函式，同一件事在冷卻時間內只寄一封。標 ① 的前門與標 ③ 的 GitHub 雲端監控，是 watchdog 之外的另外兩層。對應的程式：scripts/watchdog.ps1（每 5 分鐘一輪）、backup.ps1、restore-drill.ps1、.github/workflows/uptime.yml。",
          chart: `flowchart TD
  FD["① 前門<br/>子行程掛了<br/>原地重開"]
  T["② 工作排程器<br/>每 5 分鐘跑 watchdog"] --> H{{"localhost 健檢<br/>首頁＋JS"}}
  FD -.->|"前門整個掛了"| H
  H -->|"失敗"| RS["重啟網站"]
  RS --> M1["寄信：已恢復<br/>或救不回來"]
  H -->|"正常"| E{{"經 Cloudflare<br/>打首頁＋/api/"}}
  E -->|"連兩輪失敗"| M2["寄信：疑似<br/>Tunnel 斷線"]
  E --> O["其他檢查<br/>runner · 前門版本<br/>沒上線的 push<br/>伺服器錯誤<br/>硬體 · 雷達"]
  O -->|"超過門檻"| M3["各自的告警信"]
  O --> BK{{"超過 24 小時<br/>沒備份？"}}
  BK -->|"是"| B1["另一顆硬碟 30 份<br/>＋AES-256 加密<br/>推到 GitHub"]
  BK --> DR{{"超過 90 天<br/>沒演練？"}}
  DR -->|"是"| B2["從 GitHub 下載<br/>解密、逐檔比對<br/>SHA256"]
  M1 --> CD["寄信函式<br/>冷卻時間內<br/>同一件事只寄一封"]
  M2 --> CD
  M3 --> CD
  B2 -->|"結果"| CD
  GH["③ GitHub 雲端<br/>每 10 分鐘從外面打<br/>連 3 次失敗"] --> IS["開 issue＋寄信<br/>恢復自動關"]`,
        },
        body: [
          "watchdog 每 5 分鐘：先打 localhost 的首頁和它引用的 JS 檔（跟部署健檢同一份檢查）；不正常就重啟網站，救回來寄一封「曾無回應，已恢復」，救不回來寄「網站掛了」",
          "本機正常才從外網經 Cloudflare 打一次，連續兩輪都失敗才寄信——曾經 Tunnel 只是慢了一分鐘，一輪失敗就寄了「掛了」＋「恢復」兩封。還要多打一次一定不快取的 /api/：首頁跟 JS 都是 Cloudflare 快取回的，Tunnel 斷了也照樣 200，只看首頁會一直以為是好的",
          "一起巡的還有：CI runner 是不是真的活著（曾經工作排程器顯示就緒、process 其實已經死了，push 都不會部署）、push 上去的 commit 有沒有超過 20 分鐘還沒上線（runner 在 CPU 滿載時漏接工作，部署腳本根本沒跑，失敗信也不會寄）、前門跑的程式是不是上線的版本、伺服器端錯誤、主機硬體、自家雷達",
          "寄信有冷卻：同一件事在冷卻時間內只寄一封（網站類預設 1 小時，雷達離線 24 小時），恢復時寄一封；狀態用檔案記，所以每 5 分鐘跑一次也不會洗信箱。重開機後另外寄一封「停了多久、怎麼停的」",
          "每日備份不在 git 裡的設定、憑證與資料庫：另一顆實體硬碟保留 30 份；另外整包用 AES-256 加密推到 GitHub 私有 repo，整台桌機壞掉或失竊時靠這份。備份沒還原過等於沒有，所以每 90 天自動照「整台壞掉」的情境演練：從 GitHub 重新下載（不用本機那份）、解密、跟本機最新備份逐檔比 SHA256，成功失敗都寄信",
          "桌機以外的監控：GitHub 的雲端機器每 10 分鐘從外面打首頁，間隔 20 秒試 3 次都失敗才算掛，自動開 issue 通知，恢復時自動關掉；維修頁是故意的 503，不算掛",
          "主機本身的硬體紀錄：前門每 60 秒取樣 CPU、RAM、GPU、硬碟，超過門檻而且持續一段時間才寄信（例如 RAM 92% 以上持續 10 分鐘）",
          "維修模式：一行指令讓網站顯示維修頁，watchdog 跟外部監控都不會誤判成當機；開超過 12 小時會寄信提醒",
        ],
        links: [
          { href: "/blog/tunnel-down-four-days" as Route, label: "網站斷了 4 天沒人發現 →" },
          { href: "/blog/host-hardware-log" as Route, label: "主機硬體紀錄怎麼做 →" },
        ],
      },
      {
        // 2026-12-13（待辦 A2）：備份與自動同步已上線；Worker 還沒接路由＝還沒接手流量。接上路由、演練過之後再改這段的「現況」
        // ⚠️ 不寫：儲存體帳戶名稱、資源群組、SAS 放哪
        heading: "斷線備援",
        headingEn: "Failover",
        diagram: {
          title: "桌機掛掉時的備援（已備份、待演練）",
          caption:
            "實線是現在每天在跑的：訪客經 Tunnel 到桌機；每次部署成功後，在背景把靜態頁同步到 Azure 東亞（香港）的私有容器。虛線是還沒接上的部分：備援 Worker 程式寫好、本機模擬過，但還沒掛上 kbs0830.com 的路由，所以現在桌機掛掉時，訪客看到的還是 Cloudflare 的錯誤頁。對應的程式：scripts/failover/（worker.mjs、core.mjs、publish-azure.mjs、publish-bg.mjs）、scripts/deploy.ps1。",
          chart: `flowchart TD
  V["訪客"] --> CF["Cloudflare 邊緣"]
  CF -->|"現在"| T["Tunnel → 前門<br/>→ Next.js"]
  CF -.->|"接上路由後<br/>待演練"| W["備援 Worker<br/>先問原站"]
  W -.->|"原站正常<br/>原封不動回傳"| T
  W -.->|"530 · 逾時 · 5xx"| AZ[("Azure 東亞（香港）<br/>私有容器<br/>唯讀 SAS")]
  AZ -.-> BP["備份頁<br/>頂端標示<br/>備援模式"]
  DP["部署成功"] --> SY{{"距離上次同步<br/>滿 6 小時？"}}
  SY -->|"否"| SK["略過"]
  SY -->|"是"| UP["背景同步<br/>只傳有變的檔<br/>寫入 SAS"]
  UP --> AZ`,
        },
        body: [
          "為什麼要做：網站只跑在一台桌機上，停電、斷網、Tunnel 掛掉時，Cloudflare 只回得出快取到的頁面，其他都是錯誤頁——曾經 Tunnel 斷了 4 天才發現。備援的想法是：平常完全不變，桌機回不來時改給「最近一次 build 的靜態版本」",
          "現況（2026-12-13）：備份已經在雲端、每次部署自動同步；但備援 Worker 還沒接上路由，也就是還沒接手任何流量。強制演練、接上路由、真的拔掉 Tunnel 的斷線演練都還沒做，做完才會把這段改成「已上線」",
          "備份內容：build 時就畫好的 1,200 個完整靜態頁，加上它們引用的 JS、CSS、圖片，共 1,768 個檔、壓縮後 131 MB（2026-12-13 第一次發佈）。雷達、機場看板這類即時頁沒有備份，備援時回一頁「暫時離線」的說明；/api/ 照原樣回錯誤",
          "同步：部署成功後丟到背景跑，不等結果，失敗也不會讓部署變失敗。距離上次成功不到 6 小時就略過（每次 build 的 HTML 都不一樣，全傳一次約 1,200 個檔）；只傳內容有變的檔，全部傳完才刪多出來的舊檔，最後才寫「這一版完整了」的標記；一次要刪掉超過一半的檔會直接拒絕，避免壞掉的 build 把備份清空",
          "權限：兩組只能動這一個容器、會自己過期的 SAS token——能寫的那組只放在桌機，放在 Cloudflare 上的那組只能讀，外洩也改不了備份；容器不開匿名存取。到期前 30 天發佈腳本會警告",
          "Worker 的規則（接上路由之後）：原站正常時原封不動回傳；原站逾時、回 530 或 5xx 才讀備份，回應加上 X-Failover 標頭，頁面最上面多一行「目前是備援模式」；判定原站掛了之後 15 秒內直接給備份，不讓每個訪客都等一次逾時。Worker 自己出錯就退回直接問原站——它絕對不能讓正常的網站變得打不開",
          "費用：用學生方案的額度，估算每月不到 1 美元（儲存不到 0.2 GB，主要花在寫入次數）；另外設了 2 美元、10 美元兩道預算提醒。區域選東亞（香港），是因為學生方案只開放少數幾個區域，原本想用的日本東部建立時被擋",
        ],
        links: [{ href: "/blog/tunnel-down-four-days" as Route, label: "網站斷了 4 天沒人發現 →" }],
      },
      {
        heading: "訪客統計",
        headingEn: "Analytics",
        diagram: {
          title: "訪客統計的資料流",
          caption:
            "三個來源各記各的：瀏覽器送回來的只算真人、前門記的每個請求都算、Cloudflare 的是邊緣的總量。全部只存次數，最後由同一支程式算成公開的 /stats、日報，以及週報月報信。對應的程式：scripts/server.js（前門）、API route、src/features/stats/。",
          chart: `flowchart TD
  BR["瀏覽器執行了 JS<br/>造訪 · Web Vitals"] -->|"只送分類與數值"| AP["/api/visitor-stats<br/>/api/web-vitals"]
  RQ["每一個請求<br/>含不跑 JS 的爬蟲"] --> FD["前門 server.js<br/>流量 · 404 · 回應時間"]
  CF["Cloudflare<br/>Analytics API"] -->|"每小時"| CD["每日流量"]
  AP --> D[("data/*.json<br/>只存次數<br/>不存 IP、不用 cookie")]
  FD --> D
  CD --> D
  D --> RP["lib/stats/reports.ts"]
  RP --> P1["/stats<br/>訪客分析"]
  RP --> P2["/reports<br/>日報"]
  RP --> P3["週報、月報信"]`,
        },
        body: [
          "兩本帳分開記：「造訪」只算真的執行了 JS 的瀏覽器（版面裡的小元件主動回報）；「未過濾流量」由前門對每個請求計數，才數得到 AI 爬蟲、搜尋引擎、掃描器。為什麼要分：最早只看 User-Agent 有沒有寫 bot，擋不住偽裝成瀏覽器的掃描器，訪客國家裡混進了一筆假的",
          "只存分類後的次數：頁面只留路徑（看起來不像本站路由的一律算「其他」）、來源只留網域、裝置與瀏覽器從 User-Agent 粗分成幾類，User-Agent 本身不存；新舊訪客由瀏覽器自己記，伺服器只收到「是／否」。不存 IP、不用 cookie，也就不需要 cookie 同意視窗",
          "真實訪客的 Web Vitals、404、回應時間、Cloudflare 每日流量各寫一份 JSON；公開的 /stats、/reports 日報，以及每週一、每月 1 號寄出的週報月報，都從同一份資料、同一支程式算出來，數字不會對不上",
          "自己的工具不算：外部監控、預熱這些自己的工具帶著自己的 User-Agent，不算進流量統計；本機工具（預熱、320px 檢查）成功的請求也不寫進 server log，但條件多一個「本機直連、沒經過 Cloudflare」——只看 User-Agent 的話，誰都能偽造來藏自己的請求",
        ],
      },
      {
        heading: "會看狀態的網站圖示",
        headingEn: "Status-aware favicon",
        body: [
          "分頁上的圖示是一個終端機視窗，視窗的顏色就是網站現在的狀態",
          "靛藍：正常運作｜琥珀：維修中｜紅：頁面出錯｜綠：在自己電腦上開發中（一眼分得出是本機還是正式站）",
          "右上角的點是新功能指示燈：平常是白的，新功能剛上線時亮成櫻花粉（部署時看到新功能的 commit 自動亮起，12 小時後熄掉）",
          "同一份 SVG 產生所有尺寸：分頁、手機主畫面、favicon.ico，小尺寸另外畫一版簡化的，16px 也看得清楚",
        ],
      },
      {
        heading: "效能與品質",
        headingEn: "Quality",
        body: [
          "拿掉動畫函式庫（改用 CSS、原生 <dialog>、React View Transitions）並改成 Server Components：2026-11 改版時手機首頁 JavaScript 從 225 KB 降到 170 KB。之後功能一直加，2026-12-08 在 390px 寬實測手機首頁載入 24 個 JS 檔、傳輸 252 KB",
          "作品頁的 Mermaid 圖在部署前用 Playwright 預先畫成 SVG（亮色、暗色各一份），2026-11 做的時候作品頁 JavaScript 從 2.8 MB 降到 565 KB。這一頁有 7 張圖，同樣全部預先畫好，瀏覽器不用下載 mermaid；手機上太寬的圖縮到八成就停，改成在圖框裡左右滑，字才不會小到看不見",
          "Content-Security-Policy 正式開啟，被擋的資源自動回報。開的當天就抓到 Cloudflare 自己在邊緣插進頁面的統計 script——本機、curl、自動測試都看不到它",
          "320px 寬的每一頁都不能左右滑：每次部署成功後，在背景對正式站每一頁跑一輪，有溢出就寄信",
          "Tailwind v4 踩過的坑：主題變數用方括號寫（bg-[--accent]）會編譯成無效的 CSS，按鈕在淺色模式整個透明。現在一律用小括號，文件裡示範的錯誤寫法也排除在樣式來源之外",
          "Vitest 單元測試 1,948 項＋Playwright E2E 1,004 項（axe 無障礙、sitemap 每頁 200、CSP 違規、320px 溢出）；雙語版的英文頁看得到的地方只要出現漢字，測試就會擋下",
        ],
        links: [
          { href: "/blog/csp-cloudflare-injected" as Route, label: "CSP 抓到 Cloudflare 插進來的 script →" },
          { href: "/blog/overflow-check-after-every-deploy" as Route, label: "每次部署後的 320px 檢查 →" },
          { href: "/blog/tailwind-v4-bracket-var" as Route, label: "Tailwind v4 方括號變數讓按鈕透明 →" },
        ],
      },
    ],
    architectureDiagram: `flowchart TD
  V["訪客的瀏覽器"] --> CF["Cloudflare 邊緣<br/>DNS · HTTPS · WAF<br/>靜態頁快取"]
  GH["GitHub 雲端<br/>每 10 分鐘<br/>從外面檢查"] -.-> CF
  CF -->|"沒快取、/api/、即時頁"| T["Cloudflare Tunnel<br/>從桌機往外連"]
  subgraph PC["家裡的桌機（Windows 11）"]
    T --> FD["前門 server.js<br/>port 3000<br/>log · 統計 · 維修模式"]
    FD -->|"轉送請求"| NX["Next.js 16<br/>上線中的槽"]
    FD -.->|"部署時才開"| OLD["另一槽<br/>新版或上一版"]
    NX --> DATA[("data/<br/>JSON · SQLite")]
    NX --> AI["Ollama<br/>本地 AI"]
    FD --> RD["自家雷達<br/>（區網）"]
    WD["watchdog<br/>每 5 分鐘"] -.->|"健檢、重啟"| FD
    RUN["GitHub Actions<br/>self-hosted runner"] -->|"deploy.ps1"| OLD
  end
  NX -->|"伺服器抓＋快取"| API["外部 API<br/>TDX · 天氣<br/>匯率 · 空品"]
  RUN -.->|"部署後同步"| AZ[("Azure 東亞<br/>靜態備份<br/>備援待演練")]`,
  },
} satisfies Project;
