import type { Route } from "next";
import { TOOL_GROUPS, TOOL_PAGES, type ToolGroup, type ToolGroupId } from "@/lib/site/site-map";

// /tools（與 /en/tools）總覽：每個工具一句話、排序、「最常用」、「新」（2026-12-01 改版；2026-12-03 包 B 統一分類）。
//
// 分組不在這裡：只有一套，site-map.ts 的 TOOL_GROUPS（選單、/tools、工具頁尾「同組小工具」共用）。這裡只決定「怎麼排、怎麼講」。
// 一句話照 V1 的精神：用大家真的會搜的字（哪家銀行、税抜、幾坪、7700），一行講完「做什麼」。
// 手機 390px 一行約 22 個全形字，中文句子不超過這個長度（單元測試會量）；英文那句給 /en/tools 用，只有有英文頁的工具會顯示。
// 新增工具：TOOL_PAGES 加一筆後，這裡也要補一句（單元測試 tools-overview.test.ts 會擋漏掉的）。

export const TOOL_LINES: Record<string, { zh: string; en: string }> = {
  "/tools/jpy": { zh: "日幣換匯哪家銀行便宜、速算卡桌布", en: "Which Taiwan bank sells yen cheapest today" },
  "/tools/japan-tax": { zh: "日本消費稅換算、退稅門檻試算", en: "Japan consumption tax and tax-free refunds" },
  "/tools/rent-cost": { zh: "日本租屋初期費用：敷金、礼金、仲介費上限", en: "Move-in cost when renting in Japan" },
  "/tools/area": { zh: "日本租屋 6 畳幾坪、令和幾年？換算", en: "Tatami, tsubo and Japanese era years" },
  "/tools/japan-weather": { zh: "9 城現在幾度、這幾天與每月穿什麼", en: "9 cities: temperature now and what to wear" },
  "/tools/japan-entry": { zh: "入境懶人包：Visit Japan Web、免稅額度", en: "Visit Japan Web and duty-free allowances" },
  "/tools/jp-holidays": { zh: "日本國定假日、黃金週連假，避開人潮", en: "Japanese holidays and long weekends" },
  "/tools/plug-check": { zh: "台灣電器帶去日本能用嗎：電壓、插頭", en: "Will your appliances work in Japan" },
  "/tools/japan-new-year": { zh: "年末年始：銀行、電車、店家哪天休", en: "What is open over Japanese New Year" },
  "/tools/sakura": { zh: "櫻花何時開：9 城開花與滿開日", en: "Cherry blossom dates in 9 cities" },
  "/tools/ski-weather": { zh: "二世谷、白馬、藏王、輕井澤現在幾度、降雪預報", en: "Niseko, Hakuba, Zao: temperature and snow" },
  "/tools/sapporo-snow-festival": { zh: "札幌雪祭×春節：日期重疊與穿著", en: "Sapporo Snow Festival 2027: dates and clothes" },
  "/tools/fukuoka-day-trips": { zh: "福岡一日遊：太宰府、柳川、門司港怎麼去", en: "Day trips from Fukuoka and how to get there" },
  "/tools/kanji-jp": { zh: "日文漢字寫法、N5、羅馬字轉換", en: "Japanese kanji forms, N5 cards and romaji" },
  "/tools/taiwan-fukuoka": { zh: "今天台灣飛福岡的直飛班機、時間、延誤", en: "Today's Taiwan to Fukuoka nonstop flights" },
  "/airports/khh": { zh: "小港機場接下來一小時的出發、抵達", en: "Kaohsiung airport flights for the next hour" },
  "/tools/airport-distance": { zh: "兩個機場距離多遠、飛多久、幾點到", en: "Distance, flight time and local arrival time" },
  "/tools/airport-to-city": { zh: "日本機場到市區多久：福岡、成田、關西", en: "Japanese airport to city: time and fare" },
  "/tools/metar": { zh: "METAR 天氣電報、Squawk 7700 翻白話", en: "METAR and squawk codes in plain English" },
  "/tools/flight-poster": { zh: "搭過的航線畫成地圖海報，下載 PNG", en: "Turn your flights into a route-map poster" },
  "/tools/thsr": { zh: "高鐵待避、交會查詢、車次編號", en: "High-speed rail overtaking and crossings" },
  "/tools/tra": { zh: "台鐵交會查詢、車次、注音略號、車種辨識", en: "Taiwan Railway crossings and train types" },
  "/tools/mrt": { zh: "捷運站號、月台、同月台轉乘", en: "Metro station codes, platforms, transfers" },
  "/tools/new-year-holiday-2027": { zh: "元旦連假 1/1–1/3：國道、台鐵高鐵", en: "New Year holiday 2027 traffic and rail" },
  "/tools/freeway": { zh: "國道即時路況：哪裡塞、台北到高雄現在開多久", en: "Live freeway traffic and drive times" },
  "/tools/kaohsiung-transit-live": { zh: "高雄哪裡有 YouBike、捷運有車嗎", en: "Kaohsiung YouBike and metro live status" },
  "/tools/intercity-bus": { zh: "國道客運：六都＋桃機路線、班次、多久、票價", en: "Highway buses between big cities and fares" },
  "/tools/election-map": { zh: "選舉地圖：縣市、鄉鎮政黨版圖與投票率", en: "Party maps and turnout by township" },
  "/tools/water-hardness": { zh: "我家自來水是軟水還是硬水：硬度地圖", en: "Is your tap water soft or hard" },
  "/tools/kaohsiung-accidents": { zh: "高雄交通事故熱點、時段與肇因", en: "Kaohsiung traffic-accident hot spots" },
  "/tools/air-travel-stats": { zh: "台灣人去日本有多瘋：訪日旅客逐月", en: "Taiwanese visitors to Japan, month by month" },
  "/tools/ai-crawlers": { zh: "網站有沒有擋 GPTBot、ClaudeBot 等 AI 爬蟲", en: "Does a site block GPTBot or ClaudeBot" },
  "/tools/csp": { zh: "CSP、Tunnel、排程 XML、PS1 亂碼檢查", en: "CSP, Tunnel config and other self-host checks" },
  "/tools/timestamp": { zh: "時間戳記、Base64／JWT、Cron 翻白話", en: "Timestamps, Base64, JWT and cron" },
  "/tools/vram": { zh: "顯卡跑得動幾 B 模型：本機 LLM 顯存估算", en: "How big an LLM fits on your GPU" },
  "/tools/power-cost": { zh: "家裡電腦 24 小時架站一年電費 vs VPS", en: "Home server electricity vs a VPS" },
};

/**
 * 沒有足夠瀏覽資料時的「最常用」順序（站長判斷：帶搜尋流量的旅行類在前）。沒列到的照 TOOL_PAGES 的順序排在後面。
 * 有資料時也拿來當同票數的排序依據。
 */
export const MANUAL_ORDER: Route[] = ["/tools/jpy", "/tools/japan-weather", "/tools/taiwan-fukuoka", "/tools/japan-tax", "/tools/airport-distance", "/tools/japan-entry"] as Route[];

/** 30 天裡所有工具加起來少於這個數，就當作資料不夠、退回手動順序（新站剛開始記、或資料檔讀不到） */
export const MIN_TOTAL_VIEWS = 20;
/** 最上面「最常用」幾個（2026-12-03 包 B：6 → 3，6 格跟下面清單重複太多） */
export const POPULAR_COUNT = 3;
/**
 * 上線幾天內掛「新」。健檢報告寫「30 天內真的新增的」，但小工具區 2026-11-24 才開、33 個工具全部在 30 天內上線，
 * 照 30 天今天會全部掛「新」（比原本手動的 12／19 更沒意義），所以用 7 天（總機 2026-12-03 同意）：每次 build 自動過期，不必再手動拿掉。
 */
export const NEW_DAYS = 7;
/**
 * 同時最多幾個掛「新」（2026-12-03 總機決定：標籤超過全部的兩成就沒有區辨力，33 個工具限 6 個≈18%）。
 * 超過時取上線日最近的；同一天上線的照 NEW_PRIORITY（站長判斷的重要度：12 月正當季、搜尋多的在前），沒列到的照 TOOL_PAGES 順序。
 */
export const NEW_MAX = 6;
export const NEW_PRIORITY: Route[] = [
  "/tools/japan-new-year",
  "/tools/ski-weather",
  "/tools/japan-entry",
  "/tools/sapporo-snow-festival",
  "/tools/tra",
  "/tools/thsr",
  "/airports/khh",
  "/tools/rent-cost",
  "/tools/airport-to-city",
  "/tools/intercity-bus",
] as Route[];

/** added（YYYY-MM-DD）到 today 不滿 NEW_DAYS 天就算新（還沒套 NEW_MAX，總數上限見 newTools） */
export function isNewTool(added: string | undefined, today: string): boolean {
  if (!added) return false;
  const days = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${added}T00:00:00Z`)) / 864e5;
  return days >= 0 && days < NEW_DAYS;
}

/** 今天會掛「新」的工具網址：NEW_DAYS 天內上線的，取上線日最近的 NEW_MAX 個（同日照 NEW_PRIORITY） */
export function newTools(today: string): Set<string> {
  const prio = (href: string) => {
    const i = NEW_PRIORITY.indexOf(href as Route);
    return i === -1 ? NEW_PRIORITY.length + TOOL_PAGES.findIndex((t) => t.href === href) : i;
  };
  return new Set(
    TOOL_PAGES.filter((t) => isNewTool(t.added, today))
      .toSorted((a, b) => b.added.localeCompare(a.added) || prio(a.href) - prio(b.href))
      .slice(0, NEW_MAX)
      .map((t) => t.href as string),
  );
}

export type OverviewTool = {
  href: Route;
  zh: string;
  en: string;
  desc: string;
  line: string;
  lineEn: string;
  isNew: boolean;
  group: ToolGroupId;
};

export type RankedOverview = {
  /** stats＝依瀏覽數；manual＝資料不夠，照 MANUAL_ORDER */
  source: "stats" | "manual";
  popular: OverviewTool[];
  /** 全部工具照同一個排序（首頁「旅行工具」依語言挑有頁面的前幾個，2026-12-02） */
  ranked: OverviewTool[];
  /** 組的順序固定照 TOOL_GROUPS（選單跟 /tools 一樣，不隨瀏覽數跳動）；組內照瀏覽數 */
  groups: (ToolGroup & { tools: OverviewTool[] })[];
};

/**
 * 依瀏覽數排序：最上面的「最常用」、組內順序。views 是 href → 近 30 天瀏覽數（讀不到就給 {}）；
 * today 是台灣日期（YYYY-MM-DD），只拿來算「新」。
 */
export function rankOverview(views: Record<string, number>, today: string): RankedOverview {
  const total = Object.values(views).reduce((s, n) => s + n, 0);
  const source = total >= MIN_TOTAL_VIEWS ? "stats" : "manual";
  const v = (href: string) => (source === "stats" ? (views[href] ?? 0) : 0);
  const fresh = newTools(today);
  const all: OverviewTool[] = TOOL_PAGES.map((p) => {
    const line = TOOL_LINES[p.href];
    if (!line) throw new Error(`tools-overview：${p.href} 沒有一句話（TOOL_LINES）`);
    return { href: p.href, zh: p.zh, en: p.en, desc: p.desc, line: line.zh, lineEn: line.en, isNew: fresh.has(p.href), group: p.group };
  });
  // 同票（或手動模式）時：MANUAL_ORDER 裡的先，其餘照 TOOL_PAGES 寫的順序
  const manual = (href: string) => {
    const i = MANUAL_ORDER.indexOf(href as Route);
    return i === -1 ? MANUAL_ORDER.length + all.findIndex((t) => t.href === href) : i;
  };
  const byRank = (a: OverviewTool, b: OverviewTool) => v(b.href) - v(a.href) || manual(a.href) - manual(b.href);
  // 組內：有資料照瀏覽數，沒資料照 TOOL_PAGES 寫的順序（組內的順序是刻意排的，不套 MANUAL_ORDER）
  const inGroup = (a: OverviewTool, b: OverviewTool) => v(b.href) - v(a.href) || all.indexOf(a) - all.indexOf(b);
  const groups = TOOL_GROUPS.map((g) => ({ ...g, tools: all.filter((t) => t.group === g.id).toSorted(inGroup) }));
  const ranked = all.toSorted(byRank);
  return { source, popular: ranked.slice(0, POPULAR_COUNT), ranked, groups };
}
