"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ALL_TOOL_PAGES, HUB_HREF, HUB_MEMBER_PAGES, TOOL_KINDS, TOOL_PAGES } from "@/lib/site/site-map";
import { useLocale } from "@/lib/client/use-locale";
import { hasEnglish } from "@/lib/i18n/config";
import { TOOL_EN, toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { jaToolPath, moreToolsJa, TOOL_JA } from "@/lib/tools/tool-ja";

// 每個工具頁最下面的「同類小工具」（2026-11-29，讓小工具好找）：從這頁的分類挑最多 4 個別的工具，優先放新的。
// 用 usePathname 判斷是哪一頁（ToolNote 是 server 元件、不是每頁都有傳 href；/tools/airport-distance/[route] 這種子頁也算）。列印不印。
export default function MoreTools() {
  const rawPath = usePathname();
  const locale = useLocale();
  const en = locale === "en";
  if (locale === "ja") return <MoreToolsJa path={rawPath.replace(/^\/ja/, "")} />;
  // 英文頁：網址去掉 /en 再對照；只列有英文版的工具
  const path = en ? rawPath.replace(/^\/en/, "") : rawPath;
  const here = ALL_TOOL_PAGES.find((t) => path === t.href || path.startsWith(`${t.href}/`));
  if (!here) return null;
  const hasEn = (t: { href: string }) => !en || (hasEnglish(t.href) && TOOL_EN[t.href]);
  // 三個總覽的成員頁（2026-12-03）：先列總覽自己（一定要在前 4 個裡，使用者才回得去），再補同一個總覽的其他成員；其他工具頁照舊挑同類
  const hub = here.hub;
  const hubPool = hub
    ? [...TOOL_PAGES.filter((t) => t.href === HUB_HREF[hub]), ...HUB_MEMBER_PAGES.filter((t) => t.hub === hub && t.href !== here.href)]
    : [];
  const same = (hub ? hubPool : TOOL_PAGES.filter((t) => t.kind === here.kind && t.href !== here.href))
    .filter(hasEn)
    .toSorted((a, b) => (hub ? 0 : Number(!!b.isNew) - Number(!!a.isNew)))
    .slice(0, 4);
  if (same.length === 0) return null;
  const kind = TOOL_KINDS.find((k) => k.kind === here.kind);
  const label = en ? kind?.labelEn : kind?.label;
  return (
    <aside className="mt-12 print:hidden" aria-label={en ? toolUiEn.moreTools : "其他小工具"}>
      {/* 手機 11px（2026-11-30 全站掃描：10px 小字，連結也太小）；桌機照舊 10px */}
      <p className="mb-3 text-[11px] sm:text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono">
        {en ? `More ${label} tools` : `同類小工具 · ${label}`}
        <Link href={toolPath(locale, "/tools")} className="inline-block py-1 -my-1 ml-3 normal-case tracking-normal hover:text-(--accent) transition-colors">
          {en ? toolUiEn.allTools(TOOL_PAGES.filter((t) => hasEnglish(t.href) && TOOL_EN[t.href]).length) : `全部 ${TOOL_PAGES.length} 個 →`}
        </Link>
      </p>
      <ul className="grid sm:grid-cols-2 gap-2">
        {same.map((t) => (
          <li key={t.href}>
            <Link href={toolPath(locale, t.href)} className="group block h-full border border-(--border) rounded-sm bg-(--surface) px-4 py-3 hover:border-(--accent) transition-colors">
              <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors">
                {en ? TOOL_EN[t.href].name : t.zh}
                {t.isNew && <span className="ml-2 text-[11px] sm:text-[10px] text-(--accent) font-mono">{en ? "New" : "新"}</span>}
              </span>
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
