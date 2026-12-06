import type { Route } from "next";
import { GITHUB_URL, HIRE_ENABLED, INSTAGRAM_URL, LINKEDIN_URL, OWNER_NAME, EMAIL } from "@/lib/site/site";
import { JP_WEATHER_CITIES } from "@/lib/travel/weather-cities";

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
  { href: "/#contact", zh: "連絡先", en: "Contact", desc: "Email、GitHub、LinkedIn" },
  // 小工具總覽：選單裡小工具自己有一整區（TOOL_GROUPS 分組）＋「全部說明 →」，不再放進下面的「本站」欄；這裡留著讓 Ctrl+K 搜得到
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
    // 2026-12-03 包 B：原本叫「旅 · Travel」，跟「去日本」工具搞混——這欄是我自己的旅行紀錄（飛過的、住過的、雷達收到的），不是給訪客用的工具
    label: "旅行紀錄 · Travel log",
    labelEn: "Travel log",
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

// 小工具（2026-11-24 決策表 J 系列）：頁尾只放一個「小工具」入口，完整清單在 /tools 總覽、右上角選單跟 Ctrl+K 快速跳轉。
//
// 分類只有這一套（2026-12-03 全站 UI/UX 健檢包 B，使用者選報告建議的 6 組）：右上角選單、/tools（含 /en/tools）、
// 工具頁尾的「同組小工具」、首頁「旅行工具」、日文版一覽全部吃 TOOL_GROUPS。以前選單用 TOOL_KINDS 4 類、/tools 用 OVERVIEW_GROUPS 7 組，
// 同一個台鐵工具一邊叫「旅行」一邊叫「台灣交通」，健檢報告第 1 點「工具找不到」的主因。
// 組照「訪客要做什麼」分，順序固定（搜尋流量最大的去日本兩組在前、小眾的架站在最後），選單跟 /tools 一樣；組內照瀏覽數排（lib/site/tools-overview.ts）。
// note：/tools 組名下面一行「這組給誰、什麼時候用」；topic：這組有一頁主題整理（舊的總覽入口，見下面 TOPIC_PAGES）
export type ToolGroupId = "jp-money" | "jp-trip" | "air" | "transport" | "data" | "dev";
export type ToolHubId = "air" | "japan-guide" | "open-data";
export interface ToolGroup {
  id: ToolGroupId;
  zh: string;
  en: string;
  ja: string;
  note: string;
  noteEn: string;
  topic?: ToolHubId;
}
export const TOOL_GROUPS: ToolGroup[] = [
  { id: "jp-money", zh: "去日本・錢與購物", en: "Japan: money & shopping", ja: "お金・買い物", note: "換日幣、結帳算稅、出境退稅、日本租屋算錢", noteEn: "Exchange yen, work out tax and refunds, budget a rental in Japan" },
  { id: "jp-trip", zh: "去日本・天氣與行程", en: "Japan: weather & trips", ja: "天気・旅の準備", note: "天氣穿搭、入境、連假與店休、季節活動、插頭、日文", noteEn: "Weather and what to wear, entry rules, holidays, seasonal events, plugs", topic: "japan-guide" },
  { id: "air", zh: "飛機與機場", en: "Flights & airports", ja: "飛行機・空港", note: "今天的班機、機場距離、到市區、機場天氣與雷達代碼", noteEn: "Today's flights, airport distances, airport to city, airport weather codes", topic: "air" },
  { id: "transport", zh: "台灣交通", en: "Taiwan transport", ja: "台湾の交通", note: "高鐵、台鐵、捷運、國道客運：班次、交會、站號、票價", noteEn: "High-speed rail, railway, metro and highway buses" },
  { id: "data", zh: "台灣資料地圖", en: "Taiwan data maps", ja: "台湾のデータ地図", note: "政府開放資料做成的地圖與統計", noteEn: "Maps and charts built from government open data", topic: "open-data" },
  { id: "dev", zh: "架站・寫程式", en: "Web & dev", ja: "サイト運営・開発", note: "自己架站、寫程式時順手的檢查、換算、估算", noteEn: "Checks, converters and estimates for running a site and writing code" },
];
export const toolGroup = (id: ToolGroupId): ToolGroup => TOOL_GROUPS.find((g) => g.id === id)!;

// 一個工具一筆，/tools、選單、排序統計、sitemap、Ctrl+K 都吃它。新增工具：挑一組、寫上線日，tools-overview.ts 補一句話（單元測試會擋漏掉的）。
// 同一組裡的順序＝沒有瀏覽資料時的順序，也是工具頁尾「同組小工具」挑的順序。
// added：第一次上線的日子（git 第一次出現頁面的那天；合併來的工具算最早那個）。「新」標籤只給 NEW_DAYS 天內上線的（tools-overview.ts），不再手動標、不會忘了拿掉。
// desc 也拿來搜尋，把大家可能打的字寫進去（例如「畳」「坪」「令和」）。不一定在 /tools/ 底下（小港機場航班動態是 /airports/khh）。
// 2026-11-30 合併三組（UA 判斷併進爬蟲檢查、N5 卡片併進日文漢字、航班時差併進機場距離，舊網址轉址見 next.config.ts）；
// 2026-12-02 日本 9 城天氣合成 /tools/japan-weather（城市頁網址照舊，見 WEATHER_CITY_PAGES）。
export const TOOL_PAGES: (SitePage & { group: ToolGroupId; added: string })[] = [
  { group: "jp-money", added: "2026-11-24", href: "/tools/jpy", zh: "日幣換匯比價", en: "JPY", desc: "台銀、玉山日幣牌價，換一筆台幣各家差多少、現在算便宜還是貴；也能把今天的匯率做成日圓換台幣速算卡，存成手機桌布" },
  { group: "jp-money", added: "2026-11-24", href: "/tools/japan-tax", zh: "日本消費稅・退稅", en: "Tax", desc: "含稅未稅、8%／10% 換算，順便換成台幣；2026 年 11 月新制退稅試算：稅抜 5,000 日圓門檻、預計退多少、出境海關確認的 90 天期限（先付含稅、出境再退）" },
  { group: "jp-money", added: "2026-12-02", href: "/tools/rent-cost", zh: "日本租屋初期費用", en: "Rent Cost", desc: "日本租屋初期費用試算：敷金、礼金、仲介手数料（含稅，照法定上限檢查）、保証会社、火災保険、鍵交換、前家賃加總，算出要先準備多少日圓（賃貸 初期費用）" },
  { group: "jp-money", added: "2026-11-29", href: "/tools/area", zh: "日本換算：坪畳・元號", en: "Area", desc: "日本租屋 6畳是幾坪？坪、畳、平方公尺、平方呎互相換算，畳可選京間、江戸間，還能算每坪租金；另有令和、平成、昭和、大正、明治跟西元、民國互相換算，順便看干支生肖（R8、H31 一次看懂）" },

  { group: "jp-trip", added: "2026-11-24", href: "/tools/japan-weather", zh: "日本天氣與穿搭", en: "Japan Weather", desc: "福岡、大阪、東京、札幌、沖繩、京都、名古屋、廣島、仙台 9 個城市現在幾度、體感幾度、跟高雄差多少，這幾天最高最低溫與穿搭，每月穿什麼、幾月去最好（切換城市、9 城今天溫度一覽）" },
  { group: "jp-trip", added: "2026-12-02", href: "/tools/japan-entry", zh: "日本入境懶人包", en: "Japan Entry", desc: "Visit Japan Web 出發前清單（可勾選）、海關申報、酒菸香水與現金的免稅額度、不能帶的東西，每項附日本官方來源與更新日" },
  { group: "jp-trip", added: "2026-11-30", href: "/tools/jp-holidays", zh: "日本祝日・連假", en: "JP Holidays", desc: "日本國定假日、振替休日、黃金週、銀色週、年末年始連假幾天（2022–2099 年，依祝日法算），規劃旅行避開人潮與店休" },
  { group: "jp-trip", added: "2026-11-30", href: "/tools/plug-check", zh: "出國電器相容檢查", en: "Plug Check", desc: "吹風機、筆電、電鍋能帶去日本用嗎？電壓、頻率（東西日本不同）、插頭型號，要不要變壓器或轉接頭" },
  { group: "jp-trip", added: "2026-12-02", href: "/tools/japan-new-year", zh: "日本年末年始", en: "New Year", desc: "12/29–1/3 日本跨年店家有開嗎：官廳、銀行、郵局、電車、百貨超商、神社初詣，逐日卡片，法令與官方公告標出處、標資料查證日" },
  { group: "jp-trip", added: "2026-12-02", href: "/tools/sakura", zh: "日本櫻花開花時間", en: "Sakura", desc: "2027 日本櫻花什麼時候開？福岡、大阪、東京、京都、札幌、沖繩 9 個城市的開花日與滿開日（氣象廳平年值），建議賞櫻日期、官方預測連結" },
  { group: "jp-trip", added: "2026-12-02", href: "/tools/ski-weather", zh: "滑雪場天氣", en: "Ski Weather", desc: "二世谷、白馬、藏王、輕井澤山上現在幾度、未來 3 天降雪幾公分，滑雪怎麼穿、雪季幾月、藏王樹冰、從台灣怎麼去" },
  { group: "jp-trip", added: "2026-12-02", href: "/tools/sapporo-snow-festival", zh: "札幌雪祭 × 春節 2027", en: "Snow Festival", desc: "2027 札幌雪祭 2/4～2/11（官網）與台灣春節連假 2/4～2/10 重疊幾天、日本當週放不放假；北海道 12～2 月氣溫、穿什麼、日出日落、從台灣怎麼飛（標查證日）" },
  { group: "jp-trip", added: "2026-12-02", href: "/tools/fukuoka-day-trips", zh: "福岡一日遊交通", en: "Day Trips", desc: "博多、天神到太宰府、柳川、門司港、糸島怎麼去：交通方式、大約時間、適合半天或一天，附官方查詢連結" },
  { group: "jp-trip", added: "2026-11-25", href: "/tools/kanji-jp", zh: "日文漢字・羅馬字", en: "Kanji", desc: "繁體轉日文寫法（學→学、發→発）；N5 漢字每日卡片＋10 題小測驗（進度只存在瀏覽器）；日文姓名假名轉羅馬字：護照式、標準ヘボン式、訓令式（辦護照、訂機票填英文名）" },

  { group: "air", added: "2026-11-24", href: "/tools/taiwan-fukuoka", zh: "台灣⇄福岡直飛", en: "TW⇄FUK", desc: "今天台灣各機場跟福岡之間的直飛班機、時間、狀態" },
  { group: "air", added: "2026-12-02", href: "/airports/khh", zh: "小港機場航班動態", en: "KHH Flights", desc: "高雄小港機場接下來一小時的出發、抵達航班，延誤、取消，今天起降時間與每小時班次、常飛航點、捷運交通（高雄國際機場 KHH 航班查詢）" },
  { group: "air", added: "2026-11-24", href: "/tools/airport-distance", zh: "機場距離・抵達時間", en: "Distance", desc: "兩個機場代碼算大圓距離、大概飛多久；起飛當地時間加飛行時間，算降落地幾點到、隔不隔天（時差）" },
  { group: "air", added: "2026-12-02", href: "/tools/airport-to-city", zh: "日本機場到市區", en: "Airport to City", desc: "福岡機場到博多幾分鐘？成田、羽田、關西、中部、新千歲、那霸到市區的地鐵、電車、單軌、巴士大概時間與票價（附官方來源、更新日）" },
  { group: "air", added: "2026-11-29", href: "/tools/metar", zh: "METAR・Squawk 解讀", en: "METAR", desc: "貼上機場天氣電報，逐欄翻成白話：風、能見度、雲底、氣溫、氣壓，還有 VFR／IFR 分類（本地解碼）；另有雷達上 4 位數轉頻碼：7500 劫機、7600 通訊失效、7700 緊急、1200 VFR 各代表什麼" },
  { group: "air", added: "2026-11-29", href: "/tools/flight-poster", zh: "飛行紀錄海報", en: "Poster", desc: "貼上搭過的航線，畫成一張航線地圖海報，下載 PNG／SVG（資料不上傳）" },

  { group: "transport", added: "2026-12-02", href: "/tools/thsr", zh: "高鐵待避・交會・車次", en: "THSR", desc: "高鐵慢車在哪一站停等快車、被幾班超過？輸入車次看待避站、沿途幾點幾分會跟哪些車交會（現在模式：接下來 10 分鐘），車次編號單數南下、四位數是什麼班次（依高鐵表定時刻推算，標時刻表日期）" },
  { group: "transport", added: "2026-12-02", href: "/tools/tra", zh: "台鐵小工具", en: "Taiwan Railway", desc: "輸入車次看這班車沿途幾點幾分在哪裡跟哪些列車交會、被誰超車（每日時刻表＋官方里程推算）；輸入車次看是自強號、莒光號還是區間車與順逆行；車站注音電報略號（臺北ㄊㄞ、臺中ㄊㄓ）；辨識普悠瑪、太魯閣、EMU3000、推拉式自強號、區間快車" },
  { group: "transport", added: "2026-12-02", href: "/tools/mrt", zh: "捷運：站號・月台・平行轉乘", en: "Metro", desc: "查 BL12、R10 是哪一站（台北＋高雄站號規則）、每站島式或側式月台、台北古亭東門西門同月台怎麼換線，每項附出處" },
  { group: "transport", added: "2026-12-07", href: "/tools/new-year-holiday-2027", zh: "2027 元旦連假交通", en: "New Year Holiday", desc: "元旦連假 1/1–1/3：國道高乘載管制、收費優惠與匝道封閉，台鐵加開 139 列次、高鐵加開 74 班次，12/31 跨年到 1/3 收假逐日時間軸，標官方出處與查證日；連假後自動改導向春節" },
  { group: "transport", added: "2026-12-06", href: "/tools/freeway", zh: "國道即時路況", en: "Freeway Traffic", desc: "國道現在哪裡塞：全國壅塞段數、最慢路段排行（可排序）、國 1 與國 3 南下北上壅塞條，台北到新竹、台中、嘉義、高雄現在開車大約多久（交通部 TDX，每 5 分鐘更新）" },
  { group: "transport", added: "2026-12-06", href: "/tools/kaohsiung-transit-live", zh: "高雄捷運到站・YouBike 即時", en: "KHH Live", desc: "高雄 YouBike 全市現在幾站有車、幾站空了，高科大各校區、主要捷運站、駁二附近的站況，可借排行與離我最近（定位只在瀏覽器算）；高雄捷運紅橘線與環狀輕軌到站概況（交通部 TDX，每 3～5 分鐘更新）" },
  { group: "transport", added: "2026-12-02", href: "/tools/intercity-bus", zh: "國道客運路線班次票價", en: "Intercity Bus", desc: "六都與桃園機場之間的國道客運有哪些路線：台北到台中、台北到高雄、台北到機場一天幾班、要多久、票價多少、首末班，統聯・國光・和欣等業者路線可排序（客運時刻表，政府開放資料）" },

  { group: "data", added: "2026-11-29", href: "/tools/election-map", zh: "台灣選舉地圖", en: "Election Map", desc: "縣市長、總統、立委、議員、村里長、公投的政黨版圖與投票率，點進每個縣市看鄉鎮市區（中選會開放資料）" },
  { group: "data", added: "2026-12-02", href: "/tools/water-hardness", zh: "台灣自來水硬度地圖", en: "Water Hardness", desc: "我家的水是軟水還是硬水？選縣市鄉鎮看台水公布的自來水總硬度、分類與法定上限（300 mg/L），341 個鄉鎮市區，沒有資料的地方不猜" },
  { group: "data", added: "2026-11-30", href: "/tools/kaohsiung-accidents", zh: "高雄交通事故地圖", en: "Kaohsiung Accidents", desc: "警政署 A1／A2 逐案資料：高雄 2018 起的事故熱點地圖與排行、一天與一週的時段、警方初判肇因、涉入車種（排除座標填錯的事故）" },
  { group: "data", added: "2026-11-30", href: "/tools/air-travel-stats", zh: "台日航空旅客統計", en: "Air Travel Stats", desc: "台灣人去日本有多瘋？訪日台灣旅客逐月（2003 起）跟台灣機場國際線旅客逐年（2016 起），疫情後各自回到哪裡（民航局＋日本政府観光局）" },

  { group: "dev", added: "2026-11-24", href: "/tools/ai-crawlers", zh: "爬蟲檢查", en: "Crawlers", desc: "網站的 robots.txt 擋了 GPTBot、ClaudeBot 哪些 AI 爬蟲；貼一串 User-Agent 判斷是瀏覽器、搜尋引擎還是爬蟲" },
  { group: "dev", added: "2026-11-26", href: "/tools/csp", zh: "自架網站檢查", en: "CSP", desc: "貼上 Content-Security-Policy 逐條解釋、標出 unsafe-inline 風險；另有 Cloudflare Tunnel config、排程工作 XML（72 小時上限）、PowerShell 亂碼（BOM）、Tailwind v4 變數寫法檢查" },
  { group: "dev", added: "2026-11-29", href: "/tools/timestamp", zh: "時間戳記・Base64・Cron", en: "Timestamp", desc: "Unix 時間戳記（秒、毫秒）跟日期互換，顯示 UTC、台北、東京時間；Base64、URL 編碼解碼與 JWT 解碼；Cron 表達式翻成白話、列出下 5 次執行時間" },
  { group: "dev", added: "2026-11-25", href: "/tools/vram", zh: "顯存計算機", en: "VRAM", desc: "顯卡跑得動幾 B 模型？選顯存、量化、context 估算本機 LLM 要多少 VRAM" },
  { group: "dev", added: "2026-11-25", href: "/tools/power-cost", zh: "架站電費", en: "Power", desc: "家裡電腦 24 小時開機一年多少電費、跟租 VPS 比划不划算" },
];

// 主題頁（2026-12-03 包 B 之前叫「總覽入口」）：機場與航班、日本旅行指南、台灣開放資料。
// 包 B 起 /tools 跟選單不再把它們當一個工具（以前要多點一層才到工具），成員直接列在對應的組裡；
// 網址保留給搜尋（有曝光、有常見問答、有「也可以看」的直飛總表等），內容在 lib/site/tool-hubs.ts，/tools 組標題旁有一個連結過去。
export const HUB_HREF: Record<ToolHubId, Route> = {
  air: "/tools/air-tools" as Route,
  "japan-guide": "/tools/japan-guide" as Route,
  "open-data": "/tools/open-data" as Route,
};
export const TOPIC_PAGES: (SitePage & { group: ToolGroupId })[] = [
  { group: "air", href: "/tools/air-tools", zh: "機場與航班", en: "Airports & Flights", desc: "高雄小港機場航班動態、台灣飛福岡直飛班機、機場距離與抵達時間、日本機場到市區怎麼去、METAR 天氣電報與 Squawk 轉頻碼解讀、飛行紀錄海報；查班機、算航程、讀懂機場資訊的工具都在這裡" },
  { group: "jp-trip", href: "/tools/japan-guide", zh: "日本旅行指南", en: "Japan Travel Guide", desc: "日本入境懶人包、年末年始店家有沒有開、福岡一日遊交通、札幌雪祭、櫻花開花時間、日本國定假日與連假、台灣電器能不能帶去日本用；排行程、打包、避人潮前看的整理" },
  { group: "data", href: "/tools/open-data", zh: "台灣開放資料", en: "Taiwan Open Data", desc: "政府開放資料做成的地圖與統計：台灣選舉地圖、自來水硬度地圖、高雄交通事故熱點地圖、訪日台灣旅客與機場旅客統計" },
];

// 9 個城市的天氣穿搭頁（2026-12-02）：不在 TOOL_PAGES（那邊一個工具一筆，總覽、選單、排序統計都吃它），
// 但 Ctrl+K 搜「福岡」「札幌」要找得到、城市頁的 JSON-LD／頁名／Markdown 版要查得到名稱，所以另放一份。
// 網址照舊（/tools/fukuoka-weather 等，每月頁 /tools/fukuoka-weather/3 也在），sitemap 另外列。
export const WEATHER_CITY_PAGES: (SitePage & { group: ToolGroupId })[] = JP_WEATHER_CITIES.map((c) => ({
  group: "jp-trip",
  href: `/tools/${c.slug}` as Route,
  zh: c.id === "fk" ? "福岡穿搭" : `${c.zh}天氣穿搭`,
  en: `${c.en} Weather`,
  desc: `${c.zh}現在幾度、體感幾度、跟高雄差多少，接下來幾天最高最低溫，每月平均氣溫與穿搭、幾月去最好，現在去${c.zh}要穿什麼（${c.ja} 天気 服装）`,
}));

/** 工具頁的網址對照（工具＋主題頁＋城市頁）：頁面層級的查表用（JSON-LD、頁名、Markdown 版、同組小工具） */
export const ALL_TOOL_PAGES: (SitePage & { group: ToolGroupId; added?: string })[] = [...TOOL_PAGES, ...TOPIC_PAGES, ...WEATHER_CITY_PAGES];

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

// 日本幾月去（2026-12-07）：索引＋12 個月頁（/tools/japan-month/3）。不在 TOOL_PAGES（那邊一個工具一筆，/tools 總覽、排序統計都吃它，由總覽那邊的工人另外決定要不要列），
// 所以 Ctrl+K 搜「幾月」「1月 日本」先靠這裡找得到；sitemap 在 app/sitemap.ts 另外列。
export const JAPAN_MONTH_PAGES: SitePage[] = [
  { href: "/tools/japan-month" as Route, zh: "日本幾月去", en: "Japan by Month", desc: "日本 1～12 月去哪裡、穿什麼：9 個城市的平均氣溫與穿著、這個月的活動、日本連假、從台灣直飛多久（1月 日本 去哪裡 幾月去最好 旅遊旺季）" },
  ...Array.from({ length: 12 }, (_, i) => ({
    href: `/tools/japan-month/${i + 1}` as Route,
    zh: `${i + 1} 月去日本`,
    en: `Japan in month ${i + 1}`,
    desc: `${i + 1}月 日本 去哪裡、穿什麼、天氣、連假、櫻花、雪、直飛（${i + 1} 月 日本旅遊）`,
  })),
];

export const PAGE_ITEMS: JumpItem[] = [...HOME_SECTIONS, ...SITE_GROUPS.flatMap((g) => g.pages), ...TOOL_PAGES, ...TOPIC_PAGES, ...WEATHER_CITY_PAGES, ...JAPAN_MONTH_PAGES, ...DIRECT_FLIGHT_PAGES, ...POLICY_PAGES].map(pageItem);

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
  { label: "LinkedIn", en: "LinkedIn", href: LINKEDIN_URL, external: true },
  { label: "Instagram", en: "IG", href: INSTAGRAM_URL, external: true },
];
