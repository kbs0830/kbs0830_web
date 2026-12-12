"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { pickRelated, type ToolCandidate } from "@/features/fun/lib/related-tools";

const subscribeNone = () => () => {};
const RELATED_TITLE = { "zh-Hant": "你可能要找的工具 · Related tools", en: "Related tools", ja: "関連するツール" } as const;

export function ToolCards({ items }: { items: { href: string; to: string; name: string; line: string }[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {items.map((it) => (
        <li key={it.href}>
          <Link href={it.to as Route} data-track={`nf:${it.href.split("/").at(-1)}`} className="group flex h-full min-h-11 flex-col border border-(--border) rounded-sm bg-(--surface) px-4 py-3 hover:border-(--accent) transition-colors">
            <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors">{it.name} →</span>
            <span className="mt-0.5 text-xs font-light text-(--muted) leading-relaxed line-clamp-2 text-pretty">{it.line}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// 依訪客打的網址挑相關工具（待辦：404 推薦跟行李無關）。404 頁是靜態外殼，伺服器不知道網址，
// 所以 server 端把候選與「固定推薦」（children）都送來，掛載後用 usePathname 比對：有好配對就換成相關工具，沒有就維持固定推薦。
export default function NotFoundToolsPicker({ candidates, locale, title, children }: { candidates: ToolCandidate[]; locale: keyof typeof RELATED_TITLE; title: string; children: ReactNode }) {
  const path = usePathname();
  // 伺服器端（靜態外殼）不知道網址：水合前一律當固定推薦，掛載後才換成相關工具，避免 hydration 不一致
  const mounted = useSyncExternalStore(subscribeNone, () => true, () => false);
  const related = mounted ? pickRelated(path, candidates) : [];

  if (related.length === 0) {
    return (
      <>
        <p className="mb-3 text-[11px] sm:text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono">{title}</p>
        {children}
      </>
    );
  }
  return (
    <>
      <p className="mb-3 text-[11px] sm:text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono">{RELATED_TITLE[locale]}</p>
      <ToolCards items={related} />
    </>
  );
}
