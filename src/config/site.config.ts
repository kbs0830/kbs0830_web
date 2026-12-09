// 這個網站的「是誰的網站」設定（TODO E12 賣模板前置作業，2026-11-29）。
// 想把這個網站改成自己的：先改這一個檔案，再看 docs 的 TEMPLATE.md（.claude/skills/kbs-site/parts/15.md 的「模板化」段）列的其他檔案。
// 全站的網址、名字、信箱、社群、JSON-LD 的人物資料都從這裡來（shared/site/site.ts 只是把這裡的值用原本的名字匯出，其他檔案不用改 import）。
//
// ⚠️ 隱私規則（CLAUDE.md Key Constraints 1）：頁面上看得到的地方只用 name；altNames（含中文本名）只放進不可見的 JSON-LD、/llms.txt、Markdown 版。
// ⚠️ 只放確定正確的資料；不要放電話、住址、生日。

export const siteConfig = {
  /** 網站正式網址（不加結尾斜線，只用不帶 www 的） */
  siteUrl: "https://kbs0830.com",
  /** 頁面上顯示的名字（標題尾巴、頁尾版權、OG 圖都用這個） */
  name: "PINGWEI LI",
  /** 搜尋引擎／AI 用的別名（含中文本名）：只進 JSON-LD、llms.txt、Markdown 版，不顯示在頁面上 */
  altNames: ["李秉威", "Li Ping-Wei", "Ping-Wei Li", "Pingwei Li", "kbs0830"],
  /** GitHub 帳號、網站名稱用的短代號 */
  handle: "kbs0830",
  jobTitle: "AI Engineer / Web Developer",
  /** 首頁 <title>／分享卡的標題與一句話介紹（JSON-LD description 也用） */
  headline: "学生開発者 · Portfolio",
  tagline: "高雄出身的學生開發者，專注於 AI 工具應用與網頁開發。",
  longTagline: "高雄出身的學生開發者，專注於 AI 工具應用與網頁開發。就讀國立高雄科技大學智慧商務系，使用 Claude & Gemini 打造 AI × Web 專案。",
  /** 英文版（/en，2026-12-01 雙語版）的同三項：意譯不是逐字翻 */
  headlineEn: "Student Developer · Portfolio",
  taglineEn: "Student developer from Kaohsiung, Taiwan, building AI tools and web apps.",
  longTaglineEn: "Student developer from Kaohsiung, Taiwan, working where AI meets the web. Studies Intelligent Commerce at NKUST and builds AI × Web projects with Claude and Gemini.",
  /** 日文版（/ja，2026-12-02）：同じ三項。headline はもともと日本語なので中文版と共通 */
  taglineJa: "高雄出身の学生開発者。AI ツールの活用と Web 開発に取り組んでいます。",
  longTaglineJa: "高雄出身の学生開発者。AI ツールの活用と Web 開発が専門です。国立高雄科技大学 智慧商務系（インテリジェント・コマース学科）で学びながら、Claude と Gemini で AI × Web のプロジェクトを作っています。",
  /** 頭像（public/ 底下的路徑） */
  image: "/image/大頭貼.jpg",
  address: { locality: "Kaohsiung", country: "TW" },
  languages: ["zh-TW", "en", "ja"],
  knowsAbout: ["Python", "FastAPI", "YOLOv8", "Next.js", "React", "TypeScript", "Machine Learning"],
  /** 學歷（JSON-LD alumniOf）：kind 決定 schema.org 的類型 */
  schools: [
    { kind: "college", name: "國立高雄科技大學", nameEn: "National Kaohsiung University of Science and Technology", nameJa: "国立高雄科技大学" },
    { kind: "highschool", name: "高雄市立中正高級工業職業學校", nameEn: "Kaohsiung Municipal Chung-Cheng Industrial High School", nameJa: "高雄市立中正高級工業職業学校" },
  ],
  /** JSON-LD 的人物簡介（比 tagline 多一句學校） */
  personDescription: "高雄出身的學生開發者，專注於 AI 工具應用與網頁開發。就讀國立高雄科技大學智慧商務系。",
  personDescriptionJa: "高雄出身の学生開発者。AI の活用と Web 開発が専門。国立高雄科技大学 智慧商務系に在学中。",
  personDescriptionEn: "Student developer from Kaohsiung, Taiwan, focused on applied AI and web development. Studies Intelligent Commerce at National Kaohsiung University of Science and Technology.",

  /**
   * 網站上公開的聯絡信箱：Contact 區、右上角選單、說明頁、/resume（＋PDF）、JSON-LD、llms.txt、/ask 全部用這個。
   * 2026-11-30 使用者分幾次說「都用otemon」…「剩下的也全部改 otemon」：真人信箱不再顯示在網站上，這裡跟 securityEmail 一樣是系統信箱
   */
  email: "otemon.pcwork@gmail.com",
  /** 系統用信箱：告警信、/.well-known/security.txt、/security（2026-11-30 起跟 email 同一個） */
  securityEmail: "otemon.pcwork@gmail.com",
  github: "https://github.com/kbs0830",
  /** 2026-12-04 使用者提供並同意公開：Contact、選單、/resume、JSON-LD sameAs、llms.txt、Markdown 版 */
  linkedin: "https://www.linkedin.com/in/pingwei-li-934711381",
  /** 這個網站自己的 repo 名稱（github 底下）：/changelog 每一項連到對應的 commit */
  repoName: "kbs0830_web",
  instagram: "https://www.instagram.com/pingwei_0830/",
  /** 2026-11-05 起先不用（Contact 連結跟 JSON-LD sameAs 都拿掉了），恢復時從這裡引用 */
  facebook: "https://www.facebook.com/tra0830",

  /** /hire 接案頁：2026-11-27 先隱藏（回 404、不進 sitemap／llms.txt／Ctrl+K／頁尾）。接案條件定了再改 true */
  hireEnabled: false,
} as const;
