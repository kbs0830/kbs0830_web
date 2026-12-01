// /now、/uses、/resume 的內容資料。頁面（src/app/(zh)/*/page.tsx）跟 Markdown 版（lib/content/markdown.ts）共用，
// 只維護這一份。全部是真實資料，改之前先確認屬實（見 CLAUDE.md）。
// ⚠️ 改 resume 那幾段會觸發部署時重印 public/resume.pdf（deploy.ps1 的來源清單有這個檔案）

// /now 的「在學／在忙」那幾行（手動）；「最近在做」「自家雷達」由 /now 頁自動彙整（NowLive，2026-12-01）；超過 30 天沒改會顯示「可能過時了」。
// 改完記得更新 nowUpdated，頁面會顯示「這幾行最後更新」。
export const nowUpdated = "2026-11-28";
export const nowItems = [
  "就讀國立高科大 智慧商務系 三年級（燕巢）",
  "持續打磨這個個人網站，累積 side project",
  "11 月開始用學校的 iAI（OpenAI 相容 API）輔助學校專案",
  "學習 WebGPU／TSL（首頁封面用 compute shader 做的）、React Three Fiber",
  "研究本地端 ML 推理（edge AI）與 Electron 打包部署",
  "日本語 N5 学習中",
];
// 英文版 /en/now（2026-12-01 雙語版第三階段）：跟上面同一份、同樣順序（page-content.test.ts 擋條數不一樣）
export const nowItemsEn = [
  "Third-year student in Intelligent Commerce at National Kaohsiung University of Science and Technology (Yanchao campus)",
  "Polishing this personal site and building up side projects",
  "Since November, using the university's iAI service (an OpenAI-compatible API) on school projects",
  "Learning WebGPU / TSL (the home page hero is drawn with a compute shader) and React Three Fiber",
  "Exploring on-device ML inference (edge AI) and packaging apps with Electron",
  "Studying Japanese (JLPT N5)",
];

// titleEn／nameEn／detailEn：英文版 /en/uses 用（2026-12-01 雙語版第三階段）；name 本來就是英文的不用 nameEn
export const usesGroups: { title: string; titleEn: string; items: { name: string; nameEn?: string; detail: string; detailEn: string }[] }[] = [
  {
    title: "硬體 · Hardware",
    titleEn: "Hardware",
    items: [
      { name: "Desktop", detail: "i7-12700 + RTX 3070 8GB + 32GB RAM（部署主機：跑這個網站、GitHub Actions runner、Ollama 本機 AI，也跑 YOLOv8 推論）", detailEn: "i7-12700 + RTX 3070 8GB + 32GB RAM. The deploy host: it runs this site, the GitHub Actions runner and Ollama for local AI, and YOLOv8 inference too" },
      { name: "Laptop", detail: "ASUS Zenbook A14（Snapdragon X2 Elite，ARM64）：外出用的開發機，改完 push 回桌機部署", detailEn: "ASUS Zenbook A14 (Snapdragon X2 Elite, ARM64). My dev machine on the go: I push from it and the desktop deploys" },
      { name: "Raspberry Pi 3 + DVB-T 電視棒", detail: "自架 ADS-B 接收器（FR24 Pi24），收附近飛機的 1090 MHz 訊號，即時數字在 /radar，也做成 YouTube 24 小時直播", nameEn: "Raspberry Pi 3 + DVB-T TV dongle", detailEn: "A self-built ADS-B receiver (FR24 Pi24) picking up 1090 MHz signals from nearby aircraft. Live numbers are on /radar, and it is also a 24-hour YouTube live stream" },
    ],
  },
  {
    title: "編輯器 · Editor",
    titleEn: "Editor",
    items: [
      { name: "VSCode", detail: "主要編輯器", detailEn: "Main editor" },
      { name: "Claude Code", detail: "AI 輔助開發：這個網站的程式、測試、維運腳本大多是跟它一起寫的（2026-11 統計：508 個 commit 裡 435 個）；同時開好幾個 session 時各自用 git worktree", detailEn: "AI-assisted development: most of this site's code, tests and ops scripts were written together with it (as of 2026-11, 435 of 508 commits). When several sessions run at once, each gets its own git worktree" },
    ],
  },
  {
    title: "開發工具 · Dev Tools",
    titleEn: "Dev tools",
    items: [
      { name: "Git / GitHub", detail: "版本控制；兩台電腦靠 git 同步，push 到 main 就部署", detailEn: "Version control. The two machines sync through git, and a push to main deploys" },
      { name: "pnpm", detail: "套件管理（pnpm 12）；正式站的安裝交給部署腳本，不手動裝", detailEn: "Package manager (pnpm 12). On the production machine, installs are left to the deploy script and never run by hand" },
      { name: "Node.js 26", detail: "網站執行環境（LTS）；站長後台的資料庫直接用內建的 node:sqlite，不另外裝套件", detailEn: "Runtime for the site (LTS). The admin back end's database uses the built-in node:sqlite, with no extra package" },
      { name: "Windows 11", detail: "兩台都是（桌機 x64、筆電 ARM64）；部署、排程、監控腳本用 PowerShell 寫", detailEn: "On both machines (x64 desktop, ARM64 laptop). Deploy, scheduling and monitoring scripts are written in PowerShell" },
      { name: "Cloudflare Tunnel", detail: "本機部署對外服務：家裡不開 port，由桌機往外連到 Cloudflare", detailEn: "Exposes the local server to the internet: no open ports at home, the desktop connects outward to Cloudflare" },
      { name: "GitHub Actions (self-hosted)", detail: "CI/CD，push 到 main 自動部署（雙槽 build，健康檢查失敗自動退回）", detailEn: "CI/CD. A push to main deploys automatically (two build slots, automatic rollback when the health check fails)" },
      { name: "Playwright", detail: "E2E 測試（無障礙、隱私、CSP…），WebGPU 那支用桌機的真顯卡跑", detailEn: "E2E tests (accessibility, privacy, CSP and more). The WebGPU test runs on the desktop's real GPU" },
      { name: "Vitest", detail: "單元測試（資料解析、API route、AQI 公式這類純函式）", detailEn: "Unit tests (data parsing, API routes, pure functions such as the AQI formula)" },
      { name: "Renovate", detail: "每週一自動開依賴更新 PR，self-hosted runner 跑、不自動合併", detailEn: "Opens dependency update PRs every Monday on the self-hosted runner, with no auto-merge" },
    ],
  },
  {
    title: "技術棧 · Stack",
    titleEn: "Stack",
    items: [
      { name: "Next.js 16 + TypeScript 7", detail: "本網站（型別檢查用 TS 7 原生版；lint 工具用的那份還是 TS 6）", detailEn: "This site (type checking runs on the native TS 7; the lint tooling still uses its own copy of TS 6)" },
      { name: "FastAPI / Flask", detail: "後端 API", detailEn: "Back-end APIs" },
      { name: "YOLOv8 / ONNX Runtime / Gemini API", detail: "AI 推論", detailEn: "AI inference" },
      { name: "Tailwind CSS v4 + 原生 CSS 動畫 / View Transitions", detail: "樣式與動畫", nameEn: "Tailwind CSS v4 + native CSS animation / View Transitions", detailEn: "Styling and animation" },
      { name: "Three.js / React Three Fiber", detail: "首頁 3D 背景（細線、粒子、流星）", detailEn: "The 3D background on the home page (thin lines, particles, shooting stars)" },
      { name: "WebGPU / TSL", detail: "首頁的 GPU 粒子實驗版（compute shader），加 ?hero=webgpu 看得到", detailEn: "The experimental GPU particle version of the home page (compute shader), visible with ?hero=webgpu" },
      { name: "Ollama（gemma3:4b、embeddinggemma）", detail: "在桌機的 RTX 3070 上跑：/ask 小助理用 gemma3:4b 回答，Ctrl+K 語意搜尋與 404 頁的建議連結用 embeddinggemma 算向量", nameEn: "Ollama (gemma3:4b, embeddinggemma)", detailEn: "Runs on the desktop's RTX 3070: the /ask assistant answers with gemma3:4b, and embeddinggemma computes the vectors for Ctrl+K semantic search and the suggested links on the 404 page" },
    ],
  },
  {
    title: "直播 · Streaming",
    titleEn: "Streaming",
    items: [
      { name: "OBS Studio", detail: "雷達直播：用瀏覽器來源抓直播網頁推到 YouTube；音量條透過 OBS 內建的 WebSocket 讀混音器", detailEn: "The radar live stream: a browser source captures the stream page and pushes it to YouTube. The volume meter reads the mixer through OBS's built-in WebSocket" },
    ],
  },
];

export const resumeRole = "AI 工程師 · 網頁開發者 / AI Engineer · Web Developer";
// 英文版履歷 /en/resume（2026-12-01 雙語版）用的欄位：*En
export const resumeRoleEn = "AI Engineer · Web Developer";

export const education = [
  {
    school: "國立高雄科技大學",
    schoolEn: "National Kaohsiung University of Science and Technology",
    program: "智慧商務系",
    programEn: "Intelligent Commerce",
    period: "2024 – 至今",
    periodEn: "2024 – present",
  },
  {
    school: "高雄市立中正高級工業職業學校",
    schoolEn: "Kaohsiung Municipal Chung-Cheng Industrial High School",
    program: "資訊科",
    programEn: "Information Technology",
    period: "2021 – 2024",
    periodEn: "2021 – 2024",
  },
];

// 證照（2026-11-09 使用者給的 104 履歷 PDF「資格認證」那段，原文照抄、沒查到發證單位的就不寫）。
// 同一份 PDF 裡的電話、地址、役別、工作經歷、求職條件都不放（使用者只說資格認證可以寫）。
export const certifications = [
  // 2026-11-29 使用者：「證照發證單位自己查」。
  // GTC：本來照 ipoetech.jyic.net/GTC 寫成「IPOE 艾葆教育基金會（荷蘭）」，同一天使用者說「艾葆教育基金會這是錯的」→ 拿掉，不要再照那個網頁加回來。
  // 業餘無線電：〈業餘無線電管理辦法〉第 2 條「本辦法之主管機關為國家通訊傳播委員會」，人員執照由主管機關測試後核發。
  // 珠算心算聯合測試：好幾個學會都辦「聯合測驗」，查不出是哪一個，先不寫
  // 英文（2026-12-01，/en/resume）：證照名稱是意譯；發證單位用機關的官方英文名
  {
    group: "技術",
    groupEn: "Technical",
    items: [
      { name: "丙級電腦硬體裝修技術士", nameEn: "Computer Hardware Repair Technician, Level C", issuer: "勞動部勞動力發展署技能檢定中心", issuerEn: "Workforce Development Agency, Ministry of Labor" },
      { name: "GTC 全民科技力認證", nameEn: "GTC Technology Literacy Certification" },
      { name: "業餘無線電第三級", nameEn: "Amateur Radio Operator, Class 3", issuer: "國家通訊傳播委員會", issuerEn: "National Communications Commission" },
    ],
  },
  { group: "語言", groupEn: "Language", items: [{ name: "Duolingo 英語測試", nameEn: "Duolingo English Test", detail: "80 分", detailEn: "80" }] },
  {
    group: "其他",
    groupEn: "Other",
    items: [
      { name: "珠算心算聯合測試五級", nameEn: "Abacus and Mental Arithmetic Test, Grade 5" },
      { name: "普通小型車駕照（手排）", nameEn: "Driver's license, car (manual)", issuer: "交通部公路總局", issuerEn: "Directorate General of Highways" },
      { name: "普通重型機車駕照", nameEn: "Motorcycle license", issuer: "交通部公路總局", issuerEn: "Directorate General of Highways" },
    ],
  },
] satisfies { group: string; groupEn: string; items: { name: string; nameEn: string; issuer?: string; issuerEn?: string; detail?: string; detailEn?: string }[] }[];

export const resumeSkillGroups = [
  { label: "AI / 機器学習", labelEn: "AI / ML", items: ["Python", "YOLOv8", "ONNX Runtime", "TensorFlow.js", "Gemini API", "OpenCV"] },
  { label: "後端", labelEn: "Backend", items: ["FastAPI", "Flask", "REST API 設計", "Google Sheets API"], itemsEn: ["FastAPI", "Flask", "REST API design", "Google Sheets API"] },
  { label: "前端", labelEn: "Frontend", items: ["Next.js", "React", "TypeScript", "Tailwind CSS", "Three.js / R3F"] },
  { label: "工具", labelEn: "Tools", items: ["Git", "Jetson Nano", "Raspberry Pi", "Arduino", "丙級電腦硬體裝修"], itemsEn: ["Git", "Jetson Nano", "Raspberry Pi", "Arduino", "Computer hardware repair (Level C)"] },
] satisfies { label: string; labelEn: string; items: string[]; itemsEn?: string[] }[];

// 履歷上的作品，照這個順序列（2026-11-29 美編，使用者「三個都做」）：看履歷的人多半只看前兩項，
// 所以先放還在運作、看得到成果的（本站、FR24 雷達站），再放得獎的機器人；已停止維護的活動報名系統拿掉
// 2026-11-29 使用者：台灣選舉地圖「放進去」——排第三（還在運作、有實際數字），在得獎的機器人前面
export const resumeFeaturedSlugs = ["kbs0830-web", "fr24-receiver", "election-map", "auto-following-robot", "foodlens-advisor"];
