import type { Route } from "next";
import { GITHUB_URL, HIRE_ENABLED, INSTAGRAM_URL, OWNER_NAME, EMAIL } from "@/lib/site/site";

// 全站頁面索引（2026-11-23，「頁面瀏覽方便程度」）：頁尾的頁面清單（SiteFooter）跟 Ctrl+K 快速跳轉（QuickJump）共用這一份。
// 新增獨立頁面時加進對應的分組，兩邊就都找得到（還是要另外加進 sitemap.ts）。
// desc 只在快速跳轉裡顯示、也拿來比對關鍵字；不要寫進雷達位置、本名這類不公開的東西。
interface SitePage {
  href: Route;
  zh: string;
  en: string;
  desc: string;
}

const HOME_SECTIONS: SitePage[] = [
  { href: "/", zh: "首頁", en: "Home", desc: `${OWNER_NAME} 個人網站首頁` },
  { href: "/#about", zh: "自己紹介", en: "About", desc: "關於我、歷程、技能、足跡" },
  { href: "/#portfolio", zh: "製作物", en: "Work", desc: "作品集：個人專案、課程專題" },
  { href: "/#contact", zh: "連絡先", en: "Contact", desc: "Email、GitHub" },
  // 小工具總覽：選單裡小工具自己有一整區（TOOL_KINDS 分組）＋「全部說明 →」，不再放進下面的「本站」欄；這裡留著讓 Ctrl+K 搜得到
  { href: "/tools", zh: "小工具", en: "Tools", desc: "日幣換匯、台灣⇄福岡直飛、福岡穿搭、機場距離、日本消費稅、AI 爬蟲檢查" },
];

// 分組（2026-11-29 健檢後重排，使用者同意）：履歷原本放在「文章」底下、小工具放在「本站」（跟維運狀態、更新紀錄這些網站本身的說明擠在一起）。
// 改成「我」＝關於我的東西＋我寫的東西，「本站」只放網站本身的說明。桌機選單是三欄，維持三組
// labelEn：英文頁選單用的組名（2026-12-01 雙語版）
export const SITE_GROUPS: { label: string; labelEn: string; pages: SitePage[] }[] = [
  {
    label: "我 · Me",
    labelEn: "Me",
    pages: [
      { href: "/blog", zh: "記事", en: "Notes", desc: "技術部落格：真的踩過的坑跟修法" },
      { href: "/resume", zh: "履歷", en: "Resume", desc: "教育、技能、作品、證照" },
      { href: "/now", zh: "近況", en: "Now", desc: "現在在做什麼、在學什麼" },
      { href: "/uses", zh: "開発環境", en: "Uses", desc: "硬體、軟體、工具" },
      { href: "/ask", zh: "問我", en: "Ask", desc: "本地 AI 小助理：問作品、技術，附來源連結" },
      ...(HIRE_ENABLED ? [{ href: "/hire" as const, zh: "接案", en: "Hire", desc: "私有 AI 小助理、網站、影像辨識，每一項都連到做過的作品" }] : []),
    ],
  },
  {
    label: "旅 · Travel",
    labelEn: "Travel",
    pages: [
      { href: "/travel", zh: "旅行地球", en: "Travel", desc: "搭過的航線跟住過的城市畫在地球上" },
      { href: "/flights", zh: "飛行紀錄", en: "Flights", desc: "航班、機場、航空公司" },
      { href: "/hotels", zh: "住宿紀錄", en: "Hotels", desc: "住過的飯店、會籍" },
      { href: "/airports", zh: "機場時刻表", en: "Airports", desc: "小港、福岡機場即時航班" },
      { href: "/radar", zh: "自家雷達", en: "Radar", desc: "ADS-B 接收器收到的飛機" },
      { href: "/radar/zukan", zh: "機體図鑑", en: "Zukan", desc: "自家雷達收到過的機型，收到過的點亮" },
    ],
  },
  {
    label: "本站 · Site",
    labelEn: "This site",
    pages: [
      { href: "/colophon", zh: "本站構造", en: "Colophon", desc: "網站架構、部署方式" },
      { href: "/status", zh: "維運狀態", en: "Status", desc: "可用率、部署紀錄、事故報告" },
      { href: "/stats", zh: "訪客分析", en: "Stats", desc: "流量、來源、裝置" },
      { href: "/changelog", zh: "更新紀錄", en: "Changelog", desc: "新功能上線紀錄" },
      { href: "/developers", zh: "開發者", en: "API & MCP", desc: "公開 JSON API、MCP 伺服器" },
    ],
  },
];

// 說明頁（2026-11-29，使用者：「幫我做網站的隱私權聲明跟各種妳懂得那種很多文字的頁面」）：
// 頁尾最底下一排小字連結（手機也看得到，不用打開選單）＋每頁最下面的「其他說明」＋Ctrl+K。
// /privacy 原本在上面「本站」欄，搬來這裡（頁尾每一頁都有這排，不用列兩次）。
// short：頁尾那排用的短名字；每頁內容都要照程式實際的做法寫，改了收集資料的功能要回來改（見 components/layout/PolicyPage.tsx）
export const POLICY_PAGES: (SitePage & { short: string })[] = [
  { href: "/privacy", zh: "隱私權聲明", short: "隱私權", en: "Privacy", desc: "收集什麼、存多久、不收集什麼：訪客統計只存彙總、不記 IP、不用 cookie" },
  { href: "/cookies", zh: "Cookie 與本機儲存", short: "Cookie", en: "Cookies", desc: "網站不設 cookie；瀏覽器裡存的每一個設定、離線快取" },
  { href: "/terms", zh: "使用條款", short: "使用條款", en: "Terms", desc: "內容、即時資料、小工具、AI 回答、公開 API 的使用規則" },
  { href: "/accessibility", zh: "無障礙聲明", short: "無障礙", en: "Accessibility", desc: "鍵盤、螢幕閱讀器、減少動態效果、深色模式、已知的限制" },
  { href: "/license", zh: "授權與版權", short: "授權", en: "License", desc: "文章、程式碼能不能用；字型、程式庫、資料來源的授權" },
  { href: "/ai", zh: "AI 使用說明", short: "AI", en: "AI", desc: "站上哪裡用了 AI、用什麼模型、資料會不會拿去訓練、給 AI 爬蟲的說明" },
  { href: "/security", zh: "安全回報", short: "安全回報", en: "Security", desc: "發現漏洞怎麼回報、範圍、測試規則（security.txt）" },
];

// 小工具（2026-11-24 決策表 J 系列）：頁尾只放一個「小工具」入口（7 個塞進頁尾會擠成兩行），
// 完整清單在 /tools 總覽跟 Ctrl+K 快速跳轉
// kind：右上角選單裡小工具的分組（2026-11-29，使用者：「我的功能很多都很難找」）。新增工具記得挑一組
export type ToolKind = "travel" | "japan" | "dev" | "data";
export const TOOL_KINDS: { kind: ToolKind; label: string; labelEn: string }[] = [
  { kind: "travel", label: "旅行", labelEn: "Travel" },
  { kind: "japan", label: "日本", labelEn: "Japan" },
  { kind: "dev", label: "寫程式", labelEn: "Dev" },
  { kind: "data", label: "資料・計算", labelEn: "Data" },
];

// 2026-11-30 合併三組（使用者：「小工具現在增長有點胖」）：UA 判斷併進爬蟲檢查、N5 卡片併進日文漢字、航班時差併進機場距離（舊網址轉址見 next.config.ts）。
// isNew：「新」標記（/tools 總覽、選單）。上線一個月後拿掉；desc 也拿來搜尋，把大家可能打的字寫進去（例如「畳」「坪」「令和」）
export const TOOL_PAGES: (SitePage & { kind: ToolKind; isNew?: boolean })[] = [
  { kind: "japan", href: "/tools/jpy", zh: "日幣換匯比價", en: "JPY", desc: "台銀、玉山日幣牌價，換一筆台幣各家差多少、現在算便宜還是貴" },
  // 小港機場航班動態（2026-12-01）不在 /tools/ 底下（是 /airports 的子頁），一樣列進小工具讓 /tools、選單、Ctrl+K 找得到；sitemap 另外寫
  { kind: "travel", isNew: true, href: "/airports/khh", zh: "小港機場航班動態", en: "KHH Flights", desc: "高雄小港機場接下來一小時的出發、抵達航班，延誤、取消，今天起降時間與每小時班次、常飛航點、捷運交通（高雄國際機場 KHH 航班查詢）" },
  { kind: "travel", href: "/tools/taiwan-fukuoka", zh: "台灣⇄福岡直飛", en: "TW⇄FUK", desc: "今天台灣各機場跟福岡之間的直飛班機、時間、狀態" },
  { kind: "travel", href: "/tools/fukuoka-weather", zh: "福岡穿搭", en: "Weather", desc: "福岡跟高雄現在差幾度、這幾天要帶什麼衣服" },
  { kind: "travel", isNew: true, href: "/tools/osaka-weather", zh: "大阪天氣穿搭", en: "Osaka Weather", desc: "大阪現在幾度、體感幾度、跟高雄差多少，接下來幾天最高最低溫，現在去大阪要穿什麼" },
  { kind: "travel", isNew: true, href: "/tools/tokyo-weather", zh: "東京天氣穿搭", en: "Tokyo Weather", desc: "東京現在幾度、體感幾度、跟高雄差多少，接下來幾天最高最低溫，現在去東京要穿什麼" },
  { kind: "travel", isNew: true, href: "/tools/sapporo-weather", zh: "札幌天氣穿搭", en: "Sapporo Weather", desc: "札幌現在幾度、體感幾度，12 月會多冷、幾月去最好，現在去札幌要穿什麼" },
  { kind: "travel", isNew: true, href: "/tools/okinawa-weather", zh: "沖繩天氣穿搭", en: "Okinawa Weather", desc: "沖繩現在幾度、體感幾度，每個月的氣溫與雨天、梅雨與颱風，去沖繩要穿什麼" },
  { kind: "travel", isNew: true, href: "/tools/kyoto-weather", zh: "京都天氣穿搭", en: "Kyoto Weather", desc: "京都現在幾度、體感幾度，每月平均氣溫、楓葉與櫻花季穿什麼" },
  { kind: "travel", isNew: true, href: "/tools/nagoya-weather", zh: "名古屋天氣穿搭", en: "Nagoya Weather", desc: "名古屋現在幾度、體感幾度，每月平均氣溫、幾月去、穿什麼" },
  { kind: "travel", isNew: true, href: "/tools/hiroshima-weather", zh: "廣島天氣穿搭", en: "Hiroshima Weather", desc: "廣島現在幾度、體感幾度，每月平均氣溫、幾月去、穿什麼" },
  { kind: "travel", isNew: true, href: "/tools/sakura", zh: "日本櫻花開花時間", en: "Sakura", desc: "2027 日本櫻花什麼時候開？福岡、大阪、東京、京都、札幌、沖繩 9 個城市的開花日與滿開日（氣象廳平年值），建議賞櫻日期、官方預測連結" },
  { kind: "travel", isNew: true, href: "/tools/sendai-weather", zh: "仙台天氣穿搭", en: "Sendai Weather", desc: "仙台現在幾度、體感幾度，每月平均氣溫、冬天多冷、穿什麼" },
  { kind: "travel", isNew: true, href: "/tools/ski-weather", zh: "滑雪場天氣", en: "Ski Weather", desc: "二世谷、白馬、藏王、輕井澤山上現在幾度、未來 3 天降雪幾公分，滑雪怎麼穿、雪季幾月、藏王樹冰、從台灣怎麼去" },
  { kind: "travel", href: "/tools/airport-distance", zh: "機場距離・抵達時間", en: "Distance", desc: "兩個機場代碼算大圓距離、大概飛多久；起飛當地時間加飛行時間，算降落地幾點到、隔不隔天（時差）" },
  { kind: "travel", href: "/tools/flight-poster", zh: "飛行紀錄海報", en: "Poster", desc: "貼上搭過的航線，畫成一張航線地圖海報，下載 PNG／SVG（資料不上傳）" },
  { kind: "japan", href: "/tools/japan-tax", zh: "日本消費稅", en: "Tax", desc: "含稅未稅、8%／10% 換算，順便換成台幣" },
  { kind: "dev", href: "/tools/ai-crawlers", zh: "爬蟲檢查", en: "Crawlers", desc: "網站的 robots.txt 擋了 GPTBot、ClaudeBot 哪些 AI 爬蟲；貼一串 User-Agent 判斷是瀏覽器、搜尋引擎還是爬蟲" },
  { kind: "dev", href: "/tools/tailwind-v4-vars", zh: "Tailwind v4 變數檢查", en: "Tailwind v4", desc: "升級 v4 後顏色不見？找出方括號變數寫法、一鍵改成小括號" },
  { kind: "dev", href: "/tools/ps1-encoding", zh: "PowerShell 亂碼檢查", en: "PS1 BOM", desc: "有中文的 .ps1 在 PowerShell 5.1 變亂碼？檢查有沒有 BOM、一鍵補上" },
  { kind: "japan", href: "/tools/kanji-jp", zh: "日文漢字", en: "Kanji", desc: "繁體轉日文寫法（學→学、發→発）；N5 漢字每日卡片＋10 題小測驗（進度只存在瀏覽器）" },
  { kind: "data", href: "/tools/vram", zh: "顯存計算機", en: "VRAM", desc: "顯卡跑得動幾 B 模型？選顯存、量化、context 估算本機 LLM 要多少 VRAM" },
  { kind: "dev", href: "/tools/csp", zh: "CSP 標頭解讀", en: "CSP", desc: "貼上 Content-Security-Policy，逐條解釋、標出 unsafe-inline 這類風險、給修改建議" },
  { kind: "travel", href: "/tools/metar", zh: "METAR 翻譯機", en: "METAR", desc: "貼上機場天氣電報，逐欄翻成白話：風、能見度、雲底、氣溫、氣壓，還有 VFR／IFR 分類（本地解碼）" },
  { kind: "data", href: "/tools/power-cost", zh: "架站電費", en: "Power", desc: "家裡電腦 24 小時開機一年多少電費、跟租 VPS 比划不划算" },
  { kind: "data", href: "/tools/election-map", zh: "台灣選舉地圖", en: "Election Map", desc: "縣市長、總統、立委、議員、村里長、公投的政黨版圖與投票率，點進每個縣市看鄉鎮市區（中選會開放資料）" },
  { kind: "japan", isNew: true, href: "/tools/era", zh: "元號・民國・西元換算", en: "Era", desc: "令和、平成、昭和、大正、明治跟西元、民國互相換算，順便看干支生肖（R8、H31 一次看懂）" },
  { kind: "japan", isNew: true, href: "/tools/area", zh: "坪・畳・㎡ 換算", en: "Area", desc: "日本租屋 6畳是幾坪？坪、畳、平方公尺、平方呎互相換算，畳可選京間、江戸間，還能算每坪租金" },
  { kind: "japan", isNew: true, href: "/tools/jp-holidays", zh: "日本祝日・連假", en: "JP Holidays", desc: "日本國定假日、振替休日、黃金週、銀色週、年末年始連假幾天（2022–2099 年，依祝日法算），規劃旅行避開人潮與店休" },
  { kind: "travel", isNew: true, href: "/tools/squawk", zh: "轉頻碼（Squawk）解讀", en: "Squawk", desc: "雷達上的 4 位數：7500 劫機、7600 通訊失效、7700 緊急、1200 VFR 各代表什麼（ADS-B、應答機）" },
  { kind: "dev", isNew: true, href: "/tools/contrast", zh: "色彩對比度檢查", en: "Contrast", desc: "WCAG 對比度：文字色跟背景色 AA、AAA 過不過（4.5、7、3），不過的給只調亮度的建議色，無障礙、a11y、配色" },
  { kind: "dev", isNew: true, href: "/tools/cron", zh: "Cron 表達式解讀", en: "Cron", desc: "貼上 */5 * * * *，翻成白話、列出下 5 次執行時間（排程、crontab、@daily，可切台北、東京時區）" },
  { kind: "dev", isNew: true, href: "/tools/encode", zh: "Base64・URL・JWT", en: "Encode", desc: "Base64（中文 UTF-8、URL-safe）、URL 編碼解碼，JWT 解碼看 payload、exp 轉台北時間、判斷過期（本機運算不上傳）" },
  { kind: "dev", isNew: true, href: "/tools/tunnel-config", zh: "Tunnel 設定檢查", en: "Tunnel Config", desc: "貼上 Cloudflare Tunnel config.yml，檢查 ingress、catch-all、萬用字元、重複與被蓋掉的規則，列出路由順序" },
  { kind: "japan", isNew: true, href: "/tools/japan-entry", zh: "日本入境懶人包", en: "Japan Entry", desc: "Visit Japan Web 出發前清單（可勾選）、海關申報、酒菸香水與現金的免稅額度、不能帶的東西，每項附日本官方來源與更新日" },
  { kind: "japan", isNew: true, href: "/tools/japan-new-year", zh: "日本年末年始", en: "New Year", desc: "12/29–1/3 日本跨年店家有開嗎：官廳、銀行、郵局、電車、百貨超商、神社初詣，逐日卡片，法令與官方公告標出處、標資料查證日" },
  { kind: "japan", isNew: true, href: "/tools/fukuoka-day-trips", zh: "福岡一日遊交通", en: "Day Trips", desc: "博多、天神到太宰府、柳川、門司港、糸島怎麼去：交通方式、大約時間、適合半天或一天，附官方查詢連結" },
  { kind: "japan", isNew: true, href: "/tools/tax-free", zh: "日本退稅試算", en: "Tax Free", desc: "2026 年 11 月新制免稅：稅抜 5,000 日圓門檻、預計退多少、出境時海關確認的 90 天期限（先付含稅、出境再退）" },
  { kind: "travel", isNew: true, href: "/tools/plug-check", zh: "出國電器相容檢查", en: "Plug Check", desc: "吹風機、筆電、電鍋能帶去日本用嗎？電壓、頻率（東西日本不同）、插頭型號，要不要變壓器或轉接頭" },
  { kind: "japan", isNew: true, href: "/tools/yen-card", zh: "日圓速算卡", en: "Yen Card", desc: "今天最優惠的匯率做成手機桌布：日圓標價換台幣、台幣換日圓對照表，下載 PNG" },
  { kind: "data", isNew: true, href: "/tools/water-hardness", zh: "台灣自來水硬度地圖", en: "Water Hardness", desc: "我家的水是軟水還是硬水？選縣市鄉鎮看台水公布的自來水總硬度、分類與法定上限（300 mg/L），341 個鄉鎮市區，沒有資料的地方不猜" },
  { kind: "data", isNew: true, href: "/tools/kaohsiung-accidents", zh: "高雄交通事故地圖", en: "Kaohsiung Accidents", desc: "警政署 A1／A2 逐案資料：高雄 2018 起的事故熱點地圖與排行、一天與一週的時段、警方初判肇因、涉入車種（排除座標填錯的事故）" },
  { kind: "data", isNew: true, href: "/tools/air-travel-stats", zh: "台日航空旅客統計", en: "Air Travel Stats", desc: "台灣人去日本有多瘋？訪日台灣旅客逐月（2003 起）跟台灣機場國際線旅客逐年（2016 起），疫情後各自回到哪裡（民航局＋日本政府観光局）" },
  { kind: "japan", isNew: true, href: "/tools/rent-cost", zh: "日本租屋初期費用", en: "Rent Cost", desc: "日本租屋初期費用試算：敷金、礼金、仲介手数料（含稅，照法定上限檢查）、保証会社、火災保険、鍵交換、前家賃加總，算出要先準備多少日圓（賃貸 初期費用）" },
  { kind: "japan", isNew: true, href: "/tools/romaji", zh: "羅馬字轉換", en: "Romaji", desc: "日文姓名假名轉羅馬字：護照式（外務省ヘボン式）、標準ヘボン式、訓令式一次看，辦護照、訂機票填英文名（日本人名字 ローマ字 変換）" },
  { kind: "dev", isNew: true, href: "/tools/task-xml", zh: "排程工作 XML 解讀", en: "Task XML", desc: "貼上 Windows 工作排程器匯出的 XML，翻成白話：觸發時間、執行什麼、以誰的身分，標出 72 小時上限、電池、路徑這類容易踩的設定（schtasks）" },
  { kind: "travel", isNew: true, href: "/tools/airport-to-city", zh: "日本機場到市區", en: "Airport to City", desc: "福岡機場到博多幾分鐘？成田、羽田、關西、中部、新千歲、那霸到市區的地鐵、電車、單軌、巴士大概時間與票價（附官方來源、更新日）" },
  { kind: "japan", isNew: true, href: "/tools/sapporo-snow-festival", zh: "札幌雪祭 × 春節 2027", en: "Snow Festival", desc: "2027 札幌雪祭 2/4～2/11（官網）與台灣春節連假 2/4～2/10 重疊幾天、日本當週放不放假；北海道 12～2 月氣溫、穿什麼、日出日落、從台灣怎麼飛（標查證日）" },
  { kind: "dev", isNew: true, href: "/tools/timestamp", zh: "時間戳記轉換", en: "Timestamp", desc: "Unix 時間戳記（秒、毫秒）跟日期互換，顯示 UTC、台北、東京時間、ISO 8601、幾小時前" },
];

/** 快速跳轉的一筆結果（頁面、作品、文章共用） */
export interface JumpItem {
  href: string;
  title: string;
  sub: string;
  /** 只拿來比對，不顯示 */
  keywords?: string;
}

export const OPEN_QUICK_JUMP = "quickjump:open";
/** 快速跳轉 <dialog> 的 id：搜尋按鈕的 commandfor 指向它（Invoker Commands，不用 JS 就能打開） */
export const QUICK_JUMP_ID = "quick-jump";

const pageItem = (p: SitePage): JumpItem => ({ href: p.href, title: p.zh, sub: p.en, keywords: `${p.desc} ${p.href}` });

// 直飛總表（2026-12-02）：每個台灣機場一頁（/tools/direct-flights-japan/khh），不在 TOOL_PAGES（那邊是「一個工具一筆」，
// 排序統計與 /tools 分組都吃它），所以 Ctrl+K 另外補。英文版的名稱在 jump-index.json（toolsEn），這裡只有中文。
const DIRECT_FLIGHT_ORIGINS: [slug: string, zh: string, en: string][] = [
  ["khh", "高雄", "Kaohsiung"],
  ["tpe", "桃園", "Taoyuan"],
  ["tsa", "松山", "Songshan"],
  ["rmq", "台中", "Taichung"],
  ["tnn", "台南", "Tainan"],
];
export const DIRECT_FLIGHT_PAGES: SitePage[] = DIRECT_FLIGHT_ORIGINS.map(([slug, zh, en]) => ({
  href: `/tools/direct-flights-japan/${slug}` as Route,
  zh: `${zh}直飛日本總表`,
  en: `${en} → Japan nonstop`,
  desc: `從${zh}機場直飛日本有哪些城市、航空公司、飛多久、距離（${slug.toUpperCase()} 直達 直飛總表 航線）`,
}));

export const PAGE_ITEMS: JumpItem[] = [...HOME_SECTIONS, ...SITE_GROUPS.flatMap((g) => g.pages), ...TOOL_PAGES, ...DIRECT_FLIGHT_PAGES, ...POLICY_PAGES].map(pageItem);

/** 多個詞 AND、不分大小寫的「包含」比對；標題開頭符合的排前面 */
export function matchItems(items: JumpItem[], query: string): JumpItem[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return items;
  const scored: { item: JumpItem; score: number }[] = [];
  for (const item of items) {
    const title = item.title.toLowerCase();
    const hay = `${title} ${item.sub} ${item.keywords ?? ""}`.toLowerCase();
    if (!terms.every((t) => hay.includes(t))) continue;
    const score = title.startsWith(terms[0]) ? 0 : title.includes(terms[0]) ? 1 : 2;
    scored.push({ item, score });
  }
  return scored.sort((a, b) => a.score - b.score).map((s) => s.item);
}

// 「找我」一欄（TODO F8，2026-11-26）：外部連結跟 mailto 不是站內 Route，獨立一份；之後 /hire、贊助連結也加在這。
// 原本在頁尾，2026-11-29 頁尾索引拿掉後只剩右上角選單（SiteIndex：首頁 NavBar 抽屜、其他頁 PageMenu）。
export const CONTACT_LINKS: { label: string; en: string; href: string; external?: boolean }[] = [
  // 2026-11-26：跟首頁 Contact 區同一組、同一個順序；API 拿掉（「本站」欄已經有「開發者 · API & MCP」，重複）
  // 信箱 EMAIL 是系統信箱 otemon（使用者 2026-11-30「頁尾跟 JSON-LD 也改 otemon」，之後全站都改成同一個）
  { label: "Email", en: "寫信", href: `mailto:${EMAIL}` },
  { label: "GitHub", en: "kbs0830", href: GITHUB_URL, external: true },
  { label: "Instagram", en: "IG", href: INSTAGRAM_URL, external: true },
];
