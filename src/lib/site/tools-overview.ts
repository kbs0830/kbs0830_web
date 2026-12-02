import type { Route } from "next";
import { TOOL_PAGES } from "@/lib/site/site-map";

// /tools 總覽的分組、一句話、排序（2026-12-01 改版，使用者：「我要網站改版！」→ 待辦「工具總覽頁 /tools（分類、搜尋、每個工具一句話＋最常用排前面）」）。
//
// 為什麼不直接用 site-map.ts 的 TOOL_KINDS（旅行／日本／寫程式／資料）：那 4 類是右上角選單、MoreTools「同類工具」用的，
// 分得粗（日本 8 個、寫程式 9 個），總覽頁要的是「我現在要做什麼」：換錢、看班機、架站……所以總覽自己分 6 組，選單不動。
// 一句話照 V1 的精神：用大家真的會搜的字（哪家銀行、税抜、幾坪、7700），一行講完「做什麼」，組名講「給誰用」。
// 手機 390px 一行約 24 個全形字，句子盡量不超過這個長度。
// 不一定在 /tools/ 底下（小港機場航班動態是 /airports/khh），tool-views 一樣照網址前兩段算。
// 新增工具：TOOL_PAGES 加一筆後，這裡也要放進某一組（單元測試 tools-overview.test.ts 會擋漏掉的）。

export type OverviewGroup = {
  id: string;
  label: string;
  en: string;
  /** 組名下面的一行：這組給誰、什麼時候用 */
  note: string;
  tools: { href: Route; line: string }[];
};

export const OVERVIEW_GROUPS: OverviewGroup[] = [
  {
    id: "yen",
    label: "日圓・購物",
    en: "Yen & Shopping",
    note: "去日本前換錢、逛街結帳、出境退稅",
    tools: [
      { href: "/tools/jpy", line: "日幣換匯哪家銀行便宜：5 家現鈔匯率比價" },
      { href: "/tools/yen-card", line: "日圓換台幣速算表，存成手機桌布逛街用" },
      { href: "/tools/japan-tax", line: "日本消費稅：税抜・税込、8%／10% 換算" },
      { href: "/tools/tax-free", line: "日本退稅新制試算：5,000 日圓門檻、退多少" },
    ],
  },
  {
    id: "japan",
    label: "日本旅行・生活",
    en: "Japan Trip & Life",
    note: "排行程、打包行李、租屋看房、讀日文",
    tools: [
      { href: "/tools/fukuoka-weather", line: "福岡天氣預報＋穿搭建議，跟高雄差幾度" },
      { href: "/tools/osaka-weather", line: "大阪現在幾度、體感幾度，這幾天穿什麼" },
      { href: "/tools/tokyo-weather", line: "東京現在幾度、體感幾度，這幾天穿什麼" },
      { href: "/tools/sapporo-weather", line: "札幌現在幾度、每月氣溫與穿搭、幾月去最好" },
      { href: "/tools/okinawa-weather", line: "沖繩現在幾度、每月氣溫與穿搭、幾月去最好" },
      { href: "/tools/kyoto-weather", line: "京都現在幾度、每月氣溫與穿搭、幾月去最好" },
      { href: "/tools/nagoya-weather", line: "名古屋現在幾度、每月氣溫與穿搭、幾月去最好" },
      { href: "/tools/hiroshima-weather", line: "廣島現在幾度、每月氣溫與穿搭、幾月去最好" },
      { href: "/tools/sendai-weather", line: "仙台現在幾度、每月氣溫與穿搭、幾月去最好" },
      { href: "/tools/ski-weather", line: "二世谷、白馬、藏王、輕井澤現在幾度、降雪預報" },
      { href: "/tools/japan-entry", line: "日本入境懶人包：Visit Japan Web、免稅額度" },
      { href: "/tools/japan-new-year", line: "日本年末年始：銀行、電車、初詣" },
      { href: "/tools/fukuoka-day-trips", line: "福岡一日遊交通：太宰府、柳川、門司港怎麼去" },
      { href: "/tools/sapporo-snow-festival", line: "札幌雪祭×春節：日期重疊與穿著" },
      { href: "/tools/sakura", line: "2027 日本櫻花何時開：9 城開花與滿開日" },
      { href: "/tools/jp-holidays", line: "日本國定假日、黃金週連假，排行程避人潮" },
      { href: "/tools/plug-check", line: "台灣電器帶去日本能用嗎：電壓、插頭、頻率" },
      { href: "/tools/area", line: "日本租屋 6 畳是幾坪：坪・畳・㎡ 換算" },
      { href: "/tools/rent-cost", line: "日本租屋初期費用：敷金、礼金、仲介費上限" },
      { href: "/tools/era", line: "令和幾年是西元幾年：元號・民國・西元換算" },
      { href: "/tools/kanji-jp", line: "繁體字轉日文漢字寫法，N5 漢字每日一字" },
      { href: "/tools/romaji", line: "日文名字轉羅馬字：護照式、ヘボン式、訓令式" },
    ],
  },
  {
    id: "flight",
    label: "飛機・航班",
    en: "Flights",
    note: "查班機、算航程，讀懂機場天氣與雷達代碼",
    tools: [
      { href: "/tools/taiwan-fukuoka", line: "今天台灣飛福岡的直飛班機、時間、延誤" },
      { href: "/airports/khh", line: "高雄小港機場即時出發、抵達航班與延誤" },
      { href: "/tools/airport-to-city", line: "日本機場到市區要多久：福岡、成田、羽田、關西" },
      { href: "/tools/airport-distance", line: "兩個機場距離多遠、飛多久、當地幾點到" },
      { href: "/tools/metar", line: "METAR 機場天氣電報翻成白話，VFR／IFR" },
      { href: "/tools/squawk", line: "Squawk 轉頻碼 7500、7600、7700 是什麼" },
      { href: "/tools/flight-poster", line: "把搭過的航線畫成地圖海報，下載 PNG" },
    ],
  },
  {
    id: "web",
    label: "網站・架站",
    en: "Web & Self-hosting",
    note: "自己架站的人：爬蟲、資安標頭、配色、電費",
    tools: [
      { href: "/tools/ai-crawlers", line: "網站有沒有擋 GPTBot、ClaudeBot 等 AI 爬蟲" },
      { href: "/tools/csp", line: "CSP 標頭逐條解讀，標出 unsafe-inline 風險" },
      { href: "/tools/tunnel-config", line: "Cloudflare Tunnel config.yml 規則檢查" },
      { href: "/tools/contrast", line: "WCAG 色彩對比度 AA／AAA 檢查＋建議色" },
      { href: "/tools/tailwind-v4-vars", line: "Tailwind v4 變數失效：方括號改小括號" },
      { href: "/tools/power-cost", line: "家裡電腦 24 小時架站一年電費 vs VPS" },
    ],
  },
  {
    id: "dev",
    label: "開發小工具",
    en: "Dev Utilities",
    note: "寫程式時順手的換算、解碼、估算",
    tools: [
      { href: "/tools/timestamp", line: "Unix 時間戳記（秒、毫秒）轉台北時間" },
      { href: "/tools/encode", line: "Base64、URL 編碼解碼，JWT 解碼看過期" },
      { href: "/tools/cron", line: "Cron 表達式翻成白話＋下 5 次執行時間" },
      { href: "/tools/ps1-encoding", line: "PowerShell .ps1 中文亂碼：檢查、補 BOM" },
      { href: "/tools/task-xml", line: "Windows 排程工作 XML 翻成白話、標出地雷" },
      { href: "/tools/vram", line: "顯卡跑得動幾 B 模型：本機 LLM 顯存估算" },
    ],
  },
  {
    id: "data",
    label: "台灣開放資料",
    en: "Open Data",
    note: "政府開放資料做成的地圖與統計",
    tools: [
      { href: "/tools/election-map", line: "台灣選舉地圖：縣市、鄉鎮政黨版圖與投票率" },
      { href: "/tools/water-hardness", line: "自來水硬度地圖：軟水還是硬水" },
      { href: "/tools/kaohsiung-accidents", line: "高雄交通事故熱點地圖、時段與肇因統計" },
      { href: "/tools/air-travel-stats", line: "台灣人去日本有多瘋：訪日旅客逐月統計" },
    ],
  },
];

/**
 * 沒有足夠瀏覽資料時的「常用」順序（站長判斷：帶搜尋流量的旅行類在前）。沒列到的照分組裡的順序排在後面。
 * 有資料時也拿來當同票數的排序依據。
 */
export const MANUAL_ORDER: Route[] = [
  "/tools/jpy",
  "/tools/airport-distance",
  "/tools/fukuoka-weather",
  "/tools/taiwan-fukuoka",
  "/tools/tax-free",
  "/tools/japan-tax",
  "/tools/jp-holidays",
  "/tools/plug-check",
  "/tools/election-map",
  "/tools/metar",
];

/** 30 天裡所有工具加起來少於這個數，就當作資料不夠、退回手動順序（新站剛開始記、或資料檔讀不到） */
export const MIN_TOTAL_VIEWS = 20;
export const POPULAR_COUNT = 6;

export type OverviewTool = {
  href: Route;
  zh: string;
  en: string;
  desc: string;
  line: string;
  isNew?: boolean;
  group: string;
};

export type RankedOverview = {
  /** stats＝依瀏覽數；manual＝資料不夠，照 MANUAL_ORDER */
  source: "stats" | "manual";
  popular: OverviewTool[];
  /** 全部工具照同一個排序（首頁「旅行工具」依語言挑有頁面的前幾個，2026-12-02） */
  ranked: OverviewTool[];
  groups: (Omit<OverviewGroup, "tools"> & { tools: OverviewTool[] })[];
};

const PAGE_BY_HREF = new Map(TOOL_PAGES.map((p) => [p.href, p]));

function toTool(group: string, { href, line }: { href: Route; line: string }): OverviewTool {
  const p = PAGE_BY_HREF.get(href);
  if (!p) throw new Error(`tools-overview：${href} 不在 TOOL_PAGES 裡`);
  return { href, zh: p.zh, en: p.en, desc: p.desc, line, isNew: p.isNew, group };
}

/** 依瀏覽數排序：組內、組與組之間、最上面的「常用」。views 是 href → 近 30 天瀏覽數（讀不到就給 {}） */
export function rankOverview(views: Record<string, number>): RankedOverview {
  const total = Object.values(views).reduce((s, n) => s + n, 0);
  const source = total >= MIN_TOTAL_VIEWS ? "stats" : "manual";
  const v = (href: string) => (source === "stats" ? (views[href] ?? 0) : 0);
  const all = OVERVIEW_GROUPS.flatMap((g) => g.tools.map((t) => toTool(g.id, t)));
  // 同票（或手動模式）時：MANUAL_ORDER 裡的先，其餘照分組裡寫的順序
  const manual = (href: string) => {
    const i = MANUAL_ORDER.indexOf(href as Route);
    return i === -1 ? MANUAL_ORDER.length + all.findIndex((t) => t.href === href) : i;
  };
  const byRank = (a: OverviewTool, b: OverviewTool) => v(b.href) - v(a.href) || manual(a.href) - manual(b.href);

  // 組的順序：組內加總多的在前；同分（或手動模式）照 OVERVIEW_GROUPS 寫的順序
  const sum = (id: string) => all.reduce((s, t) => s + (t.group === id ? v(t.href) : 0), 0);
  const groups = OVERVIEW_GROUPS.map((g, order) => ({ g, order, sum: sum(g.id) }))
    .toSorted((a, b) => b.sum - a.sum || a.order - b.order)
    .map(({ g }) => ({ id: g.id, label: g.label, en: g.en, note: g.note, tools: all.filter((t) => t.group === g.id).toSorted(byRank) }));

  const ranked = all.toSorted(byRank);
  return { source, popular: ranked.slice(0, POPULAR_COUNT), ranked, groups };
}
