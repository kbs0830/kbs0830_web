import "server-only";
import { EN_ONLY_TOOL_PAGES } from "@/shared/registry/tool-registry";
import { hasEnglish } from "@/shared/i18n/config";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { foldCards, rankOverview, type OverviewTool } from "@/features/tool-catalog/lib/tools-overview";
import { readToolViews, toolsToday } from "@/features/tool-catalog/lib/tool-views";

/**
 * /tools（或 /en/tools）清單上實際有幾張主卡（2026-12-10 清單合併後，頁面上的「N 個工具」、首頁的「全部 N 個」、Hero 的工具數都要跟這個一致）。
 * 跟 ToolsOverview 同一套算法：子頁收進主卡、季節工具在季節外收成小連結（用 toolsToday，build 時的資料日）、英文版只算有英文頁的＋只有英文頁的那幾頁。
 */
export function toolCardCount(locale: "zh-Hant" | "en" = "zh-Hant"): number {
  const en = locale === "en";
  const has = (t: OverviewTool) => !en || (hasEnglish(t.href) && !!TOOL_EN[t.href]);
  const { groups } = rankOverview(readToolViews(), toolsToday());
  return foldCards(groups, has).reduce((n, g) => n + g.tools.length, 0) + (en ? EN_ONLY_TOOL_PAGES.length : 0);
}
