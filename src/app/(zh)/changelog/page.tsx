import type { Metadata } from "next";
import DotList from "@/components/ui/DotList";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import TagBadge from "@/components/ui/TagBadge";
import { groupByMonth, groupByWeek, readChangelog, splitDetail, type ChangelogEntry } from "@/lib/ops/changelog";
import { REPO_URL, OWNER_NAME } from "@/lib/site/site";

// 網站更新紀錄（TODO B1，2026-11-21）：build 時從 git 的 feat commit 產生，說明見 lib/ops/changelog.ts。
// 頁尾「最後更新」連過來。靜態頁：每次部署重新 build 就會更新。
export const metadata: Metadata = withShare(
  {
    title: `更新紀錄 · Changelog — ${OWNER_NAME}`,
    description: "這個網站加過哪些功能：從 git 紀錄自動產生，每次部署更新。",
    alternates: { canonical: "/changelog", types: { "text/markdown": "/changelog.md" } },
  },
  { ownImage: true },
);

export default function ChangelogPage() {
  const all = readChangelog();
  const first = all[0];
  const months = groupByMonth(all);

  return (
    <PageShell
      eyebrow="Changelog"
      title={<DotList items={["更新紀錄", "Changelog"]} />}
      intro="這個網站長出了哪些功能。從 git 紀錄自動產生，每次部署更新；點右邊的代碼看那次改了什麼。"
    >
      {months.length === 0 ? (
        <p className="text-sm font-light text-(--muted)">目前讀不到更新紀錄。</p>
      ) : (
        <div className="space-y-12">
          {months.map(([month, items]) => {
            const [y, m] = month.split("-");
            return (
              <section key={month}>
                <h2 className="text-xs tracking-[0.2em] text-(--accent) font-mono mb-4">
                  {y} 年 {Number(m)} 月<span className="text-(--muted) tracking-normal"> · {items.length} 項</span>
                </h2>
                {/* 2026-11-29 美編：一個月一百多項，手機要滑二十幾個畫面。按週收合，只打開最新那一週 */}
                <div className="border-t border-(--border)">
                  {groupByWeek(items).map((w) => (
                    <details key={w.from} open={w.items[0] === first} className="group border-b border-(--border)">
                      <summary className="flex items-baseline gap-3 py-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-xs font-mono text-(--muted) hover:text-(--accent) transition-colors">
                        <span aria-hidden="true" className="group-open:hidden">▸</span>
                        <span aria-hidden="true" className="hidden group-open:inline">▾</span>
                        <span>
                          {w.from.slice(5).replace("-", "/")}
                          {w.to !== w.from && <> – {w.to.slice(5).replace("-", "/")}</>}
                        </span>
                        <span>· {w.items.length} 項</span>
                      </summary>
                      <EntryList items={w.items.slice(0, SHOW)} />
                      {w.items.length > SHOW && (
                        <details className="group/more border-t border-(--border)">
                          <summary className="py-3 pl-6 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-xs font-mono text-(--muted) hover:text-(--accent) transition-colors">
                            <span className="group-open/more:hidden">這週其他 {w.items.length - SHOW} 項 ▸</span>
                            <span className="hidden group-open/more:inline">這週其他 {w.items.length - SHOW} 項 ▾</span>
                          </summary>
                          <EntryList items={w.items.slice(SHOW)} />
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

function EntryList({ items }: { items: ChangelogEntry[] }) {
  return (
    <ul className="divide-y divide-(--border) border-t border-(--border)">
      {items.map((e) => (
        <Entry key={e.sha} e={e} />
      ))}
    </ul>
  );
}

function Entry({ e }: { e: ChangelogEntry }) {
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
          <TagBadge>{e.scope}</TagBadge>
        </span>
        {main}
        {detail && <span className="block mt-0.5 text-xs text-(--muted) leading-relaxed">{detail}</span>}
      </span>
      <a
        href={`${REPO_URL}/commit/${e.sha}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`commit ${e.sha}（GitHub）`}
        className="text-[11px] text-(--muted) hover:text-(--accent) transition-colors font-mono py-2 -my-2"
      >
        {e.sha}
      </a>
    </li>
  );
}
