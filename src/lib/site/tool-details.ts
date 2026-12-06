import "server-only";
import type { ToolHref } from "@/lib/site/tool-registry";

// 小工具的 server 端細節（2026-12-07，工具頁登記檔整併）：一個工具一筆，key＝tool-registry.ts TOOL_PAGES 的 href（型別 Record<ToolHref, …>：少一筆、多一筆 tsc 都會紅）。
// 名單本身（名稱、分組、Ctrl+K 說明）在 tool-registry.ts——那支會進 client，所以 server 才用的東西都放這裡，client bundle 不會變大。
//
// line：/tools（與 /en/tools）每個工具一句話，也是主題頁自動補進成員時用的那句。用大家真的會搜的字（哪家銀行、税抜、幾坪、7700），一行講完「做什麼」；
//   手機 390px 一行約 22 個全形字，中文不超過這個長度（單元測試會量）；英文那句給 /en/tools 用，只有有英文頁的工具會顯示。

export interface ToolDetail {
  line: { zh: string; en: string };
}

export const TOOL_DETAILS: Record<ToolHref, ToolDetail> = {
  "/tools/jpy": { line: { zh: "日幣換匯哪家銀行便宜、速算卡桌布", en: "Which Taiwan bank sells yen cheapest today" } },
  "/tools/japan-tax": { line: { zh: "日本消費稅換算、退稅門檻試算", en: "Japan consumption tax and tax-free refunds" } },
  "/tools/rent-cost": { line: { zh: "日本租屋初期費用：敷金、礼金、仲介費上限", en: "Move-in cost when renting in Japan" } },
  "/tools/area": { line: { zh: "日本租屋 6 畳幾坪、令和幾年？換算", en: "Tatami, tsubo and Japanese era years" } },
  "/tools/japan-weather": { line: { zh: "9 城現在幾度、這幾天與每月穿什麼", en: "9 cities: temperature now and what to wear" } },
  "/tools/japan-entry": { line: { zh: "入境懶人包：Visit Japan Web、免稅額度", en: "Visit Japan Web and duty-free allowances" } },
  "/tools/jp-holidays": { line: { zh: "日本國定假日、黃金週連假，避開人潮", en: "Japanese holidays and long weekends" } },
  "/tools/plug-check": { line: { zh: "台灣電器帶去日本能用嗎：電壓、插頭", en: "Will your appliances work in Japan" } },
  "/tools/japan-new-year": { line: { zh: "年末年始：銀行、電車、店家哪天休", en: "What is open over Japanese New Year" } },
  "/tools/sakura": { line: { zh: "櫻花何時開：9 城開花與滿開日", en: "Cherry blossom dates in 9 cities" } },
  "/tools/ski-weather": { line: { zh: "二世谷、白馬、藏王、輕井澤現在幾度、降雪預報", en: "Niseko, Hakuba, Zao: temperature and snow" } },
  "/tools/sapporo-snow-festival": { line: { zh: "札幌雪祭×春節：日期重疊與穿著", en: "Sapporo Snow Festival 2027: dates and clothes" } },
  "/tools/fukuoka-day-trips": { line: { zh: "福岡一日遊：太宰府、柳川、門司港怎麼去", en: "Day trips from Fukuoka and how to get there" } },
  "/tools/kanji-jp": { line: { zh: "日文漢字寫法、N5、羅馬字轉換", en: "Japanese kanji forms, N5 cards and romaji" } },
  "/tools/taiwan-fukuoka": { line: { zh: "今天台灣飛福岡的直飛班機、時間、延誤", en: "Today's Taiwan to Fukuoka nonstop flights" } },
  "/airports/khh": { line: { zh: "小港機場接下來一小時的出發、抵達", en: "Kaohsiung airport flights for the next hour" } },
  "/tools/airport-distance": { line: { zh: "兩個機場距離多遠、飛多久、幾點到", en: "Distance, flight time and local arrival time" } },
  "/tools/airport-to-city": { line: { zh: "日本機場到市區多久：福岡、成田、關西", en: "Japanese airport to city: time and fare" } },
  "/tools/metar": { line: { zh: "METAR 天氣電報、Squawk 7700 翻白話", en: "METAR and squawk codes in plain English" } },
  "/tools/flight-poster": { line: { zh: "搭過的航線畫成地圖海報，下載 PNG", en: "Turn your flights into a route-map poster" } },
  "/tools/thsr": { line: { zh: "高鐵待避、交會查詢、車次編號", en: "High-speed rail overtaking and crossings" } },
  "/tools/tra": { line: { zh: "台鐵交會查詢、車次、注音略號、車種辨識", en: "Taiwan Railway crossings and train types" } },
  "/tools/mrt": { line: { zh: "捷運站號、月台、同月台轉乘", en: "Metro station codes, platforms, transfers" } },
  "/tools/new-year-holiday-2027": { line: { zh: "元旦連假 1/1–1/3：國道、台鐵高鐵", en: "New Year holiday 2027 traffic and rail" } },
  "/tools/freeway": { line: { zh: "國道即時路況：哪裡塞、台北到高雄現在開多久", en: "Live freeway traffic and drive times" } },
  "/tools/kaohsiung-transit-live": { line: { zh: "高雄哪裡有 YouBike、捷運有車嗎", en: "Kaohsiung YouBike and metro live status" } },
  "/tools/intercity-bus": { line: { zh: "國道客運：六都＋桃機路線、班次、多久、票價", en: "Highway buses between big cities and fares" } },
  "/tools/election-map": { line: { zh: "選舉地圖：縣市、鄉鎮政黨版圖與投票率", en: "Party maps and turnout by township" } },
  "/tools/water-hardness": { line: { zh: "我家自來水是軟水還是硬水：硬度地圖", en: "Is your tap water soft or hard" } },
  "/tools/kaohsiung-accidents": { line: { zh: "高雄交通事故熱點、時段與肇因", en: "Kaohsiung traffic-accident hot spots" } },
  "/tools/air-travel-stats": { line: { zh: "台灣人去日本有多瘋：訪日旅客逐月", en: "Taiwanese visitors to Japan, month by month" } },
  "/tools/ai-crawlers": { line: { zh: "網站有沒有擋 GPTBot、ClaudeBot 等 AI 爬蟲", en: "Does a site block GPTBot or ClaudeBot" } },
  "/tools/csp": { line: { zh: "CSP、Tunnel、排程 XML、PS1 亂碼檢查", en: "CSP, Tunnel config and other self-host checks" } },
  "/tools/timestamp": { line: { zh: "時間戳記、Base64／JWT、Cron 翻白話", en: "Timestamps, Base64, JWT and cron" } },
  "/tools/vram": { line: { zh: "顯卡跑得動幾 B 模型：本機 LLM 顯存估算", en: "How big an LLM fits on your GPU" } },
  "/tools/power-cost": { line: { zh: "家裡電腦 24 小時架站一年電費 vs VPS", en: "Home server electricity vs a VPS" } },
};

/** 這個工具的細節；不在名單裡回 undefined */
export const toolDetail = (href: string): ToolDetail | undefined => (Object.hasOwn(TOOL_DETAILS, href) ? TOOL_DETAILS[href as ToolHref] : undefined);
