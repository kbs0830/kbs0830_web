import PageShell from "@/shared/layout/PageShell";
import DotList from "@/shared/ui/DotList";
import TagBadge from "@/shared/ui/TagBadge";
import { groupByMonth, groupByWeek, readChangelog, splitDetail, type ChangelogEntry } from "@/features/ops/lib/changelog";
import { REPO_URL } from "@/shared/site/site";
import type { Locale } from "@/shared/i18n/config";

// /changelog 跟 /en/changelog 共用的畫面（2026-12-02）。metadata 在各自的 page.tsx。
// 英文版：頁框、月／週標題、分類名都是英文；每一項的內容是 git commit 訊息（build 時自動產生、中文），
// 標 lang="zh-Hant" 原樣顯示，不逐項翻譯（幾百項、每次部署都會新增，頁面上也有一句說明）。

/** 分類（中文，changelog.ts 的 SCOPE_NAMES）→ 英文 */
const SCOPE_EN: Record<string, string> = {
  機場時刻表: "Airport schedules",
  API: "API",
  部落格: "Blog",
  本站構造: "Colophon",
  網站圖示: "Site icons",
  Cloudflare: "Cloudflare",
  飛行紀錄: "Flights",
  頁尾: "Footer",
  首頁: "Home",
  住宿紀錄: "Hotels",
  手機版: "Mobile",
  維運: "Ops",
  作品集: "Portfolio",
  作品: "Projects",
  自家雷達: "Home radar",
  安全性: "Security",
  SEO: "SEO",
  訪客分析: "Visitor stats",
  維運狀態: "Status",
  旅行地球: "Travel globe",
  介面: "UI",
  網站: "Site",
};

const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function ChangelogView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const all = readChangelog();
  const first = all[0];
  const months = groupByMonth(all);

  return (
    <PageShell
      locale={locale}
      eyebrow="Changelog"
      title={en ? "Changelog" : <DotList items={["更新紀錄", "Changelog"]} />}
      intro={
        en
          ? "The features this site has grown. Generated automatically from the git history and updated on every deployment; click the code on the right to see what changed. The entries are the commit messages themselves, so they are in Chinese."
          : "這個網站長出了哪些功能。從 git 紀錄自動產生，每次部署更新；點右邊的代碼看那次改了什麼。"
      }
    >
      {months.length === 0 ? (
        <p className="text-sm font-light text-(--muted)">{en ? "The changelog cannot be read right now." : "目前讀不到更新紀錄。"}</p>
      ) : (
        <div className="space-y-12">
          {months.map(([month, items]) => {
            const [y, m] = month.split("-");
            return (
              <section key={month}>
                <h2 className="text-xs tracking-[0.2em] text-(--accent) font-mono mb-4">
                  {en ? `${MONTHS_EN[Number(m) - 1]} ${y}` : `${y} 年 ${Number(m)} 月`}
                  <span className="text-(--muted) tracking-normal"> · {en ? `${items.length} ${items.length === 1 ? "item" : "items"}` : `${items.length} 項`}</span>
                </h2>
                {/* 2026-11-29 美編：一個月一百多項，手機要滑二十幾個畫面。按週收合，只打開最新那一週 */}
                <div className="border-t border-(--border)">
                  {groupByWeek(items).map((w) => (
                    <details key={w.from} open={w.items[0] === first} className="group border-b border-(--border)">
                      <summary className="flex items-baseline gap-3 py-3.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-xs font-mono text-(--muted) hover:text-(--accent) transition-colors">
                        <span aria-hidden="true" className="group-open:hidden">▸</span>
                        <span aria-hidden="true" className="hidden group-open:inline">▾</span>
                        <span>
                          {w.from.slice(5).replace("-", "/")}
                          {w.to !== w.from && <> – {w.to.slice(5).replace("-", "/")}</>}
                        </span>
                        <span>· {en ? `${w.items.length} ${w.items.length === 1 ? "item" : "items"}` : `${w.items.length} 項`}</span>
                      </summary>
                      <EntryList items={w.items.slice(0, SHOW)} en={en} />
                      {w.items.length > SHOW && (
                        <details className="group/more border-t border-(--border)">
                          <summary className="py-3.5 pl-6 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-xs font-mono text-(--muted) hover:text-(--accent) transition-colors">
                            <span className="group-open/more:hidden">{en ? `${w.items.length - SHOW} more this week` : `這週其他 ${w.items.length - SHOW} 項`} ▸</span>
                            <span className="hidden group-open/more:inline">{en ? `${w.items.length - SHOW} more this week` : `這週其他 ${w.items.length - SHOW} 項`} ▾</span>
                          </summary>
                          <EntryList items={w.items.slice(SHOW)} en={en} />
                        </details>
                      )}
                    </details>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}

// 一週可能一百多項（2026-11 最後一週 116 項），先列最新 10 項，其他再收一層
const SHOW = 10;

function EntryList({ items, en }: { items: ChangelogEntry[]; en: boolean }) {
  return (
    <ul className="divide-y divide-(--border) border-t border-(--border)">
      {items.map((e) => (
        <Entry key={e.sha} e={e} en={en} />
      ))}
    </ul>
  );
}

function Entry({ e, en }: { e: ChangelogEntry; en: boolean }) {
  const { main, detail } = splitDetail(e.text);
  return (
    <li className="py-3 grid grid-cols-[auto_1fr_auto] items-baseline gap-x-3 gap-y-1">
      <time dateTime={e.date} className="text-[11px] text-(--muted) font-mono">
        {e.date.slice(5)}
      </time>
      {/* min-w-0＋overflow-wrap:anywhere（2026-12-01）：commit 標題裡一串斜線路徑（「/en/now、/en/uses、/en/developers、/en/colophon」）瀏覽器不會在斜線換行，
          中間這欄被最長的那串撐寬，320px 整頁多出 157px（部署後的溢出檢查抓到）。平常照舊在詞之間換行，真的放不下才從中間斷 */}
      <span className="min-w-0 [overflow-wrap:anywhere] text-[15px] sm:text-sm font-light text-(--text) leading-relaxed">
        <span className="mr-2 align-[1px]">
          <TagBadge>{en ? (SCOPE_EN[e.scope] ?? "Site") : e.scope}</TagBadge>
        </span>
        <span lang={en ? "zh-Hant" : undefined}>
          {main}
          {detail && <span className="block mt-0.5 text-xs text-(--muted) leading-relaxed">{detail}</span>}
        </span>
      </span>
      <a
        href={`${REPO_URL}/commit/${e.sha}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={en ? `commit ${e.sha} (GitHub)` : `commit ${e.sha}（GitHub）`}
        className="text-[11px] text-(--muted) hover:text-(--accent) transition-colors font-mono max-sm:inline-flex max-sm:items-center max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center max-sm:-my-3.5 sm:py-2 sm:-my-2"
      >
        {e.sha}
      </a>
    </li>
  );
}
