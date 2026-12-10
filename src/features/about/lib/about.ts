// About section 的資料（技能、時間軸、足跡）。畫面在 features/home/components/AboutSection.tsx。
// 英文首頁（/en，2026-12-01 雙語版）用 *En 欄位：技能 nameEn（名稱有中日文的才有）、城市 citiesEn、statusLinesEn。
// 全部是真實資料，新增/修改前請確認內容屬實（見 CLAUDE.md）。

export const skills = [
  {
    category: "AI · 機器学習",
    categoryEn: "AI / ML",
    items: [
      { name: "Python", level: 5 },
      { name: "YOLOv8", level: 4 },
      { name: "ONNX Runtime Web", level: 3 },
      { name: "TensorFlow.js", level: 3 },
      { name: "Gemini API", level: 4 },
      { name: "高科 iAI API（校內，學校專案用）", nameEn: "NKUST iAI API (campus, for school projects)", level: 2 },
      { name: "Ultralytics", level: 4 },
      { name: "Pydantic v2", level: 3 },
      { name: "Jetson Nano", level: 3 },
      { name: "Raspberry Pi", level: 3 },
      { name: "OpenCV", level: 3 },
    ],
  },
  {
    category: "後端 · バックエンド",
    categoryEn: "Backend",
    items: [
      { name: "FastAPI", level: 4 },
      { name: "Flask", level: 4 },
      { name: "Blueprint 路由", nameEn: "Flask Blueprints", level: 4 },
      { name: "REST API 設計", nameEn: "REST API design", level: 4 },
      { name: "Google Sheets API", level: 3 },
      { name: "環境変数管理", nameEn: "Environment variables", level: 3 },
      { name: "Render 部署", nameEn: "Deploying on Render", level: 3 },
    ],
  },
  {
    category: "前端 · フロントエンド",
    categoryEn: "Frontend",
    items: [
      { name: "Next.js 16", level: 4 },
      { name: "React 19", level: 4 },
      { name: "TypeScript", level: 4 },
      { name: "Tailwind CSS v4", level: 4 },
      { name: "Framer Motion", level: 3 },
      { name: "Three.js", level: 3 },
      { name: "React Three Fiber", level: 3 },
      { name: "Vanilla JS (ES6)", level: 4 },
    ],
  },
  {
    category: "工具 · 開発環境",
    categoryEn: "Tools & Environment",
    items: [
      { name: "VSCode", level: 5 },
      { name: "pnpm", level: 4 },
      { name: "Git", level: 4 },
      { name: "Windows 11", level: 5 },
      { name: "Arduino", level: 3 },
      { name: "Gunicorn", level: 3 },
      { name: "丙級電腦硬體裝修", nameEn: "Computer Hardware Repair (Level C)", level: 3 },
    ],
  },
  {
    category: "学習中 · 探索領域",
    categoryEn: "Currently Learning",
    items: [
      { name: "WebGL Shader", level: 1 },
      { name: "React Three Fiber 進階", nameEn: "Advanced React Three Fiber", level: 2 },
      { name: "Electron 打包部署", nameEn: "Packaging with Electron", level: 1 },
      { name: "エッジ AI 推論", nameEn: "Edge AI inference", level: 2 },
      { name: "システム設計", nameEn: "System design", level: 2 },
      { name: "日本語 N5", nameEn: "Japanese (JLPT N5)", level: 1 },
    ],
  },
];

// 首頁技能分頁先露出來的核心技能（2026-12-07 C3，使用者：「首頁只顯示約 10 項核心」）：全部是「熟練」（level ≥ 4）、跟作品最相關的；
// 其他在「全部技能」裡展開。名稱要跟上面 skills 的 name 一致（about.test.ts 會擋打錯字）
export const coreSkillNames = ["Python", "FastAPI", "Flask", "YOLOv8", "Gemini API", "Next.js 16", "React 19", "TypeScript", "Tailwind CSS v4", "Git"] as const;

interface VisitedCountry {
  flag: string;
  country: string;
  countryEn: string;
  cities: string[];
  citiesEn: string[];
}

// 航班明細 2026-11-05 搬到 features/travel/lib/flights.ts（/flights 頁），這裡只留國家跟城市。
// 韓國、越南、札幌／名古屋／石垣是 2026-11-05 依使用者提供的飛行紀錄、經使用者確認後加上的。
// 旭川 2026-12-01 拿掉：使用者沒去過（「沒有旭川喔！！」），當初是照記錯的 NH407 加的（NH407 已更正成羽田→秋田）。
export const visitedCountries: VisitedCountry[] = [
  {
    flag: "🇯🇵",
    country: "日本",
    countryEn: "Japan",
    cities: ["福岡", "大阪", "東京", "京都", "札幌", "名古屋", "秋田", "沖繩", "石垣"],
    citiesEn: ["Fukuoka", "Osaka", "Tokyo", "Kyoto", "Sapporo", "Nagoya", "Akita", "Okinawa", "Ishigaki"],
  },
  { flag: "🇰🇷", country: "韓國", countryEn: "South Korea", cities: [], citiesEn: [] },
  { flag: "🇻🇳", country: "越南", countryEn: "Vietnam", cities: ["河內"], citiesEn: ["Hanoi"] },
  { flag: "🇹🇭", country: "泰國", countryEn: "Thailand", cities: ["曼谷"], citiesEn: ["Bangkok"] },
  { flag: "🇭🇰", country: "香港", countryEn: "Hong Kong", cities: [], citiesEn: [] },
  { flag: "🇺🇸", country: "美國", countryEn: "USA", cities: ["德州"], citiesEn: ["Texas"] },
];

export const planningCountries = [
  { flag: "🇸🇬", country: "新加坡", countryEn: "Singapore" },
  { flag: "🇲🇾", country: "馬來西亞", countryEn: "Malaysia" },
];

export const timeline = [
  {
    year: "2021", zh: "進入市立中正高工 資訊科",                      en: "Enrolled at Chung-Cheng Industrial High School, IT program",
    detailZh: "從 HTML/CSS、C、Python 基礎課程開始，第一次接觸程式設計。",
    detailEn: "Started with HTML/CSS, C and Python fundamentals. My first taste of programming.",
  },
  {
    year: "2022", zh: "加入 FRC 機器人隊",      en: "Joined FRC robotics team",
    detailZh: "學習 CNC 加工與電控配線。",
    detailEn: "Learned CNC machining and control wiring.",
  },
  {
    // 2026-11-29 使用者確認是 2024（112 學年度的全國賽），原本誤寫 2023
    year: "2024", zh: "自動跟隨機器人 · 全國專題競賽動力機械群佳作",    en: "Won Excellence Award at the national project competition (auto-following robot)",
    detailZh: "以 Jetson Nano ＋ Arduino 打造即時視覺追蹤系統。",
    detailEn: "Built a Jetson Nano + Arduino real-time vision-tracking system.",
  },
  {
    year: "2024", zh: "高工畢業 · 升讀國立高雄科技大學 智慧商務系",          en: "Graduated · Enrolled at NKUST Intelligent Commerce",
    detailZh: "從高工資訊科畢業，升讀國立高雄科技大學智慧商務系。",
    detailEn: "Graduated from the vocational IT program and enrolled at NKUST Intelligent Commerce.",
  },
  {
    year: "2025", zh: "完成 FoodLens Advisor & 活動報名系統",              en: "Shipped FoodLens Advisor & event registration system",
    detailZh: "FoodLens Advisor（YOLOv8 ＋ Gemini）與活動報名系統（Flask ＋ Google Sheets）皆完成部署。",
    detailEn: "Shipped FoodLens Advisor (YOLOv8 + Gemini) and a Flask + Google Sheets event registration system.",
  },
  {
    year: "2026", zh: "經營這個網站",                                  en: "Running this site",
    detailZh: "架了自己的 ADS-B 飛機雷達，做了一批站內小工具、寫部落格，同時準備日本語 N5。",
    detailEn: "Set up my own ADS-B aircraft receiver, built a set of small tools for this site and wrote blog posts, while preparing for the JLPT N5.",
  },
];

// 2026-11-26 文案統一（TODO N11）：標籤一律兩個中文字＋全形空格，值裡才放日文點綴、分隔一律「 · 」。
// 開發環境那行使用者要拿掉（/uses 有完整清單）；Claude Code 是主力工具，放這裡（TODO N2：副標不放工具名）
export const statusLines = [
  "就讀　國立高雄科技大學 智慧商務系 · 大三",
  "所在　高雄 🇹🇼 ⇄ 福岡 🇯🇵",
  "專長　AI × Web",
  "工具　Claude Code",
  "日語　N5 学習中",
  "興趣　交通運輸 · 鐵道",
  "歡迎　合作 · 技術交流 · 閒聊",
];

// 手機上現況卡不顯示的行（2026-12-02 改版，TODO P2）：跟正上方自我介紹第一段（「我在高雄念書，常往返福岡」）、
// 封面副標（AI × Web）重複。桌機、llms.txt、API 照舊全部都有；這裡只列標籤，值還是看上面那兩個陣列
export const statusHiddenOnMobile = new Set(["所在", "專長", "Based", "Focus"]);

/** 熟練度 1–5 在手機上的文字分組（2026-12-02 改版，TODO P7）：手機上 3px 的小點看不清楚、圖例捲下去就看不到，改成直接寫字。
 *  意思跟桌機的圖例一致（●●●●● 熟練、●●○○○ 学習中）；4 也算熟練是 P7 原本的做法（「熟練：Python、YOLOv8…」） */
export const skillTiers = [
  { min: 4, zh: "熟練", en: "Proficient" },
  { min: 3, zh: "會用", en: "Familiar" },
  { min: 1, zh: "学習中", en: "Learning" },
] as const;
export type SkillTier = (typeof skillTiers)[number];
export const skillTierOf = (level: number): SkillTier => skillTiers.find((t) => level >= t.min) ?? skillTiers.at(-1)!;

// 英文首頁的同一張卡（2026-12-01 雙語版）：格式一樣「標籤＋全形空格＋值」，值用「 · 」分段（AboutSection 照這個切）
export const statusLinesEn = [
  "Study　NKUST Intelligent Commerce · 3rd year",
  "Based　Kaohsiung 🇹🇼 ⇄ Fukuoka 🇯🇵",
  "Focus　AI × Web",
  "Tools　Claude Code",
  "Japanese　JLPT N5, learning",
  "Into　Transport · Railways",
  "Open to　Collaboration · Tech talk · A chat",
];
