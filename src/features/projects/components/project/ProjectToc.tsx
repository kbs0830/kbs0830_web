import type { OutlinePart } from "@/features/projects/lib/project-outline";

// 作品頁目錄（2026-12-01 case study 改版）。另一個工人在做文章頁的目錄，兩個先各自做，之後再決定要不要合併。
// 零 JS：
// - 桌機（lg 以上）：右邊一欄 sticky，大標題＋小標題
// - 手機／平板：內文前面一個 <details>，預設收起（展開才佔位置）
// 目前讀到哪一段：CSS 的 scroll-target-group＋:target-current（Chrome 140 起；不支援的瀏覽器就是一般目錄，不會壞）。
// 這兩個寫成字串、不放 globals.css：Lightning CSS 不認得，next dev 每處理一次印一次警告（2026-11-28 首頁輪播洗爆 CI log 的教訓，見 LatestPosts.tsx）
const TOC_CSS = `.project-toc { scroll-target-group: auto; }
.project-toc a:target-current { color: var(--accent); }
.project-toc a:target-current::before { background: var(--accent); }`;

function TocList({ parts, en, compact = false }: { parts: OutlinePart[]; en: boolean; compact?: boolean }) {
  return (
    <ol className={compact ? "space-y-1" : "space-y-2"}>
      {parts.map((p) => (
        <li key={p.id}>
          <a
            href={`#${p.id}`}
            className="relative block py-1 pl-3 text-[13px] text-(--text) hover:text-(--accent) transition-colors before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-3 before:w-px before:bg-(--border)"
          >
            {en ? p.en : p.zh}
          </a>
          {p.subs.length > 0 && (
            <ol className="mt-0.5 mb-1">
              {p.subs.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="relative block py-1 pl-6 text-xs font-light text-(--muted) hover:text-(--accent) transition-colors leading-snug before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-3 before:w-px before:bg-transparent"
                  >
                    {en ? s.en : s.zh}
                  </a>
                </li>
              ))}
            </ol>
          )}
        </li>
      ))}
    </ol>
  );
}

/** 桌機右欄（放在 lg:grid 的第二欄裡） */
export function ProjectTocAside({ parts, en }: { parts: OutlinePart[]; en: boolean }) {
  return (
    <aside className="hidden lg:block">
      <style href="project-toc" precedence="default">{TOC_CSS}</style>
      <nav aria-label={en ? "On this page" : "本頁目錄"} className="project-toc sticky top-24 max-h-[calc(100svh-8rem)] overflow-y-auto">
        <p className="mb-3 text-[11px] font-mono tracking-[0.2em] uppercase text-(--muted)">
          {en ? "Contents" : <>目次<span className="normal-case tracking-normal"> · Contents</span></>}
        </p>
        <TocList parts={parts} en={en} />
      </nav>
    </aside>
  );
}

/** 手機／平板：內文前面、預設收起 */
export function ProjectTocInline({ parts, en, className = "" }: { parts: OutlinePart[]; en: boolean; className?: string }) {
  return (
    <details className={`lg:hidden group border-b border-(--border) ${className}`}>
      <summary className="flex items-center justify-between gap-3 py-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-[11px] font-mono tracking-[0.2em] uppercase text-(--muted)">
        <span>{en ? "Contents" : <>目次<span className="normal-case tracking-normal"> · Contents</span></>}</span>
        <span aria-hidden className="text-(--accent) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
      </summary>
      <nav aria-label={en ? "On this page" : "本頁目錄"} className="pb-4">
        <TocList parts={parts} en={en} compact />
      </nav>
    </details>
  );
}
