"use client";

import Link from "next/link";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import { ALL_TOOL_PAGES, TOOL_PAGES, TOPIC_PAGES, toolGroup } from "@/lib/site/site-map";
import { useLocale } from "@/lib/client/use-locale";
import { hasEnglish } from "@/lib/i18n/config";
import { TOOL_EN, toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { jaToolPath, moreToolsJa, TOOL_JA } from "@/lib/tools/tool-ja";

// 每個工具頁最下面的「同組小工具」（2026-11-29 起，讓小工具好找）：同一組挑最多 4 個別的工具，照組裡排好的順序。
// 2026-12-03 包 B：組跟右上角選單、/tools 同一套（site-map.ts 的 TOOL_GROUPS；以前這裡用 TOOL_KINDS，是第三種說法），
// 「這組全部 N 個 →」連到 /tools 的那一組（#g-組 id）。主題頁（機場與航班等）自己就列了整組，不重複放。
// 用 usePathname 判斷是哪一頁（ToolNote 是 server 元件、不是每頁都有傳 href；/tools/airport-distance/[route] 這種子頁也算）。列印不印。
export default function MoreTools() {
  const rawPath = usePathname();
  const locale = useLocale();
  const en = locale === "en";
  if (locale === "ja") return <MoreToolsJa path={rawPath.replace(/^\/ja/, "")} />;
  // 英文頁：網址去掉 /en 再對照；只列有英文版的工具
  const path = en ? rawPath.replace(/^\/en/, "") : rawPath;
  const here = ALL_TOOL_PAGES.find((t) => path === t.href || path.startsWith(`${t.href}/`));
  if (!here || TOPIC_PAGES.some((t) => t.href === here.href)) return null;
  const hasEn = (t: { href: string }) => !en || (hasEnglish(t.href) && TOOL_EN[t.href]);
  const pool = TOOL_PAGES.filter((t) => t.group === here.group).filter(hasEn);
  const same = pool.filter((t) => t.href !== here.href).slice(0, 4);
  if (same.length === 0) return null;
  const group = toolGroup(here.group);
  const label = en ? group.en : group.zh;
  return (
    <aside className="mt-12 print:hidden" aria-label={en ? toolUiEn.moreTools : "其他小工具"}>
      {/* 手機 11px（2026-11-30 全站掃描：10px 小字，連結也太小）；桌機照舊 10px */}
      <p className="mb-3 text-[11px] sm:text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono">
        {en ? `More: ${label}` : `同組小工具 · ${label}`}
        <Link href={`${toolPath(locale, "/tools")}#g-${group.id}` as Route} className="inline-block py-1 -my-1 ml-3 normal-case tracking-normal hover:text-(--accent) transition-colors">
          {en ? toolUiEn.allTools(pool.length) : `這組全部 ${pool.length} 個 →`}
        </Link>
      </p>
      <ul className="grid sm:grid-cols-2 gap-2">
        {same.map((t) => (
          <li key={t.href}>
            <Link href={toolPath(locale, t.href)} className="group block h-full border border-(--border) rounded-sm bg-(--surface) px-4 py-3 hover:border-(--accent) transition-colors">
              <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors">{en ? TOOL_EN[t.href].name : t.zh}</span>
              <span className="block mt-0.5 text-xs font-light text-(--muted) leading-relaxed line-clamp-2 text-pretty">{en ? TOOL_EN[t.href].desc : t.desc}</span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}

// 日文頁（2026-12-02）：同じグループの日本語ツールを最大4件
function MoreToolsJa({ path }: { path: string }) {
  const here = TOOL_JA.find((t) => path === t.href || path.startsWith(`${t.href}/`));
  const same = here ? moreToolsJa(here.href) : [];
  if (same.length === 0) return null;
  return (
    <aside className="mt-12 print:hidden" aria-label="ほかのツール">
      <p className="mb-3 text-[11px] sm:text-[10px] tracking-[0.1em] text-(--muted) font-mono">
        ほかのツール
        <Link href="/ja/tools" className="inline-block py-1 -my-1 ml-3 hover:text-(--accent) transition-colors">
          {`すべて ${TOOL_JA.length} 件 →`}
        </Link>
      </p>
      <ul className="grid sm:grid-cols-2 gap-2">
        {same.map((t) => (
          <li key={t.href}>
            <Link href={jaToolPath(t.href)} className="group block h-full border border-(--border) rounded-sm bg-(--surface) px-4 py-3 hover:border-(--accent) transition-colors">
              <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors">{t.name}</span>
              <span className="block mt-0.5 text-xs font-light text-(--muted) leading-relaxed line-clamp-2 text-pretty">{t.desc}</span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
