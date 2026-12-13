import "server-only";
import type { Route } from "next";
import { hasEnglish, type Locale } from "@/shared/i18n/config";
import { rankOverview } from "@/features/tool-catalog/lib/tools-overview";
import { readToolViews, toolsToday } from "@/features/tool-catalog/lib/tool-views";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { jaToolPath, toolJa, TOOL_JA_GROUPS } from "@/shared/registry/tool-ja";
import { TOOL_GROUPS, type ToolGroupId } from "@/shared/registry/tool-registry";

// 首頁「旅行工具」入口（2026-12-02，待辦「首頁／導覽導流到熱門旅行工具」）：流量主力是工具頁，首頁原本完全沒有入口。
// 排序沿用 /tools 總覽同一份（近 30 天瀏覽數，build 時讀 visits-detail.json；沒資料退回 MANUAL_ORDER）。
// 只挑「旅行」性質的工具（排除寫程式、架站、開放資料），而且各語言只列該語言有頁面的：英文＝有英文版、日文＝有日文版。
// 2026-12-08 首頁大改版第二輪：6 → 3（使用者決定「工具區 6 個縮成 3 個」，全部在 /tools）
// 2026-12-14 八方討論共識 3：桌機（lg 以上）回到 6 格（兩排三欄），手機、平板照舊只看到前 3 個（多的 3 個 lg 以下 display:none）。
// 6 個照下面同一份排序挑，不憑感覺；排序資料是 build 時的「近 30 天」瀏覽數（討論寫 14 天，沿用現有的 30 天、沒另開一份）
export const HOME_TOOLS_COUNT = 3;
export const HOME_TOOLS_COUNT_DESKTOP = 6;

// 2026-12-03 包 B：分組換成 site-map.ts 的 TOOL_GROUPS（去日本兩組＋飛機與機場）；
// 2026-12-13 依旅程階段分組多了「在日本・福岡生活」（jp-life，成員都是從原本去日本兩組搬過去的），一起算，挑的範圍不變
const TRAVEL_GROUPS = new Set(["jp-trip", "jp-money", "air", "jp-life"]);

export type HomeTool = { href: Route; name: string; line: string; group: ToolGroupId };

/** 該語言看得到的旅行工具，照 /tools 同一份排序（全部，不截） */
function rankedTravel(locale: Locale): HomeTool[] {
  const ranked = rankOverview(readToolViews(), toolsToday()).ranked.filter((t) => TRAVEL_GROUPS.has(t.group));
  const out: HomeTool[] = [];
  for (const t of ranked) {
    if (locale === "ja") {
      const j = toolJa(t.href);
      if (j) out.push({ href: jaToolPath(t.href), name: j.name, line: j.desc, group: t.group });
    } else if (locale === "en") {
      const e = TOOL_EN[t.href];
      if (e && hasEnglish(t.href)) out.push({ href: `/en${t.href}` as Route, name: e.name, line: e.desc, group: t.group });
    } else {
      out.push({ href: t.href, name: t.zh, line: t.line, group: t.group });
    }
  }
  return out;
}

/** 首頁工具格：前 6 個（前 3 個手機也看得到，後 3 個只有 lg 以上） */
export function homeTools(locale: Locale): HomeTool[] {
  return rankedTravel(locale).slice(0, HOME_TOOLS_COUNT_DESKTOP);
}

export type HomeToolGroup = { id: ToolGroupId; label: string; href: Route };

/** 工具格下面那一列「熱門分類」文字連結（lg 以上）：旅行四組，照組內最熱門那個工具的名次排；連到總覽的分組錨點 #g-<id> */
export function homeToolGroups(locale: Locale): HomeToolGroup[] {
  const base = locale === "ja" ? "/ja/tools" : locale === "en" ? "/en/tools" : "/tools";
  const order: ToolGroupId[] = [];
  for (const t of rankedTravel(locale)) if (!order.includes(t.group)) order.push(t.group);
  return order.flatMap((id) => {
    const g = TOOL_GROUPS.find((x) => x.id === id);
    if (!g) return [];
    // 日文一覽只列有日文工具的組（TOOL_JA_GROUPS），錨點才存在
    if (locale === "ja" && !TOOL_JA_GROUPS.some((x) => x.id === id)) return [];
    return [{ id, label: locale === "ja" ? g.ja : locale === "en" ? g.en : g.zh, href: `${base}#g-${id}` as Route }];
  });
}
