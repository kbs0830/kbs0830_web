import "server-only";
import { EN_ONLY_TOOL_PAGES } from "@/shared/registry/tool-registry";
import { hasEnglish } from "@/shared/i18n/config";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { toolCount } from "@/shared/registry/tool-list";
import { foldCards, POPULAR_COUNT, rankOverview, type OverviewCard, type OverviewCardGroup, type OverviewTool } from "@/features/tool-catalog/lib/tools-overview";

/**
 * /tools（或 /en/tools）上列了幾個工具（頁面上的「N 個工具」、搜尋框、首頁的「全部 N 個」、Hero 的工具數）。
 * 2026-12-13 起跟右上角選單同一個出處：shared/registry/tool-list.ts 的 toolCount（主卡＋淡季收成小連結的季節工具，不隨日期變）。
 * tools-overview.test 擋「buildOverview 畫出來的卡＋小連結數 ≠ toolCount」。
 */
export function toolCardCount(locale: "zh-Hant" | "en" = "zh-Hant"): number {
  return toolCount(locale);
}

/** 這個語言有沒有這個工具的頁面（英文：hasEnglish＋TOOL_EN 有英文名；tool-list.ts 只看 hasEnglish，測試擋兩邊不一致） */
export const hasPage = (locale: "zh-Hant" | "en", t: { href: string }) => locale !== "en" || (hasEnglish(t.href) && !!TOOL_EN[t.href]);

export type BuiltOverview = {
  source: "stats" | "manual";
  /** 最上面「最常用」 */
  popular: OverviewTool[];
  /** 分組（組的順序照 TOOL_GROUPS；組內照瀏覽數），每張卡帶自己的小連結（季節外的季節工具） */
  groups: OverviewCardGroup[];
  /** 全部主卡，照畫面順序 */
  ordered: OverviewCard[];
  /** 全部小連結 */
  kids: OverviewTool[];
};

/**
 * /tools 與 /en/tools 的清單（2026-12-13 從 ToolsOverview 搬出來，讓單元測試能對照 toolCount）。
 * 英文版另外加「只有英文頁」的工具（中文版已併進別頁並轉址），排在它那組的最後。
 */
export function buildOverview(locale: "zh-Hant" | "en", views: Record<string, number>, today: string): BuiltOverview {
  const en = locale === "en";
  const { source, ranked, groups: allGroups } = rankOverview(views, today);
  const has = (t: OverviewTool) => hasPage(locale, t);
  const enOnly: OverviewCard[] = en
    ? EN_ONLY_TOOL_PAGES.map((p) => ({ href: p.href, zh: p.zh, en: p.en, desc: p.desc, line: "", lineEn: p.lineEn, isNew: false, group: p.group, shortZh: p.zh, shortEn: p.en, kids: [] }))
    : [];
  const groups = foldCards(allGroups, has).map((g) => ({ ...g, tools: [...g.tools, ...enOnly.filter((t) => t.group === g.id)] }));
  const ordered = groups.flatMap((g) => g.tools);
  return { source, popular: ranked.filter(has).slice(0, POPULAR_COUNT), groups, ordered, kids: ordered.flatMap((t) => t.kids) };
}
