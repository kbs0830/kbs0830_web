import type { Route } from "next";
import { TOOL_GROUPS, TOOL_PAGES, type ToolGroup, type ToolGroupId } from "@/lib/site/tool-registry";
import { TOOL_DETAILS } from "@/lib/site/tool-details";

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
    TOOL_PAGES.filter((t) => isNewTool(TOOL_DETAILS[t.href].added, today))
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
