import type { Metadata } from "next";
import Link from "next/link";
import DotList from "@/components/ui/DotList";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import ToolRow from "@/components/tools/overview/ToolRow";
import ToolSearch from "@/components/tools/overview/ToolSearch";
import FavTools from "@/components/tools/overview/FavTools";
import { rankOverview } from "@/lib/site/tools-overview";
import { readToolViews } from "@/lib/stats/tool-views";
import { OWNER_NAME } from "@/lib/site/site";

// 小工具總覽（2026-11-24 起；2026-12-01 改版，使用者：「我要網站改版！」）。
// - 分組、每個工具一句話、手動順序：lib/site/tools-overview.ts（總覽自己的 6 組，右上角選單照舊用 TOOL_KINDS 的 4 類）
// - 最常用排前面：lib/stats/tool-views.ts 讀 /stats 同一份 visits-detail.json 的近 30 天瀏覽數（build 時讀，每次部署重排；不要改回 "use cache"，原因見該檔）；資料不夠就照手動順序
// - 這頁是 Server Component：清單在 HTML 裡、不送整份清單的 React 元件到瀏覽器。client 的只有搜尋框（用 <style> 藏沒中的列）、星號、「我的收藏」
// - 清單跟 Ctrl+K 共用 lib/site/site-map.ts 的 TOOL_PAGES（名稱、英文名、長說明）
export const metadata: Metadata = withShare({
  title: `小工具 · Tools — ${OWNER_NAME}`,
  description: "免費線上小工具：日幣換匯哪家銀行便宜、日本消費稅與退稅試算、台灣飛福岡班機、機場距離、METAR 解讀、坪畳換算、AI 爬蟲與 CSP 檢查、時間戳記轉換。不用登入、不存你輸入的東西。",
  alternates: { canonical: "/tools" },
}, { ownImage: true });

const chip =
  "inline-flex items-center gap-1.5 min-h-11 px-3 text-xs whitespace-nowrap border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors";

export default function ToolsPage() {
  const { source, popular, groups } = rankOverview(readToolViews());
  const ordered = groups.flatMap((g) => g.tools);
  const rows = ordered.map(({ href, zh, en, line, isNew }) => ({ href, zh, en, line, isNew }));
  const label = new Map(groups.map((g) => [g.id, `${g.label} ${g.en}`]));

  return (
    <PageShell
      eyebrow="Tools"
      title={<DotList items={["道具", "小工具"]} />}
      intro={`${ordered.length} 個旅行跟寫程式時自己會用的小工具，免費、不用登入，輸入的東西不存。最常用的排在前面。`}
    >
      <div className="space-y-7 sm:space-y-10">
        <ToolSearch
          items={ordered.map((t) => ({ href: t.href, title: t.zh, sub: t.en, keywords: `${t.line} ${t.desc} ${label.get(t.group) ?? ""}`, group: t.group }))}
        />

        {/* 分類跳轉：手機一行橫向捲動（不換行，省高度），桌機自然換行 */}
        <nav data-tools-extra aria-label="工具分類" className="-mx-6 px-6 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none]">
          <ul className="flex sm:flex-wrap gap-2 w-max sm:w-auto">
            {groups.map((g) => (
              <li key={g.id}>
                <a href={`#g-${g.id}`} className={chip}>
                  {g.label}
                  <span className="font-mono text-[11px]">{g.tools.length}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <section data-tools-extra aria-labelledby="tools-popular">
          <div className="flex items-baseline justify-between gap-3 mb-3">
            <h2 id="tools-popular" className="text-xs tracking-[0.2em] text-(--accent) font-mono">
              常用 · Popular
            </h2>
            <p className="text-[11px] text-(--muted) font-mono">{source === "stats" ? "近 30 天瀏覽最多" : "瀏覽資料還不夠，先照站長推薦"}</p>
          </div>
          <ol className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {popular.map((t, i) => (
              <li key={t.href}>
                <Link
                  href={t.href}
                  className="flex items-center gap-2 h-full min-h-11 px-3 py-2 border border-(--border) rounded-sm text-sm font-light text-(--text) hover:text-(--accent) hover:border-(--accent) transition-colors"
                >
                  <span aria-hidden className="font-mono text-[10px] text-(--muted)">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {t.zh}
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <FavTools tools={rows} />

        <div data-tools-list className="space-y-8 sm:space-y-12">
          {groups.map((g) => (
            <section key={g.id} id={`g-${g.id}`} data-group={g.id} aria-labelledby={`tools-${g.id}`} className="scroll-mt-20">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id={`tools-${g.id}`} className="text-xs tracking-[0.2em] text-(--accent) font-mono">
                  {g.label} <span className="text-(--muted)">· {g.en}</span>
                </h2>
                {/* 組內總數：搜尋時藏起來（不然篩到剩 2 個還寫 4 個） */}
                <span data-tools-extra className="text-[11px] text-(--muted) font-mono shrink-0">
                  {g.tools.length} 個
                </span>
              </div>
              <p className="mt-1 mb-2 text-xs font-light text-(--muted)">{g.note}</p>
              <ul className="grid md:grid-cols-2 lg:grid-cols-3 md:gap-x-8 border-t border-(--border)">
                {g.tools.map(({ href, zh, en, line, isNew }) => (
                  <ToolRow key={href} t={{ href, zh, en, line, isNew }} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </PageShell>
  );
}
