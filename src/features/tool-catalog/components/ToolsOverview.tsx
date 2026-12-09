import type { CSSProperties } from "react";
import Link from "next/link";
import type { Route } from "next";
import DotList from "@/shared/ui/DotList";
import PageShell from "@/shared/layout/PageShell";
import ToolRow, { type RowTool } from "@/features/tool-catalog/components/ToolRow";
import ToolSearch from "@/features/tool-catalog/components/ToolSearch";
import FavTools from "@/features/tool-catalog/components/FavTools";
import { rankOverview, splitSeasonal, type OverviewTool } from "@/features/tool-catalog/lib/tools-overview";
import { readToolViews, toolsToday } from "@/features/tool-catalog/lib/tool-views";
import { HUB_HREF, TOOL_PAGES, TOPIC_PAGES } from "@/shared/registry/tool-registry";
import { hasEnglish } from "@/shared/i18n/config";
import { TOOL_EN } from "@/shared/registry/tool-en";

// 小工具總覽本體：中文 /tools、英文 /en/tools 共用（2026-12-01 改版；2026-12-03 全站 UI/UX 健檢包 B）。
// - 分組只有一套：site-map.ts 的 TOOL_GROUPS（右上角選單、工具頁尾「同組小工具」同一份），組的順序固定、組內照近 30 天瀏覽數
// - 三個總覽入口（機場與航班、日本旅行指南、台灣開放資料）拆掉：成員直接列在組裡，從這頁到任何工具都只要點一下；
//   入口頁網址留著當「主題頁」，組的最後一行連過去（搜尋時藏起來）
// - 最上面「最常用」3 個（原本 6 格、跟下面清單重複太多）；「新」只給 NEW_DAYS 天內上線的（features/tool-catalog/lib/tools-overview.ts）
// - 2026-12-08（U11）：季節頁（櫻花、滑雪、雪祭、年末年始）從「天氣與行程」拆出另成一組（只在這頁；選單的分組不變，splitSeasonal）；☆ 在「最常用」下面加一行說明
// - 分類膠囊列手機橫捲，用包 A 的共用 class filter-scroll（右側淡出＝還有更多）
// - Server Component：清單在 HTML 裡、不送整份清單的 React 元件到瀏覽器。client 的只有搜尋框（用 <style> 藏沒中的列）、星號、「我的收藏」
// - 英文版只列有英文頁的工具（hasEnglish＋TOOL_EN），最下面一行說還有幾個只有中文、連到中文總覽；看得到的地方不能有漢字（e2e/i18n.spec.ts）

const chip =
  "inline-flex items-center gap-1.5 min-h-11 px-3 text-xs whitespace-nowrap border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors";
const heading = "text-xs tracking-[0.2em] text-(--accent) font-mono";

export default function ToolsOverview({ locale = "zh-Hant" }: { locale?: "zh-Hant" | "en" }) {
  const en = locale === "en";
  const { source, ranked, groups: allGroups } = rankOverview(readToolViews(), toolsToday());
  const has = (t: OverviewTool) => !en || (hasEnglish(t.href) && !!TOOL_EN[t.href]);
  const groups = splitSeasonal(allGroups.map((g) => ({ ...g, tools: g.tools.filter(has) })).filter((g) => g.tools.length > 0));
  const ordered = groups.flatMap((g) => g.tools);
  const popular = ranked.filter(has).slice(0, 3);
  const row = (t: OverviewTool): RowTool =>
    en
      ? { href: t.href, link: `/en${t.href}` as Route, name: TOOL_EN[t.href].name, line: t.lineEn, isNew: t.isNew }
      : { href: t.href, link: t.href, name: t.zh, sub: t.en, line: t.line, isNew: t.isNew };
  const groupName = (g: (typeof groups)[number]) => (en ? g.en : g.zh);
  const chineseOnly = en ? TOOL_PAGES.length - ordered.length : 0;
  const topicName = (id: keyof typeof HUB_HREF) => {
    const p = TOPIC_PAGES.find((t) => t.href === HUB_HREF[id]);
    return en ? (TOOL_EN[HUB_HREF[id]]?.name ?? p?.en ?? "") : (p?.zh ?? "");
  };

  return (
    <PageShell
      locale={locale}
      eyebrow="Tools"
      title={en ? "Tools" : <DotList items={["道具", "小工具"]} />}
      intro={
        en
          ? `${ordered.length} free tools I use myself for trips to Japan, getting around Taiwan and running this site, in ${groups.length} groups. No sign-up, and nothing you type is stored.`
          : `${ordered.length} 個旅行跟寫程式時自己會用的小工具，分 ${groups.length} 組，免費、不用登入，輸入的東西不存。最常用的排在前面。`
      }
    >
      <div className="space-y-7 sm:space-y-10">
        <ToolSearch
          en={en}
          items={ordered.map((t) => {
            const r = row(t);
            const g = groups.find((x) => x.id === t.group);
            return { href: t.href, link: r.link, title: r.name, sub: en ? "" : t.en, keywords: en ? `${t.lineEn} ${TOOL_EN[t.href]?.desc ?? ""} ${g?.en ?? ""}` : `${t.line} ${t.desc} ${g?.zh ?? ""} ${g?.en ?? ""}`, group: t.group };
          })}
        />

        {/* 分類跳轉：手機一行橫向捲動（filter-scroll：右側淡出＝還有更多），桌機自然換行 */}
        <nav data-tools-extra aria-label={en ? "Tool groups" : "工具分類"} className="filter-scroll -mx-6 px-6 sm:mx-0 sm:px-0 overflow-x-auto">
          <ul className="flex sm:flex-wrap gap-2 w-max sm:w-auto">
            {groups.map((g) => (
              <li key={g.id}>
                <a href={`#g-${g.id}`} data-track={`tools-chip-${g.id}`} className={chip}>
                  {groupName(g)}
                  <span className="font-mono text-[11px]">{g.tools.length}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <section data-tools-extra aria-labelledby="tools-popular">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="tools-popular" className={`${heading} shrink-0 whitespace-nowrap`}>
              {en ? "Most used" : "最常用 · Most used"}
            </h2>
            <p className="text-[11px] text-(--muted) font-mono text-right">
              {source === "stats" ? (en ? "Last 30 days" : "近 30 天瀏覽最多") : en ? "My picks for now" : "瀏覽資料還不夠，先照站長推薦"}
            </p>
          </div>
          <ul className="mt-2 grid md:grid-cols-3 md:gap-x-8 border-t border-(--border)">
            {popular.map((t) => (
              <ToolRow key={t.href} t={row(t)} en={en} />
            ))}
          </ul>
          {/* ☆ 的說明（2026-12-08 U11）：第一次看到星號的地方講一次 */}
          <p className="mt-2 text-[11px] font-light text-(--muted) leading-relaxed">
            {en ? (
              <>Tap ☆ to pin a tool to the top (this browser only).</>
            ) : (
              <>點右邊的 ☆ 收藏，排到最上面（只存這個瀏覽器）。</>
            )}
          </p>
        </section>

        <FavTools tools={ordered.map(row)} en={en} />

        <div data-tools-list className="space-y-8 sm:space-y-12">
          {groups.map((g) => (
            <section
              key={g.id}
              id={`g-${g.id}`}
              data-group={g.id}
              aria-labelledby={`tools-${g.id}`}
              // 第一屏外的分組先跳過排版（globals.css .cv-group）；在視窗裡的 auto 會照常渲染
              className="cv-group scroll-mt-20"
              style={{ "--r1": g.tools.length, "--r2": Math.ceil(g.tools.length / 2), "--r3": Math.ceil(g.tools.length / 3) } as CSSProperties}
            >
              <div className="flex items-baseline justify-between gap-3">
                <h2 id={`tools-${g.id}`} className={heading}>
                  {groupName(g)}
                  {!en && <span className="hidden sm:inline text-(--muted)"> · {g.en}</span>}
                </h2>
                {/* 組內總數：搜尋時藏起來（不然篩到剩 2 個還寫 4 個） */}
                <span data-tools-extra className="text-[11px] text-(--muted) font-mono shrink-0">
                  {en ? g.tools.length : `${g.tools.length} 個`}
                </span>
              </div>
              <p className="mt-1 mb-2 text-xs font-light text-(--muted)">{en ? g.noteEn : g.note}</p>
              <ul className="grid md:grid-cols-2 lg:grid-cols-3 md:gap-x-8 border-t border-(--border)">
                {g.tools.map((t) => (
                  <ToolRow key={t.href} t={row(t)} en={en} />
                ))}
              </ul>
              {/* 主題頁（舊的總覽入口）：不是必經的一層，只是同主題的整理＋直飛總表等相關頁、常見問答 */}
              {g.topic && (
                <p data-tools-extra className="mt-1">
                  <Link
                    href={`${en ? "/en" : ""}${HUB_HREF[g.topic] as string}` as Route}
                    className="inline-flex items-center min-h-11 text-xs font-light text-(--muted) hover:text-(--accent) transition-colors"
                  >
                    {en ? `Topic page: ${topicName(g.topic)} →` : `主題整理：${topicName(g.topic)} →`}
                  </Link>
                </p>
              )}
            </section>
          ))}
        </div>

        {en && chineseOnly > 0 && (
          <p data-tools-extra className="text-xs font-light text-(--muted) leading-relaxed">
            {chineseOnly} more {chineseOnly === 1 ? "tool is" : "tools are"} only in Chinese for now, such as the Taiwan election map.{" "}
            <Link href="/tools" hrefLang="zh-Hant" className="inline-flex items-center min-h-11 text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
              Chinese tool list →
            </Link>
          </p>
        )}
      </div>
    </PageShell>
  );
}
