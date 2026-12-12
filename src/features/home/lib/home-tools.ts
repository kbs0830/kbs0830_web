import "server-only";
import type { Route } from "next";
import { hasEnglish, type Locale } from "@/shared/i18n/config";
import { rankOverview } from "@/features/tool-catalog/lib/tools-overview";
import { readToolViews, toolsToday } from "@/features/tool-catalog/lib/tool-views";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { jaToolPath, toolJa } from "@/shared/registry/tool-ja";

// 首頁「旅行工具」入口（2026-12-02，待辦「首頁／導覽導流到熱門旅行工具」）：流量主力是工具頁，首頁原本完全沒有入口。
// 排序沿用 /tools 總覽同一份（近 30 天瀏覽數，build 時讀 visits-detail.json；沒資料退回 MANUAL_ORDER）。
// 只挑「旅行」性質的工具（排除寫程式、架站、開放資料），而且各語言只列該語言有頁面的：英文＝有英文版、日文＝有日文版。
// 2026-12-08 首頁大改版第二輪：6 → 3（使用者決定「工具區 6 個縮成 3 個」，全部在 /tools）
export const HOME_TOOLS_COUNT = 3;

// 2026-12-03 包 B：分組換成 site-map.ts 的 TOOL_GROUPS（去日本兩組＋飛機與機場）；
// 2026-12-13 依旅程階段分組多了「在日本・福岡生活」（jp-life，成員都是從原本去日本兩組搬過去的），一起算，挑的範圍不變
const TRAVEL_GROUPS = new Set(["jp-trip", "jp-money", "air", "jp-life"]);

export type HomeTool = { href: Route; name: string; line: string };

export function homeTools(locale: Locale): HomeTool[] {
  const ranked = rankOverview(readToolViews(), toolsToday()).ranked.filter((t) => TRAVEL_GROUPS.has(t.group));
  const out: HomeTool[] = [];
  for (const t of ranked) {
    if (locale === "ja") {
      const j = toolJa(t.href);
      if (j) out.push({ href: jaToolPath(t.href), name: j.name, line: j.desc });
    } else if (locale === "en") {
      const e = TOOL_EN[t.href];
      if (e && hasEnglish(t.href)) out.push({ href: `/en${t.href}` as Route, name: e.name, line: e.desc });
    } else {
      out.push({ href: t.href, name: t.zh, line: t.line });
    }
    if (out.length >= HOME_TOOLS_COUNT) break;
  }
  return out;
}
