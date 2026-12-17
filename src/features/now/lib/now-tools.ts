import type { Route } from "next";
import type { ChangelogEntry } from "@/features/ops/lib/changelog";
import { ALL_TOOL_PAGES } from "@/shared/registry/tool-registry";
import { TOOL_EN } from "@/shared/registry/tool-en";

// /now 的「最近更新的工具」（2026-12-17，麻糬 K-02）：不手寫清單。
// 來源是 /changelog 同一份 feat commit：括號裡的分類剛好是工具網址 slug（feat(japan-visited): … → /tools/japan-visited）
// 的就算，對得到工具登記表（ALL_TOOL_PAGES）的才列；同一個工具只留最新一筆；分類不是工具 slug 的（home、radar…）自然略過。
// 英文版只列 TOOL_EN 有英文條目的工具（英文頁不能出現漢字）。

export interface NowTool {
  href: Route;
  name: string;
  date: string; // YYYY-MM-DD
}

/** 純函式：entries 是新→舊（readChangelog 的順序）；回傳最多 limit 筆，新→舊 */
export function recentTools(entries: ChangelogEntry[], en: boolean, limit = 5): NowTool[] {
  const byHref = new Map(ALL_TOOL_PAGES.map((p) => [p.href as string, p]));
  const out: NowTool[] = [];
  const seen = new Set<string>();
  for (const e of entries) {
    if (!e.slug) continue;
    const href = `/tools/${e.slug}`;
    const page = byHref.get(href);
    if (!page || seen.has(href)) continue;
    const enName = TOOL_EN[href]?.name;
    if (en && !enName) continue;
    seen.add(href);
    out.push({ href: page.href, name: en ? enName! : page.zh, date: e.date });
    if (out.length >= limit) break;
  }
  return out;
}
