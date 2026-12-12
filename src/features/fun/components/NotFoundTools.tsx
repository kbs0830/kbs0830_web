import Link from "next/link";
import type { Route } from "next";
import QuickJumpButton from "@/shared/layout/QuickJumpButton";
import type { Locale } from "@/shared/i18n/config";
import { MANUAL_ORDER, TOOL_LINES } from "@/features/tool-catalog/lib/tools-overview";
import { TOOL_PAGES } from "@/shared/registry/tool-registry";
import { TOOL_EN, toolPath } from "@/shared/registry/tool-en";
import { jaToolPath, toolJa } from "@/shared/registry/tool-ja";
import NotFoundToolsPicker, { ToolCards } from "@/features/fun/components/NotFoundToolsPicker";
import type { ToolCandidate } from "@/features/fun/lib/related-tools";

// 404 頁的「大家最常用的 4 個工具」＋搜尋入口（2026-12-07）：打錯網址的人多半是 Google 來的，給他們一條路逛下去。
// 4 個取 MANUAL_ORDER（站長判斷的最常用順序；404 是靜態頁，不讀即時瀏覽數），英文、日文版只取有該語言頁面的。
// 中文版（也是 global-not-found 用的雙語 404）一句話用中文，英文那句放在小字。每張卡有 data-track（nf:工具）。
const TITLE = { "zh-Hant": "大家最常用的工具 · Popular tools", en: "Popular tools", ja: "よく使われるツール" } as const;

type Item = { href: string; to: string; name: string; line: string };

function itemFor(locale: Locale, href: string): Item | null {
  const page = TOOL_PAGES.find((t) => t.href === href);
  const line = TOOL_LINES[href];
  if (!page || !line) return null;
  if (locale === "en") return TOOL_EN[href] ? { href, to: toolPath(locale, href), name: TOOL_EN[href].name, line: line.en } : null;
  if (locale === "ja") {
    const j = toolJa(href);
    return j ? { href, to: jaToolPath(href), name: j.name, line: j.desc } : null;
  }
  return { href, to: href as Route, name: page.zh, line: line.zh };
}

// 比對用的關鍵字：網址最後一段、中英文名、desc 最後面括號裡的關鍵字（登記表約定寫在括號）
function candidateFor(locale: Locale, item: Item): ToolCandidate {
  const page = TOOL_PAGES.find((t) => t.href === item.href);
  const paren = page?.desc.match(/（([^（）]+)）\s*$/)?.[1] ?? "";
  return { ...item, keys: `${item.href.split("/").at(-1)} ${page?.en ?? ""} ${page?.zh ?? ""} ${item.name} ${paren}`.toLowerCase() };
}

export default function NotFoundTools({ locale = "zh-Hant" }: { locale?: Locale }) {
  const items = MANUAL_ORDER.flatMap((href) => itemFor(locale, href) ?? []).slice(0, 4);
  const candidates = TOOL_PAGES.flatMap((t) => {
    const it = itemFor(locale, t.href);
    return it ? [candidateFor(locale, it)] : [];
  });
  if (items.length === 0) return null;
  return (
    <nav aria-label={TITLE[locale]} className="mb-8">
      <NotFoundToolsPicker candidates={candidates} locale={locale} title={TITLE[locale]}>
        <ToolCards items={items} />
      </NotFoundToolsPicker>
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
