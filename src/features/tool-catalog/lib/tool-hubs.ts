import type { Route } from "next";
import { HUB_HREF, TOOL_GROUPS, TOOL_PAGES, TOPIC_PAGES, type ToolHubId } from "@/shared/registry/tool-registry";
import { TOOL_DETAILS } from "@/features/tool-catalog/lib/tool-details";

// 三個總覽入口的內容（2026-12-03，小工具整併第二輪；方案在 content/drafts/_research/tools-consolidation-2026-12.md「第二輪」）。
// 機場與航班（/tools/air-tools）、日本旅行指南（/tools/japan-guide）、台灣開放資料（/tools/open-data）：
// 成員頁網址、標題、canonical 都不動，這裡只決定「總覽頁怎麼分段、每一項一句話」。
// 2026-12-03 包 B：/tools 跟選單不再把這三頁當一個工具，成員直接列在 site-map.ts 的 TOOL_GROUPS 對應組裡（多點一層的問題）；
// 這三頁改叫「主題頁」，網址留給搜尋。成員都要是 TOOL_PAGES 裡、同一組（TOOL_GROUPS 的 topic）的工具（tool-hubs.test.ts 會擋）。
// 一句話 line／lineEn 用大家真的會搜的字，手機 390px 一行約 24 個全形字，盡量不超過兩行。

export type HubMember = { href: Route; line: string; lineEn: string; nameEn?: string };
export type HubSection = { id: string; title: string; titleEn: string; members: HubMember[] };
export type HubExtra = { href: Route; zh: string; en: string };

export type HubConfig = {
  id: ToolHubId;
  href: Route;
  slug: string;
  eyebrow: string;
  title: string;
  titleEn: string;
  intro: string;
  introEn: string;
  /** <title>、description：搜尋結果用 */
  seoTitle: string;
  seoTitleEn: string;
  seoDesc: string;
  seoDescEn: string;
  sections: HubSection[];
  /** 「也可以看」：不是成員、但同主題的別的工具或頁面 */
  extras: HubExtra[];
  /** 同組（TOOL_GROUPS.topic 指到這頁的那組）的工具一定全部列出：沒排進任何一段的自動補到最後一段（見 fillGroup） */
  fillGroup?: boolean;
};

const m = (href: string, line: string, lineEn: string, nameEn?: string): HubMember => ({ href: href as Route, line, lineEn, nameEn });
const x = (href: string, zh: string, en: string): HubExtra => ({ href: href as Route, zh, en });

const HUBS: Record<ToolHubId, HubConfig> = {
  air: {
    id: "air",
    fillGroup: true,
    href: HUB_HREF.air,
    slug: "air-tools",
    eyebrow: "Tools · Airports & Flights",
    title: "機場與航班",
    titleEn: "Airports & flights",
    intro: "查班機、算航程、看懂機場資訊：今天台灣飛福岡的班機、高雄小港機場即時航班、兩個機場距離多遠、日本機場到市區怎麼去，還有機場天氣電報與雷達代碼。",
    introEn: "Check today's flights, work out a route, and read airport information: Taiwan to Fukuoka nonstops, live Kaohsiung airport flights, distance between two airports, how to get from a Japanese airport into the city, plus airport weather reports and radar codes.",
    seoTitle: "機場與航班小工具：今天直飛班機、機場距離、機場到市區、METAR 解讀 · Airports & Flights",
    seoTitleEn: "Airport & Flight Tools: Nonstop Flights, Airport Distance, Airport to City, METAR",
    seoDesc: "高雄小港機場即時航班、台灣飛福岡直飛班機、兩個機場距離與飛行時間、當地幾點到、日本機場到市區的交通時間票價、METAR 天氣電報與 Squawk 7700 翻成白話、航線海報。給從台灣出發的人用的。",
    seoDescEn: "Live Kaohsiung airport flights, Taiwan to Fukuoka nonstop flights, distance and flight time between two airports, local arrival time, Japanese airport to city transport times and fares, METAR and squawk decoder, and a flight-route poster maker. Made for travelers from Taiwan.",
    sections: [
      {
        id: "today",
        title: "今天的班機",
        titleEn: "Today's flights",
        members: [
          m("/tools/taiwan-fukuoka", "今天台灣飛福岡的直飛班機、時間、延誤", "Today's nonstop flights between Taiwan and Fukuoka: times and delays"),
          m("/airports/khh", "高雄小港機場接下來一小時的出發、抵達與延誤", "Kaohsiung airport departures and arrivals for the next hour, with delays", "Kaohsiung Airport Flights"),
        ],
      },
      {
        id: "route",
        title: "航程與交通",
        titleEn: "Route and getting around",
        members: [
          m("/tools/airport-distance", "兩個機場距離多遠、飛多久、當地幾點到", "How far apart two airports are, how long the flight is, local arrival time"),
          m("/tools/airport-to-city", "日本機場到市區要多久：福岡、成田、羽田、關西", "How long from a Japanese airport into the city: Fukuoka, Narita, Haneda, Kansai"),
        ],
      },
      {
        id: "read",
        title: "看懂與紀錄",
        titleEn: "Read and record",
        members: [
          m("/tools/metar", "METAR 天氣電報、Squawk 7700 翻成白話", "METAR weather reports and squawk 7700 in plain language"),
          m("/tools/flight-poster", "把搭過的航線畫成地圖海報，下載 PNG", "Draw the routes you have flown as a map poster and download it"),
        ],
      },
    ],
    extras: [
      x("/tools/direct-flights-japan/khh", "高雄直飛日本總表", "Kaohsiung to Japan nonstop list"),
      x("/tools/direct-flights-japan/tpe", "桃園直飛日本總表", "Taoyuan to Japan nonstop list"),
      x("/tools/direct-flights-japan/tsa", "松山直飛日本總表", "Songshan to Japan nonstop list"),
      x("/tools/direct-flights-japan/rmq", "台中直飛日本總表", "Taichung to Japan nonstop list"),
      x("/tools/direct-flights-japan/tnn", "台南直飛日本總表", "Tainan to Japan nonstop list"),
      x("/airports", "高雄・福岡機場時刻表", "Kaohsiung and Fukuoka airport boards"),
      x("/flights", "我搭過的航線", "Routes I have flown"),
    ],
  },
  "japan-guide": {
    id: "japan-guide",
    href: HUB_HREF["japan-guide"],
    slug: "japan-guide",
    eyebrow: "Tools · Japan Travel Guide",
    title: "日本旅行指南",
    titleEn: "Japan travel guide",
    intro: "排行程、打包、避人潮之前看的整理：入境要準備什麼、電器能不能帶、哪天是連假，再加上有時效的年末年始、櫻花與雪祭。每一頁都標出處與查證日。",
    introEn: "What to check before you plan, pack or go: entry requirements, whether your appliances will work, which days are holidays, and the seasonal pages for New Year, cherry blossoms and the Snow Festival. Every page cites its sources and check date.",
    seoTitle: "日本旅行指南：入境、年末年始、櫻花、雪祭、連假、電器插頭 · Japan Travel Guide",
    seoTitleEn: "Japan Travel Guide: Entry, New Year, Cherry Blossoms, Snow Festival, Holidays, Plugs",
    seoDesc: "去日本前的整理：入境懶人包與免稅額度、台灣電器電壓插頭、日本國定假日與連假、年末年始店家有沒有開、櫻花開花日、札幌雪祭、福岡一日遊交通。每頁附官方來源與查證日，給從台灣出發的人看的。",
    seoDescEn: "Before you go to Japan: entry checklist and duty-free allowances, plug and voltage check for Taiwanese appliances, public holidays and long weekends, New Year shop and transport closures, cherry blossom dates, the Sapporo Snow Festival and Fukuoka day trips. Each page cites official sources and a check date.",
    sections: [
      {
        id: "before",
        title: "出發前",
        titleEn: "Before you go",
        members: [
          m("/tools/japan-entry", "日本入境懶人包：Visit Japan Web、免稅額度", "Japan entry guide: Visit Japan Web and duty-free allowances"),
          m("/tools/plug-check", "台灣電器帶去日本能用嗎：電壓、插頭、頻率", "Will your Taiwanese appliances work in Japan: voltage, plugs, frequency"),
          m("/tools/jp-holidays", "日本國定假日、黃金週連假，排行程避人潮", "Japanese public holidays and Golden Week, to plan around crowds"),
        ],
      },
      {
        id: "season",
        title: "看季節",
        titleEn: "By season",
        members: [
          m("/tools/japan-new-year", "日本年末年始：銀行、電車、初詣", "Japan at New Year: banks, trains and shrine visits"),
          m("/tools/sakura", "日本櫻花何時開：13 城開花與滿開日", "When cherry blossoms bloom in Japan: first and full bloom in 13 cities"),
          m("/tools/sapporo-snow-festival", "札幌雪祭×春節：日期重疊與穿著", "Sapporo Snow Festival and Lunar New Year: overlap and what to wear"),
        ],
      },
      {
        id: "trip",
        title: "行程",
        titleEn: "On the trip",
        members: [m("/tools/fukuoka-day-trips", "福岡一日遊交通：太宰府、柳川、門司港怎麼去", "Fukuoka day trips: how to reach Dazaifu, Yanagawa and Mojiko")],
      },
    ],
    extras: [
      x("/tools/japan-weather", "日本天氣與穿搭（13 城）", "Japan weather and what to wear (13 cities)"),
      x("/tools/ski-weather", "滑雪場天氣", "Ski resort weather"),
      x("/tools/jpy", "日幣換匯比價", "Yen exchange comparison"),
      x("/tools/japan-tax", "日本消費稅・退稅", "Japan consumption tax and tax refund"),
      x("/tools/airport-to-city", "日本機場到市區", "Japan airport to city"),
      x("/tools/rent-cost", "日本租屋初期費用", "Japan rental move-in cost"),
    ],
  },
  "open-data": {
    id: "open-data",
    fillGroup: true,
    href: HUB_HREF["open-data"],
    slug: "open-data",
    eyebrow: "Tools · Taiwan Open Data",
    title: "台灣開放資料",
    titleEn: "Taiwan open data",
    intro: "把政府開放資料做成看得懂的地圖與統計：選舉的政黨版圖、自來水硬度、高雄的交通事故熱點、台灣人去日本的旅客數。資料來源與更新日都寫在各頁。",
    introEn: "Government open data turned into maps and charts you can read: water hardness, Kaohsiung traffic-accident hot spots, and how many Taiwanese travel to Japan. Each page names its data source and update date.",
    seoTitle: "台灣開放資料地圖與統計：選舉、自來水硬度、高雄交通事故、訪日旅客 · Taiwan Open Data",
    seoTitleEn: "Taiwan Open Data Maps & Stats: Water Hardness, Kaohsiung Traffic Accidents, Air Travel",
    seoDesc: "政府開放資料做成的地圖與統計：台灣選舉地圖（縣市、鄉鎮政黨版圖與投票率）、自來水硬度地圖、高雄交通事故熱點地圖、訪日台灣旅客與機場旅客逐月統計。資料來源與更新日標在各頁。",
    seoDescEn: "Maps and statistics built from Taiwan government open data: tap-water hardness by township, Kaohsiung traffic-accident hot spots, and monthly Taiwanese visitors to Japan with airport passenger counts. Sources and update dates are on each page.",
    sections: [
      {
        id: "maps",
        title: "地圖",
        titleEn: "Maps",
        members: [
          m("/tools/election-map", "台灣選舉地圖：縣市、鄉鎮政黨版圖與投票率", "Taiwan election map: party maps and turnout by county and township", "Taiwan Election Map"),
          m("/tools/water-hardness", "自來水硬度地圖：軟水還是硬水", "Tap-water hardness map: soft or hard water"),
          m("/tools/kaohsiung-accidents", "高雄交通事故熱點地圖、時段與肇因統計", "Kaohsiung traffic-accident hot spots, time of day and causes"),
        ],
      },
      {
        id: "stats",
        title: "統計",
        titleEn: "Statistics",
        members: [m("/tools/air-travel-stats", "台灣人去日本有多瘋：訪日旅客逐月統計", "How much Taiwan travels to Japan: monthly visitor statistics")],
      },
    ],
    extras: [
      x("/tools/intercity-bus", "國道客運路線班次票價（政府開放資料）", "Taiwan highway bus routes and fares (open data)"),
      x("/tools/freeway", "國道即時路況・城市間行車時間", "Live freeway traffic and drive times"),
      x("/tools/thsr", "高鐵待避・交會・車次", "THSR overtaking, crossings and train numbers"),
      x("/tools/tra", "台鐵小工具", "Taiwan Railway tools"),
      x("/tools/mrt", "捷運站號・月台・轉乘", "Metro station codes, platforms and transfers"),
      x("/tools/kaohsiung-transit-live", "高雄捷運到站・YouBike 即時", "Kaohsiung metro and YouBike live status"),
    ],
  },
};

// 2026-12-07 工具頁登記檔整併：新增一個「飛機與機場」「台灣資料地圖」組的工具，不用回來改這支——
// 同組還沒排進任何一段的工具自動補到最後一段，一句話用 tool-details.ts 的 line。想放到別段、改寫法，再到上面手動加一筆 m(...)。
export function fillGroup(h: HubConfig): HubConfig {
  if (!h.fillGroup) return h;
  const group = TOOL_GROUPS.find((g) => g.topic === h.id)?.id;
  // 放在「也可以看」（extras）的也算已列：刻意不當成員的工具不會被補成成員、重複出現
  const listed = new Set<string>(h.sections.flatMap((s) => s.members.map((x) => x.href)));
  for (const e of h.extras) listed.add(e.href);
  const missing = TOOL_PAGES.filter((t) => t.group === group && !listed.has(t.href)).map((t) => m(t.href, TOOL_DETAILS[t.href].line.zh, TOOL_DETAILS[t.href].line.en));
  if (missing.length === 0) return h;
  const last = h.sections.at(-1)!;
  return { ...h, sections: [...h.sections.slice(0, -1), { ...last, members: [...last.members, ...missing] }] };
}

export const TOOL_HUBS = Object.fromEntries(Object.entries(HUBS).map(([id, h]) => [id, fillGroup(h)])) as Record<ToolHubId, HubConfig>;

export const HUB_IDS = Object.keys(TOOL_HUBS) as ToolHubId[];

/** 這個網址（zh 路徑）列在哪個主題頁；不是成員回 undefined */
export function hubOfMember(href: string): ToolHubId | undefined {
  return HUB_IDS.find((id) => TOOL_HUBS[id].sections.some((s) => s.members.some((m) => m.href === href)));
}

/** 總覽網址 → 設定；不是總覽回 undefined */
export function hubOfHref(href: string): HubConfig | undefined {
  return Object.values(TOOL_HUBS).find((h) => h.href === href);
}

/** 三個主題頁在 TOPIC_PAGES 裡的那一筆（單元測試用） */
export const HUB_ENTRIES = TOPIC_PAGES.filter((p) => HUB_IDS.some((id) => TOOL_HUBS[id].href === p.href));
