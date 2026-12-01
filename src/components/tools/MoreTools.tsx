"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TOOL_KINDS, TOOL_PAGES } from "@/lib/site/site-map";

// 每個工具頁最下面的「同類小工具」（2026-11-29，讓小工具好找）：從這頁的分類挑最多 4 個別的工具，優先放新的。
// 用 usePathname 判斷是哪一頁（ToolNote 是 server 元件、不是每頁都有傳 href；/tools/airport-distance/[route] 這種子頁也算）。列印不印。
export default function MoreTools() {
  const path = usePathname();
  const here = TOOL_PAGES.find((t) => path === t.href || path.startsWith(`${t.href}/`));
  if (!here) return null;
  const same = TOOL_PAGES.filter((t) => t.kind === here.kind && t.href !== here.href)
    .toSorted((a, b) => Number(!!b.isNew) - Number(!!a.isNew))
    .slice(0, 4);
  const label = TOOL_KINDS.find((k) => k.kind === here.kind)?.label;
  return (
    <aside className="mt-12 print:hidden" aria-label="其他小工具">
      {/* 手機 11px（2026-11-30 全站掃描：10px 小字，連結也太小）；桌機照舊 10px */}
      <p className="mb-3 text-[11px] sm:text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono">
        同類小工具 · {label}
        <Link href="/tools" className="inline-block py-1 -my-1 ml-3 normal-case tracking-normal hover:text-(--accent) transition-colors">
          全部 {TOOL_PAGES.length} 個 →
        </Link>
      </p>
      <ul className="grid sm:grid-cols-2 gap-2">
        {same.map((t) => (
          <li key={t.href}>
            <Link href={t.href} className="group block h-full border border-(--border) rounded-sm bg-(--surface) px-4 py-3 hover:border-(--accent) transition-colors">
              <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors">
                {t.zh}
                {t.isNew && <span className="ml-2 text-[11px] sm:text-[10px] text-(--accent) font-mono">新</span>}
              </span>
              <span className="block mt-0.5 text-xs font-light text-(--muted) leading-relaxed line-clamp-2 text-pretty">{t.desc}</span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
