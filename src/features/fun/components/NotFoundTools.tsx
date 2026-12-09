import Link from "next/link";
import type { Route } from "next";
import QuickJumpButton from "@/shared/layout/QuickJumpButton";
import type { Locale } from "@/shared/i18n/config";
import { MANUAL_ORDER, TOOL_LINES } from "@/features/tool-catalog/lib/tools-overview";
import { TOOL_PAGES } from "@/shared/registry/tool-registry";
import { TOOL_EN, toolPath } from "@/shared/registry/tool-en";
import { jaToolPath, toolJa } from "@/shared/registry/tool-ja";

// 404 頁的「大家最常用的 4 個工具」＋搜尋入口（2026-12-07）：打錯網址的人多半是 Google 來的，給他們一條路逛下去。
// 4 個取 MANUAL_ORDER（站長判斷的最常用順序；404 是靜態頁，不讀即時瀏覽數），英文、日文版只取有該語言頁面的。
// 中文版（也是 global-not-found 用的雙語 404）一句話用中文，英文那句放在小字。每張卡有 data-track（nf:工具）。
const TITLE = { "zh-Hant": "大家最常用的工具 · Popular tools", en: "Popular tools", ja: "よく使われるツール" } as const;

export default function NotFoundTools({ locale = "zh-Hant" }: { locale?: Locale }) {
  const items = MANUAL_ORDER.flatMap((href) => {
    const page = TOOL_PAGES.find((t) => t.href === href);
    if (!page) return [];
    if (locale === "en") return TOOL_EN[href] ? [{ href, to: toolPath(locale, href), name: TOOL_EN[href].name, line: TOOL_LINES[href].en }] : [];
    if (locale === "ja") {
      const j = toolJa(href);
      return j ? [{ href, to: jaToolPath(href), name: j.name, line: j.desc }] : [];
    }
    return [{ href, to: href as Route, name: page.zh, line: TOOL_LINES[href].zh }];
  }).slice(0, 4);
  if (items.length === 0) return null;
  return (
    <nav aria-label={TITLE[locale]} className="mb-8">
      <p className="mb-3 text-[11px] sm:text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono">{TITLE[locale]}</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((it) => (
          <li key={it.href}>
            <Link href={it.to} data-track={`nf:${it.href.split("/").at(-1)}`} className="group flex h-full min-h-11 flex-col border border-(--border) rounded-sm bg-(--surface) px-4 py-3 hover:border-(--accent) transition-colors">
              <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors">{it.name} →</span>
              <span className="mt-0.5 text-xs font-light text-(--muted) leading-relaxed line-clamp-2 text-pretty">{it.line}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center gap-3">
        <QuickJumpButton className="min-h-11 -my-2 py-2" />
        <Link
          href={locale === "en" ? "/en/tools" : locale === "ja" ? "/ja/tools" : "/tools"}
          data-track="nf:all-tools"
          className="inline-flex min-h-11 items-center text-xs tracking-wide text-(--muted) hover:text-(--accent) transition-colors"
        >
          {locale === "en" ? "All tools →" : locale === "ja" ? "すべてのツール →" : "全部小工具 →"}
        </Link>
      </div>
    </nav>
  );
}
