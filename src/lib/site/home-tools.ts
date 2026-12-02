import "server-only";
import type { Route } from "next";
import { hasEnglish, type Locale } from "@/lib/i18n/config";
import { rankOverview, OVERVIEW_GROUPS } from "@/lib/site/tools-overview";
import { readToolViews } from "@/lib/stats/tool-views";
import { TOOL_EN } from "@/lib/tools/tool-en";
import { jaToolPath, toolJa } from "@/lib/tools/tool-ja";

// 首頁「旅行工具」入口（2026-12-02，待辦「首頁／導覽導流到熱門旅行工具」）：流量主力是工具頁，首頁原本完全沒有入口。
// 排序沿用 /tools 總覽同一份（近 30 天瀏覽數，build 時讀 visits-detail.json；沒資料退回 MANUAL_ORDER）。
// 只挑「旅行」性質的工具（排除寫程式、架站、開放資料），而且各語言只列該語言有頁面的：英文＝有英文版、日文＝有日文版。
export const HOME_TOOLS_COUNT = 6;

const TRAVEL_GROUPS = new Set(["yen", "japan", "flight"]);
const LINE_BY_HREF = new Map(OVERVIEW_GROUPS.flatMap((g) => g.tools.map((t) => [t.href, t.line] as const)));

export type HomeTool = { href: Route; name: string; line: string };

export function homeTools(locale: Locale): HomeTool[] {
  const ranked = rankOverview(readToolViews()).ranked.filter((t) => TRAVEL_GROUPS.has(t.group));
  const out: HomeTool[] = [];
  for (const t of ranked) {
    if (locale === "ja") {
      const j = toolJa(t.href);
      if (j) out.push({ href: jaToolPath(t.href), name: j.name, line: j.desc });
    } else if (locale === "en") {
      const e = TOOL_EN[t.href];
      if (e && hasEnglish(t.href)) out.push({ href: `/en${t.href}` as Route, name: e.name, line: e.desc });
    } else {
      out.push({ href: t.href, name: t.zh, line: LINE_BY_HREF.get(t.href) ?? t.desc });
    }
    if (out.length >= HOME_TOOLS_COUNT) break;
  }
  return out;
}
