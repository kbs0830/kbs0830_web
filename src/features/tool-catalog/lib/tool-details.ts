import "server-only";
import type { MetadataRoute, Route } from "next";
import { JAPAN_MONTH_PAGES, type ToolHref } from "@/shared/registry/tool-registry";
import { allRouteSlugs } from "@/features/airport-distance/lib/popular-routes";
import { originSlugs } from "@/features/direct-flights-japan/lib/direct-flights-japan";
import { AIRPORT_SLUGS } from "@/features/airport-to-city/lib/airport-city";
import { MONTHS } from "@/features/japan-weather/lib/fukuoka-climate";
import { JP_WEATHER_CITIES } from "@/shared/registry/weather-cities";
import { TW_CITIES } from "@/shared/registry/taiwan-cities";
import { SKI_RESORT_IDS } from "@/features/ski-weather/lib/ski-resorts";
import { SITE_URL } from "@/shared/site/site";
import { mergeFaq, type FaqItem } from "@/shared/registry/faq-sources";
import { AIRPORT_DISTANCE_FAQ } from "@/features/airport-distance/lib/faq";
import { AIRPORT_TO_CITY_FAQ } from "@/features/airport-to-city/lib/faq";
import { AIR_TRAVEL_STATS_FAQ } from "@/features/air-travel-stats/lib/faq";
import { FLIGHT_NUMBER_FAQ } from "@/features/flight-number/lib/faq";
import { AI_CRAWLERS_FAQ } from "@/features/ai-crawlers/lib/faq";
import { AREA_FAQ } from "@/features/area/lib/faq";
import { CSP_FAQ } from "@/features/csp/lib/faq";
import { ELECTION_MAP_FAQ } from "@/features/election-map/lib/faq";
import { FLIGHT_POSTER_FAQ } from "@/features/flight-poster/lib/faq";
import { FREEWAY_FAQ } from "@/features/freeway/lib/faq";
import { FREEWAY_HOLIDAY_FAQ } from "@/features/freeway-holiday/lib/faq";
import { FUKUOKA_DAY_TRIPS_FAQ } from "@/features/travel-guides/lib/faq-day-trips";
import { HUB_FAQ as INTERCITY_BUS_FAQ } from "@/features/intercity-bus/lib/intercity-bus";
import { JAPAN_EARTHQUAKE_FAQ } from "@/features/japan-earthquake/lib/faq";
import { JAPAN_ENTRY_FAQ } from "@/features/travel-guides/lib/faq-japan-entry";
import { JAPAN_NEW_YEAR_FAQ } from "@/features/japan-new-year/lib/faq";
import { JAPAN_TAX_FAQ } from "@/features/japan-tax/lib/faq";
import { JAPAN_WEATHER_FAQ } from "@/features/japan-weather/lib/faq";
import { JPY_FAQ } from "@/features/jpy/lib/faq";
import { JP_HOLIDAYS_FAQ } from "@/features/jp-holidays/lib/faq";
import { JAPAN_COMPARE_FAQ } from "@/features/japan-compare/lib/faq";
import { LEAVE_PLANNER_FAQ } from "@/features/leave-planner/lib/faq";
import { TYPHOON_FLIGHTS_FAQ } from "@/features/typhoon-flights/lib/faq";
import { KHH_PUNCTUALITY_FAQ } from "@/features/khh-punctuality/lib/faq";
import { KANJI_JP_FAQ } from "@/features/kanji-jp/lib/faq";
import { KAOHSIUNG_ACCIDENTS_FAQ } from "@/features/kaohsiung-accidents/lib/faq";
import { KHH_TRANSIT_FAQ } from "@/features/kaohsiung-transit-live/lib/khh-faq";
import { METAR_FAQ } from "@/features/metar/lib/faq";
import { MRT_FAQ } from "@/features/mrt/lib/faq";
import { NYH_FAQ } from "@/features/new-year-holiday-2027/lib/new-year-holiday";
import { PLUG_CHECK_FAQ } from "@/features/plug-check/lib/faq";
import { TAIWAN_CUSTOMS_FAQ } from "@/features/taiwan-customs/lib/faq";
import { POWER_BANK_FAQ } from "@/features/power-bank/lib/faq";
import { LUGGAGE_RULES_FAQ } from "@/features/luggage-rules/lib/faq";
import { MY_TRIP_FAQ } from "@/features/my-trip/lib/faq";
import { JAPAN_INTERCITY_FAQ } from "@/features/japan-intercity/lib/faq";
import { JR_PASS_FAQ } from "@/features/jr-pass/lib/faq";
import { FUKUOKA_GARBAGE_FAQ } from "@/features/fukuoka-garbage/lib/faq";
import { FUKUOKA_TRANSIT_PASS_FAQ } from "@/features/fukuoka-transit-pass/lib/faq";
import { TW_JP_PARCEL_FAQ } from "@/features/tw-jp-parcel/lib/faq";
import { RENT_COST_FAQ } from "@/features/rent-cost/lib/faq";
import { JAPAN_HOME_COST_FAQ } from "@/features/japan-home-cost/lib/faq";
import { JAPAN_LIVING_COST_FAQ } from "@/features/japan-living-cost/lib/faq";
import { SNOW_FAQ } from "@/features/sapporo-snow-festival/lib/sapporo-snow-festival";
import { TAIWAN_FUKUOKA_FAQ } from "@/features/taiwan-fukuoka/lib/faq";
import { TW_JP_ROUTE_CHANGES_FAQ } from "@/features/tw-jp-route-changes/lib/faq";
import { THSR_FAQ } from "@/features/thsr/lib/faq";
import { TIMESTAMP_FAQ } from "@/features/timestamp/lib/faq";
import { TRA_FAQ } from "@/features/tra/lib/tra-faq";
import { TRA_JA_FAQ } from "@/features/tra/lib/faq-ja";
import { THSR_JA_FAQ } from "@/features/thsr/lib/faq-ja";
import { VRAM_FAQ } from "@/features/vram/lib/faq";
import { WATER_FAQ } from "@/features/water-hardness/lib/faq";
import { JAPAN_STAYS_FAQ } from "@/features/japan-stays/lib/faq";
import { JAPAN_VISITED_FAQ } from "@/features/japan-visited/lib/faq";
import { KOYO_FAQ } from "@/features/koyo/lib/faq";
import { sakuraFaq } from "@/features/sakura/lib/sakura-faq";
import { skiOverviewFaq } from "@/features/ski-weather/lib/ski-faq";

// 小工具的 server 端細節（2026-12-07，工具頁登記檔整併）：一個工具一筆，key＝tool-registry.ts TOOL_PAGES 的 href（型別 Record<ToolHref, …>：少一筆、多一筆 tsc 都會紅）。
// 名單本身（名稱、分組、Ctrl+K 說明）在 tool-registry.ts——那支會進 client，所以 server 才用的東西都放這裡，client bundle 不會變大。
//
// line：/tools（與 /en/tools）每個工具一句話，也是主題頁自動補進成員時用的那句。用大家真的會搜的字（哪家銀行、税抜、幾坪、7700），一行講完「做什麼」；
//   手機 390px 一行約 22 個全形字，中文不超過這個長度（單元測試會量）；英文那句給 /en/tools 用，只有有英文頁的工具會顯示。
// sitemap：這個工具頁在 sitemap.xml 的更新頻率與優先度，沒寫＝每週、0.6（DEFAULT_SITEMAP）。
// faq：常見問答（features/tool-catalog/lib/tool-faq.ts 從這裡組 TOOL_FAQ）；寫法規則見那支開頭。
// llms：llms.txt「工具常見問答」該工具段落後面多加的一段，沒有就不寫。
// subPages：工具底下的子頁（城市頁、每月頁、雪場頁…），app/sitemap.ts 自動展開，不用再去 sitemap.ts 加。英文、日文版照 shared/i18n/config.ts 自動補。

type Freq = NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
export interface SitemapPage {
  path: Route;
  changeFrequency: Freq;
  priority: number;
}
const sp = (path: string, changeFrequency: Freq, priority: number): SitemapPage => ({ path: path as Route, changeFrequency, priority });
export const DEFAULT_SITEMAP = { changeFrequency: "weekly", priority: 0.6 } as const satisfies Omit<SitemapPage, "path">;

export interface ToolDetail {
  /** 第一次上線的日子（git 第一次出現頁面的那天；合併來的工具算最早那個）。「新」標籤只給 NEW_DAYS 天內上線的（tools-overview.ts），不用手動標、不會忘了拿掉 */
  added: string;
  line: { zh: string; en: string };
  sitemap?: Omit<SitemapPage, "path">;
  subPages?: () => SitemapPage[];
  /** 常見問答（工具頁底部、FAQPage JSON-LD、llms.txt、Markdown 版共用）；內容放工具自己的 features/<工具>/lib/faq.ts */
  faq?: FaqItem[];
  /** llms.txt 這個工具的問答後面多加的一段（例：日本天氣穿搭列出 9 個城市頁） */
  llms?: () => string;
  /**
   * 季節工具（2026-12-10 清單合併）：from～to（MM-DD，跨年也行，例 12-01～01-04）之內在 /tools 照常一張卡，
   * 季節外收成 parent 卡片底下的小連結（網址、sitemap、內容都不動，Ctrl+K 照樣找得到）。
   * 「今天」用 toolsToday()（資料裡最新的台灣日期，prerender 不能讀現在時間），所以每次部署才會換；選單是靜態的，不跟著收。
   * parent 必須是平常就在清單上的主卡（不是別人的子頁；tool-registry.test 會擋）。
   */
  season?: { from: string; to: string; parent: ToolHref };
  /** 當主卡底下的小連結時顯示的短名（TOOL_CHILD_PAGES 的子頁、season 季節外的工具才需要；手機一行要放得下 3 個，所以每個 ≤ 6 個全形字） */
  short?: { zh: string; en: string };
}

export const TOOL_DETAILS: Record<ToolHref, ToolDetail> = {
  "/tools/jpy": { added: "2026-11-24", line: { zh: "日幣換匯哪家銀行便宜、速算卡桌布", en: "Which Taiwan bank sells yen cheapest today" }, faq: JPY_FAQ },
  "/tools/japan-tax": { added: "2026-11-24", line: { zh: "日本消費稅換算、退稅門檻試算", en: "Japan consumption tax and tax-free refunds" }, faq: JAPAN_TAX_FAQ },
  "/tools/japan-home-cost": { added: "2026-12-10", line: { zh: "日本買房：交屋雜費、每年稅金與管理費", en: "Closing and yearly costs of a home in Japan" }, faq: JAPAN_HOME_COST_FAQ },
  "/tools/japan-living-cost": { added: "2026-12-12", line: { zh: "留學、打工度假每月預算與國保年金", en: "Monthly budget for studying in Japan" }, faq: JAPAN_LIVING_COST_FAQ },
  "/tools/rent-cost": { added: "2026-12-02", line: { zh: "日本租屋初期費用：敷金、礼金、仲介費上限", en: "Move-in cost when renting in Japan" }, faq: RENT_COST_FAQ },
  "/tools/area": { added: "2026-11-29", line: { zh: "日本租屋 6 畳幾坪、令和幾年？換算", en: "Tatami, tsubo and Japanese era years" }, faq: AREA_FAQ },
  "/tools/japan-weather": {
    added: "2026-11-24",
    line: { zh: "13 城現在幾度、這幾天與每月穿什麼", en: "13 cities: temperature now and what to wear" },
    faq: JAPAN_WEATHER_FAQ,
    subPages: () => [
      // 9 個城市頁網址照舊（2026-12-02 合成一個入口，城市頁不能掉），每城另有每月穿搭 12 頁（/tools/fukuoka-weather/3），13 城共 156 頁
      ...JP_WEATHER_CITIES.map((c) => sp(`/tools/${c.slug}`, "weekly", 0.6)),
      ...JP_WEATHER_CITIES.flatMap((c) => MONTHS.map((m) => sp(`/tools/${c.slug}/${m}`, "monthly", 0.5))),
      // 台北・台中・高雄（2026-12-08，日本から台湾へ来る人向け）：3 城各 1＋12 頁，共 39 頁；瀏覽數也算進這個工具
      ...TW_CITIES.map((c) => sp(`/tools/${c.slug}`, "weekly", 0.6)),
      ...TW_CITIES.flatMap((c) => MONTHS.map((m) => sp(`/tools/${c.slug}/${m}`, "monthly", 0.5))),
    ],
    llms: () => `城市頁（每城另有每月穿搭 12 頁，網址加 /1～/12）：${JP_WEATHER_CITIES.map((c) => `[${c.zh}](${SITE_URL}/tools/${c.slug})`).join("、")}；台灣城市（給來台灣的日本人，另有日文版）：${TW_CITIES.map((c) => `[${c.zh}](${SITE_URL}/tools/${c.slug})`).join("、")}`,
  },
  "/tools/my-trip": { added: "2026-12-09", line: { zh: "填日期與城市，一頁看天氣、連假、匯率", en: "One page for your Japan trip dates" }, faq: MY_TRIP_FAQ },
  "/tools/japan-entry": { added: "2026-12-02", short: { zh: "日本入境", en: "Japan entry" }, line: { zh: "入境懶人包：Visit Japan Web、免稅額度", en: "Visit Japan Web and duty-free allowances" }, faq: JAPAN_ENTRY_FAQ },
  "/tools/japan-earthquake": {
    added: "2026-12-08",
    line: { zh: "日本最新地震：震度、震央、電車會停嗎", en: "Latest Japan earthquakes for travelers" },
    faq: JAPAN_EARTHQUAKE_FAQ,
    sitemap: { changeFrequency: "hourly", priority: 0.7 }, // 即時資料（伺服器最快 3 分鐘更新）
  },
  "/tools/typhoon-flights": {
    added: "2026-12-12",
    short: { zh: "颱風停飛", en: "Typhoon flights" },
    line: { zh: "颱風來了，小港取消幾班、福岡航線", en: "Typhoons and cancelled flights at KHH" },
    faq: TYPHOON_FLIGHTS_FAQ,
    sitemap: { changeFrequency: "hourly", priority: 0.6 }, // 即時資料（伺服器最快 3 分鐘更新）
  },
  "/tools/khh-punctuality": { added: "2026-12-12", line: { zh: "小港準點率：哪家航空、哪條日本線最準", en: "KHH on-time rates by airline and route" }, sitemap: { changeFrequency: "daily", priority: 0.6 }, faq: KHH_PUNCTUALITY_FAQ },
  "/tools/jp-holidays": { added: "2026-11-30", line: { zh: "日本國定假日、黃金週連假，避開人潮", en: "Japanese holidays and long weekends" }, faq: JP_HOLIDAYS_FAQ },
  "/tools/japan-compare": { added: "2026-12-14", line: { zh: "春節去日本哪個城市：氣候、直飛、人潮並排", en: "Compare Japanese cities for Lunar New Year" }, faq: JAPAN_COMPARE_FAQ },
  "/tools/leave-planner": { added: "2026-12-10", line: { zh: "請幾天假連休幾天，日本人潮一起標", en: "Days off per leave day, with Japan crowds" }, faq: LEAVE_PLANNER_FAQ },
  "/tools/taiwan-customs": { added: "2026-12-08", short: { zh: "回台免稅", en: "Taiwan customs" }, line: { zh: "從日本帶回台灣：菸酒免稅額、禁帶品", en: "Taiwan duty-free allowance coming home" }, faq: TAIWAN_CUSTOMS_FAQ },
  "/tools/power-bank": { added: "2026-12-08", short: { zh: "行動電源", en: "Power banks" }, line: { zh: "行動電源上飛機：算 Wh、限帶 2 顆", en: "Power banks on planes: Wh, limits, rules" }, faq: POWER_BANK_FAQ },
  "/tools/luggage-rules": { added: "2026-12-09", line: { zh: "能不能帶：手提、託運、入境三關", en: "What you can pack: cabin, hold, customs" }, faq: LUGGAGE_RULES_FAQ },
  "/tools/japan-intercity": { added: "2026-12-08", line: { zh: "城市間坐車要多久、福岡一日遊", en: "Japan city-to-city times and Fukuoka day trips" }, faq: mergeFaq(JAPAN_INTERCITY_FAQ, FUKUOKA_DAY_TRIPS_FAQ) },
  "/tools/fukuoka-transit-pass": { added: "2026-12-12", short: { zh: "福岡票券", en: "Fukuoka pass" }, line: { zh: "福岡交通票券划算嗎：一日券、封頂", en: "Is a Fukuoka transit pass worth it" }, faq: FUKUOKA_TRANSIT_PASS_FAQ },
  "/tools/tw-jp-parcel": { added: "2026-12-12", short: { zh: "寄日本包裹", en: "TW-JP parcel" }, line: { zh: "台灣寄日本：EMS、航空、海運運費", en: "Parcel from Taiwan to Japan: EMS, air, sea" }, faq: TW_JP_PARCEL_FAQ },
  "/tools/fukuoka-garbage": { added: "2026-12-12", short: { zh: "福岡垃圾", en: "Fukuoka garbage" }, line: { zh: "福岡垃圾怎麼丟：分類、時間、袋子", en: "How to sort and dispose of garbage in Fukuoka" }, faq: FUKUOKA_GARBAGE_FAQ },
  "/tools/jr-pass": { added: "2026-12-09", short: { zh: "JR Pass", en: "JR Pass" }, line: { zh: "JR Pass 划算嗎：單買 vs 地區券", en: "Is a JR Pass worth it for your route" }, faq: JR_PASS_FAQ },
  "/tools/plug-check": { added: "2026-11-30", line: { zh: "台灣電器帶去日本能用嗎：電壓、插頭", en: "Will your appliances work in Japan" }, faq: PLUG_CHECK_FAQ },
  "/tools/japan-new-year": { added: "2026-12-02", short: { zh: "年末年始", en: "New Year" }, line: { zh: "年末年始：銀行、電車、店家哪天休", en: "What is open over Japanese New Year" }, faq: JAPAN_NEW_YEAR_FAQ, season: { from: "12-01", to: "01-04", parent: "/tools/jp-holidays" } },
  "/tools/sakura": { added: "2026-12-02", line: { zh: "櫻花何時開：13 城開花與滿開日", en: "Cherry blossom dates in 13 cities" }, faq: sakuraFaq() },
  "/tools/koyo": { added: "2026-12-09", short: { zh: "紅葉", en: "Autumn leaves" }, line: { zh: "紅葉時間表：你去那天紅了沒", en: "Autumn leaf dates by city" }, faq: KOYO_FAQ },
  "/tools/ski-weather": {
    added: "2026-12-02",
    line: { zh: "二世谷、白馬、藏王、輕井澤現在幾度、降雪預報", en: "Niseko, Hakuba, Zao: temperature and snow" },
    faq: skiOverviewFaq(),
    subPages: () => SKI_RESORT_IDS.map((id) => sp(`/tools/ski-weather/${id}`, "weekly", 0.6)), // 4 個雪場各一頁（2026-12-02）
  },
  "/tools/sapporo-snow-festival": { added: "2026-12-02", short: { zh: "札幌雪祭", en: "Snow Festival" }, line: { zh: "札幌雪祭×春節：日期重疊與穿著", en: "Sapporo Snow Festival 2027: dates and clothes" }, faq: SNOW_FAQ, season: { from: "12-01", to: "02-11", parent: "/tools/ski-weather" } },
  "/tools/kanji-jp": { added: "2026-11-25", line: { zh: "日文漢字寫法、N5、羅馬字轉換", en: "Japanese kanji forms, N5 cards and romaji" }, faq: KANJI_JP_FAQ },
  "/tools/flight-number": { added: "2026-12-10", line: { zh: "班號查詢：航線、起降時間、週幾飛、今天狀態", en: "Look up a flight number: route, times, today" }, faq: FLIGHT_NUMBER_FAQ },
  "/tools/tw-jp-route-changes": { added: "2026-12-13", line: { zh: "台日直飛這季哪週新開、停飛、加減班", en: "Which Taiwan–Japan routes open, stop or change" }, faq: TW_JP_ROUTE_CHANGES_FAQ },
  "/tools/taiwan-fukuoka": { added: "2026-11-24", line: { zh: "今天台灣飛福岡的直飛班機、時間、延誤", en: "Today's Taiwan to Fukuoka nonstop flights" }, faq: TAIWAN_FUKUOKA_FAQ },
  "/airports/khh": {
    added: "2026-12-02",
    line: { zh: "小港機場接下來一小時的出發、抵達", en: "Kaohsiung airport flights for the next hour" },
    sitemap: { changeFrequency: "hourly", priority: 0.7 }, // 即時航班（流量待辦，2026-12-01）
  },
  "/tools/airport-distance": {
    added: "2026-11-24",
    line: { zh: "兩個機場距離多遠、飛多久、幾點到", en: "Distance, flight time and local arrival time" },
    faq: AIRPORT_DISTANCE_FAQ,
    subPages: () => allRouteSlugs().map((s) => sp(`/tools/airport-distance/${s}`, "monthly", 0.5)), // 熱門航線距離頁（TODO V3，/tools/airport-distance/tpe-fuk）
  },
  "/tools/airport-to-city": {
    added: "2026-12-02",
    line: { zh: "日本機場到市區多久：福岡、成田、關西", en: "Japanese airport to city: time and fare" },
    faq: AIRPORT_TO_CITY_FAQ,
    subPages: () => AIRPORT_SLUGS.map((s) => sp(`/tools/airport-to-city/${s}`, "monthly", 0.6)), // 7 個機場各一頁
  },
  "/tools/metar": { added: "2026-11-29", line: { zh: "METAR 天氣電報、Squawk 7700 翻白話", en: "METAR and squawk codes in plain English" }, faq: METAR_FAQ },
  "/tools/flight-poster": { added: "2026-11-29", line: { zh: "搭過的航線畫成地圖海報，下載 PNG", en: "Turn your flights into a route-map poster" }, faq: FLIGHT_POSTER_FAQ },
  "/tools/thsr": { added: "2026-12-02", line: { zh: "高鐵待避、交會查詢、車次編號", en: "High-speed rail overtaking and crossings" }, faq: [...THSR_FAQ, ...THSR_JA_FAQ] }, // 日文頁專用問答（jaOnly）中英文頁不顯示
  "/tools/tra": { added: "2026-12-02", line: { zh: "台鐵交會查詢、車次、注音略號、車種辨識", en: "Taiwan Railway crossings and train types" }, faq: [...TRA_FAQ, ...TRA_JA_FAQ] },
  "/tools/mrt": { added: "2026-12-02", line: { zh: "捷運站號、月台、同月台轉乘", en: "Metro station codes, platforms, transfers" }, faq: MRT_FAQ },
  "/tools/new-year-holiday-2027": { added: "2026-12-07", line: { zh: "元旦連假 1/1–1/3：國道、台鐵高鐵", en: "New Year holiday 2027 traffic and rail" }, faq: NYH_FAQ },
  "/tools/freeway": { added: "2026-12-06", line: { zh: "國道即時路況：哪裡塞、台北到高雄現在開多久", en: "Live freeway traffic and drive times" }, faq: FREEWAY_FAQ },
  "/tools/freeway-holiday": { added: "2026-12-14", line: { zh: "春節、228 國道幾點最塞：歷年實測", en: "Past holiday freeway jams by half hour" }, faq: FREEWAY_HOLIDAY_FAQ },
  "/tools/kaohsiung-transit-live": { added: "2026-12-06", line: { zh: "高雄哪裡有 YouBike、捷運有車嗎", en: "Kaohsiung YouBike and metro live status" }, faq: KHH_TRANSIT_FAQ },
  "/tools/intercity-bus": { added: "2026-12-02", line: { zh: "國道客運：六都＋桃機路線、班次、多久、票價", en: "Highway buses between big cities and fares" }, faq: INTERCITY_BUS_FAQ },
  "/tools/election-map": { added: "2026-11-29", line: { zh: "選舉地圖：縣市、鄉鎮政黨版圖與投票率", en: "Party maps and turnout by township" }, faq: ELECTION_MAP_FAQ },
  "/tools/japan-visited": { added: "2026-12-15", line: { zh: "去過日本幾個縣：踏破率、稱號、分享圖", en: "How much of Japan have you visited" }, faq: JAPAN_VISITED_FAQ },
  "/tools/japan-stays": { added: "2026-12-14", line: { zh: "台灣人去日本住哪：47 縣住宿熱度地圖", en: "Where Taiwanese stay in Japan, by prefecture" }, faq: JAPAN_STAYS_FAQ },
  "/tools/water-hardness": { added: "2026-12-02", line: { zh: "我家自來水是軟水還是硬水：硬度地圖", en: "Is your tap water soft or hard" }, faq: WATER_FAQ },
  "/tools/kaohsiung-accidents": { added: "2026-11-30", line: { zh: "高雄交通事故熱點、時段與肇因", en: "Kaohsiung traffic-accident hot spots" }, faq: KAOHSIUNG_ACCIDENTS_FAQ },
  "/tools/air-travel-stats": { added: "2026-11-30", line: { zh: "台灣人去日本有多瘋：訪日旅客逐月", en: "Taiwanese visitors to Japan, month by month" }, faq: AIR_TRAVEL_STATS_FAQ },
  "/tools/ai-crawlers": { added: "2026-11-24", line: { zh: "網站有沒有擋 GPTBot、ClaudeBot 等 AI 爬蟲", en: "Does a site block GPTBot or ClaudeBot" }, faq: AI_CRAWLERS_FAQ },
  "/tools/csp": { added: "2026-11-26", line: { zh: "CSP、Tunnel、排程 XML、PS1 亂碼檢查", en: "CSP, Tunnel config and other self-host checks" }, faq: CSP_FAQ },
  "/tools/timestamp": { added: "2026-11-29", line: { zh: "時間戳記、Base64／JWT、Cron 翻白話", en: "Timestamps, Base64, JWT and cron" }, faq: TIMESTAMP_FAQ },
  "/tools/vram": { added: "2026-11-25", line: { zh: "顯卡跑得動幾 B 模型、開機一年電費", en: "What fits in your GPU, and the power bill" }, faq: VRAM_FAQ },
};

/**
 * 不在 TOOL_PAGES（不進 /tools 總覽）、但要進 sitemap 的工具頁：日本幾月去（索引＋12 個月）、從台灣各機場直飛日本總表（三個主題頁 2026-12-10 拆掉）。
 * 這些頁 Ctrl+K 的名稱在 tool-registry.ts；這裡只決定 sitemap 怎麼列。
 */
export const UNLISTED_TOOL_SITEMAP = (): SitemapPage[] => [
  ...JAPAN_MONTH_PAGES.map((p) => sp(p.href, "monthly", 0.6)),
  ...originSlugs().map((s) => sp(`/tools/direct-flights-japan/${s}`, "weekly", 0.6)),
];

/** 一個工具在 sitemap 的全部網址：工具頁本身＋子頁 */
export function toolSitemap(href: ToolHref): SitemapPage[] {
  const d = TOOL_DETAILS[href];
  return [{ path: href, ...(d.sitemap ?? DEFAULT_SITEMAP) }, ...(d.subPages?.() ?? [])];
}

/** 這個工具的細節；不在名單裡回 undefined */
export const toolDetail = (href: string): ToolDetail | undefined => (Object.hasOwn(TOOL_DETAILS, href) ? TOOL_DETAILS[href as ToolHref] : undefined);
