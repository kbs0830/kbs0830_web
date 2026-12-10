import type { Route } from "next";
import { TOOL_CHILD_PAGES, TOOL_GROUPS, TOOL_PAGES, toolParent, type ToolGroup, type ToolGroupId } from "@/shared/registry/tool-registry";
import { TOOL_DETAILS } from "@/features/tool-catalog/lib/tool-details";

// /tools（與 /en/tools）總覽：每個工具一句話、排序、「最常用」、「新」（2026-12-01 改版；2026-12-03 包 B 統一分類）。
//
// 分組不在這裡：只有一套，tool-registry.ts 的 TOOL_GROUPS（選單、/tools、工具頁尾「同組小工具」共用）。這裡只決定「怎麼排、怎麼講」。
// 一句話在 tool-details.ts（每個工具的 line）；新增工具：tool-registry.ts 加一筆、tool-details.ts 加一句（單元測試 tools-overview.test.ts 會擋漏掉的）。

/** href → 一句話（資料在 tool-details.ts 的 line；這裡留同名匯出給舊的呼叫端） */
export const TOOL_LINES: Record<string, { zh: string; en: string }> = Object.fromEntries(Object.entries(TOOL_DETAILS).map(([href, d]) => [href, d.line]));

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
    // 清單合併的子頁（TOOL_CHILD_PAGES）只是主卡底下的小連結、沒有「新」標籤可掛，不要佔掉名額（2026-12-10）
    TOOL_PAGES.filter((t) => !toolParent(t.href) && isNewTool(TOOL_DETAILS[t.href].added, today))
      .toSorted((a, b) => TOOL_DETAILS[b.href].added.localeCompare(TOOL_DETAILS[a.href].added) || prio(a.href) - prio(b.href))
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
  /** 清單合併：這個工具在 /tools 是別張卡底下的小連結（永久的 TOOL_CHILD_PAGES，或季節外的 season.parent）；沒有＝自己一張卡 */
  parent?: Route;
  /** 當小連結時顯示的短名（tool-details.ts 的 short，沒寫就用 zh／en） */
  shortZh: string;
  shortEn: string;
};

/** today（YYYY-MM-DD）落在 from～to（MM-DD，含頭尾、可跨年）之內嗎。只比字串，不碰時區（today 本來就是台灣日期） */
export function inSeason(today: string, from: string, to: string): boolean {
  const md = today.slice(5, 10);
  return from <= to ? md >= from && md <= to : md >= from || md <= to;
}

/** 這個工具今天掛在哪張卡底下；自己是一張卡就回 undefined（永久的子頁優先，季節工具只有季節外才收） */
export function parentOf(href: string, today: string): Route | undefined {
  // 分開寫不用三元、不直接 as Route：ToolHref 與 Route 的聯集一起算會 TS2590
  const fixed: string | undefined = toolParent(href);
  if (fixed) return fixed as Route;
  const season = TOOL_DETAILS[href as keyof typeof TOOL_DETAILS]?.season;
  if (!season || inSeason(today, season.from, season.to)) return undefined;
  const parent: string = season.parent;
  return parent as Route;
}

/**
 * /tools 另分一組「季節與活動」的頁（2026-12-08 UI/UX 審查 U11：櫻花、滑雪、雪祭、年末年始只在特定季節有用，
 * 混在「天氣與行程」裡會把一年到頭都能用的入境、插頭、祝日擠到下面）。只影響 /tools 的分組畫面：
 * 選單、工具頁尾「同組小工具」、sitemap 用的 TOOL_GROUPS 不動，所以這是 /tools 這頁自己的分法。
 */
export const SEASONAL_TOOLS: Route[] = ["/tools/sakura", "/tools/ski-weather", "/tools/sapporo-snow-festival", "/tools/japan-new-year"] as Route[];
export const SEASON_GROUP = {
  id: "jp-season",
  zh: "去日本・季節與活動",
  en: "Japan: seasonal",
  ja: "季節・イベント",
  note: "櫻花、滑雪、雪祭、年末年始：只在那個季節有用，其他月份先看看就好",
  noteEn: "Cherry blossoms, skiing, the Snow Festival and New Year: useful in their season only",
} as const;

export type OverviewGroup = Omit<ToolGroup, "id"> & { id: string; tools: OverviewTool[] };

export type OverviewCard = OverviewTool & { kids: OverviewTool[] };
export type OverviewCardGroup = Omit<OverviewGroup, "tools"> & { tools: OverviewCard[] };

const KID_ORDER = Object.keys(TOOL_CHILD_PAGES);
const kidRank = (href: string) => {
  const i = KID_ORDER.indexOf(href);
  return i === -1 ? KID_ORDER.length : i;
};

/**
 * 清單合併（2026-12-10）：把「全部工具」折成「主卡＋底下的小連結」。has＝這個語言有沒有這一頁（中文版全有、英文版看 hasEnglish）。
 * 子頁只有在主卡也存在時才收進主卡；主卡在這個語言沒有頁面（例：luggage-rules 沒有英文版）就讓子頁各自升成主卡，不然英文使用者就找不到它們。
 * 小連結照 TOOL_CHILD_PAGES 寫的順序，季節工具排在永久子頁後面。沒有任何工具的組整組拿掉。
 */
export function foldCards(groups: OverviewGroup[], has: (t: OverviewTool) => boolean = () => true): OverviewCardGroup[] {
  const present = groups.flatMap((g) => g.tools).filter(has);
  const shown = new Set<string>(present.map((t) => t.href));
  const kidsOf = new Map<string, OverviewTool[]>();
  for (const t of present) {
    if (t.parent && shown.has(t.parent)) kidsOf.set(t.parent, [...(kidsOf.get(t.parent) ?? []), t]);
  }
  for (const [parent, kids] of kidsOf) kidsOf.set(parent, kids.toSorted((a, b) => kidRank(a.href) - kidRank(b.href)));
  return groups
    .map((g) => ({
      ...g,
      tools: g.tools.filter((t) => has(t) && !(t.parent && shown.has(t.parent))).map((t) => ({ ...t, kids: kidsOf.get(t.href) ?? [] })),
    }))
    .filter((g) => g.tools.length > 0);
}

/** 把 jp-trip 組裡的季節頁拆出來，另成一組放在它後面（沒有季節頁、或 jp-trip 整組不在就原樣回傳） */
export function splitSeasonal<T extends OverviewTool>(groups: (Omit<OverviewGroup, "tools"> & { tools: T[] })[]): (Omit<OverviewGroup, "tools"> & { tools: T[] })[] {
  const trip = groups.find((g) => g.id === "jp-trip");
  if (!trip) return groups;
  const season = trip.tools.filter((t) => SEASONAL_TOOLS.includes(t.href));
  if (season.length === 0) return groups;
  // 副標跟著改：原本寫「…連假與店休、季節活動、插頭、日文」，季節活動拆走後不能再寫（Gemini 對照改前改後指出）
  const rest = { ...trip, note: "天氣穿搭、入境、連假與店休、插頭、日文", noteEn: "Weather and what to wear, entry rules, holidays, plugs", tools: trip.tools.filter((t) => !SEASONAL_TOOLS.includes(t.href)) };
  return groups.flatMap((g) => (g.id === "jp-trip" ? [rest, { ...SEASON_GROUP, tools: season }] : [g]));
}

export type RankedOverview = {
  /** stats＝依瀏覽數；manual＝資料不夠，照 MANUAL_ORDER */
  source: "stats" | "manual";
  popular: OverviewTool[];
  /** 全部「主卡」照同一個排序（首頁「旅行工具」依語言挑有頁面的前幾個，2026-12-02；清單合併的子頁不在裡面，2026-12-10） */
  ranked: OverviewTool[];
  /** 組的順序固定照 TOOL_GROUPS（選單跟 /tools 一樣，不隨瀏覽數跳動）；組內照瀏覽數。含子頁（有 parent 的）：畫面用 foldCards 折成主卡 */
  groups: (ToolGroup & { tools: OverviewTool[] })[];
};

/**
 * 依瀏覽數排序：最上面的「最常用」、組內順序。views 是 href → 近 30 天瀏覽數（讀不到就給 {}）；
 * today 是台灣日期（YYYY-MM-DD），只拿來算「新」。
 */
export function rankOverview(views: Record<string, number>, today: string): RankedOverview {
  const total = Object.values(views).reduce((s, n) => s + n, 0);
  const source = total >= MIN_TOTAL_VIEWS ? "stats" : "manual";
  const fresh = newTools(today);
  const all: OverviewTool[] = TOOL_PAGES.map((p) => {
    const line = TOOL_LINES[p.href];
    if (!line) throw new Error(`tools-overview：${p.href} 沒有一句話（TOOL_LINES）`);
    const short = TOOL_DETAILS[p.href].short;
    return { href: p.href, zh: p.zh, en: p.en, desc: p.desc, line: line.zh, lineEn: line.en, isNew: fresh.has(p.href), group: p.group, parent: parentOf(p.href, today), shortZh: short?.zh ?? p.zh, shortEn: short?.en ?? p.en };
  });
  // 清單合併：子頁的瀏覽數加進主卡（子頁自己的網址、瀏覽照舊），不然主卡會因為「拆成好幾頁」排得比以前低
  const kidViews = new Map<string, number>();
  for (const t of all) if (t.parent) kidViews.set(t.parent, (kidViews.get(t.parent) ?? 0) + (source === "stats" ? (views[t.href] ?? 0) : 0));
  const v = (href: string) => (source === "stats" ? (views[href] ?? 0) : 0) + (kidViews.get(href) ?? 0);
  // 同票（或手動模式）時：MANUAL_ORDER 裡的先，其餘照 TOOL_PAGES 寫的順序
  const manual = (href: string) => {
    const i = MANUAL_ORDER.indexOf(href as Route);
    return i === -1 ? MANUAL_ORDER.length + all.findIndex((t) => t.href === href) : i;
  };
  const byRank = (a: OverviewTool, b: OverviewTool) => v(b.href) - v(a.href) || manual(a.href) - manual(b.href);
  // 組內：有資料照瀏覽數，沒資料照 TOOL_PAGES 寫的順序（組內的順序是刻意排的，不套 MANUAL_ORDER）
  const inGroup = (a: OverviewTool, b: OverviewTool) => v(b.href) - v(a.href) || all.indexOf(a) - all.indexOf(b);
  const groups = TOOL_GROUPS.map((g) => ({ ...g, tools: all.filter((t) => t.group === g.id).toSorted(inGroup) }));
  // ranked／popular 只算主卡（子頁的瀏覽已經加進主卡）；groups 仍是全部工具，要畫成「主卡＋小連結」用 foldCards（要看是哪個語言、哪些頁面存在才知道）
  const ranked = all.filter((t) => !t.parent).toSorted(byRank);
  return { source, popular: ranked.slice(0, POPULAR_COUNT), ranked, groups };
}
