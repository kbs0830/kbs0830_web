import Phrase from "@/shared/ui/Phrase";
import { biLocale, type Locale } from "@/shared/i18n/config";
import { TocSpy, TocToggle } from "@/features/blog/components/PostTocClient";

// 文章目錄（2026-12-01 改版，中英文章頁共用）。h2 有 3 個以上才出現（MIN_TOC_HEADINGS）。
// - 桌機（lg 以上）：內文右邊的側欄，跟著捲動黏在上方（sticky），目前讀到的那段左邊一條 accent 細線、字變深
// - 手機／平板：收在標題下方一行「▸ 目錄 · Contents（n）」，按了展開（<Collapse>）
// 「目前這段」：ol 設 scroll-target-group: auto，裡面的 <a href="#…"> 變成捲動標記，瀏覽器自己算哪個是 :target-current，零 JS。
// 不支援的瀏覽器由 TocSpy 加 data-current，樣式寫兩份（下面 TOC_CURRENT 的 :target-current 跟 Tailwind 的 data-current:）。
// ⚠️ :target-current 不能寫成 Tailwind class：Lightning CSS 不認得、每處理一次 CSS 就印一次警告（next dev 跑 E2E 會印幾十萬次，
// 文章 css-warning-flooded-ci-runner 那次就是 ::scroll-marker）。照那次的修法寫成 React 19 的 <style href precedence> 字串，不經過 CSS 處理流程
const TOC_CURRENT = `[data-toc] a:target-current{color:var(--text)}[data-toc="side"] a:target-current{border-color:var(--accent)}`;
// 原本（2026-11-09）是 4 個小標以上才出現的原生 <details>，預設收起、桌機也一樣收在標題下面
export const MIN_TOC_HEADINGS = 3;

type Heading = { text: string; id: string };

const LABEL = { "zh-Hant": "目錄 · Contents", en: "Contents" } as const;

function TocList({ headings, locale, side }: { headings: Heading[]; locale: Locale; side?: boolean }) {
  return (
    <>
    <style href="post-toc-current" precedence="default">{TOC_CURRENT}</style>
    <ol data-toc={side ? "side" : "inline"} className={`[scroll-target-group:auto] ${side ? "border-l border-(--border)" : "space-y-1.5"}`}>
      {headings.map((h) => (
        <li key={h.id}>
          <a
            href={`#${h.id}`}
            className={`block text-[13px] leading-snug text-(--muted) hover:text-(--accent) transition-[color,border-color] duration-300 ease-(--ease-ma) data-current:text-(--text) ${
              side ? "-ml-px border-l border-transparent pl-4 py-1.5 data-current:border-(--accent)" : "py-0.5"
            }`}
          >
            {locale === "en" ? h.text : <Phrase>{h.text}</Phrase>}
          </a>
        </li>
      ))}
    </ol>
    </>
  );
}

/** 手機／平板：標題下方收合的一行（lg 以上不顯示，改用側欄） */
export function PostTocInline({ headings, locale }: { headings: Heading[]; locale: Locale }) {
  if (headings.length < MIN_TOC_HEADINGS) return null;
  return (
    <nav aria-label={LABEL[biLocale(locale)]} className="lg:hidden print:hidden">
      <TocToggle label={locale === "en" ? `${LABEL.en} (${headings.length})` : `${LABEL["zh-Hant"]}（${headings.length}）`}>
        <TocList headings={headings} locale={locale} />
      </TocToggle>
    </nav>
  );
}

/** 桌機：內文右邊的側欄。放在文章外框的 grid 第二欄 */
export function PostTocSide({ headings, locale }: { headings: Heading[]; locale: Locale }) {
  if (headings.length < MIN_TOC_HEADINGS) return null;
  return (
    <aside className="hidden lg:block print:hidden">
      {/* top-24：固定頁首的高度再留一點；太長的目錄自己捲，不會被切掉 */}
      <nav aria-label={LABEL[biLocale(locale)]} className="sticky top-24 mt-10 max-h-[calc(100svh-8rem)] overflow-y-auto overscroll-contain">
        <p className="mb-4 text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono">{LABEL[biLocale(locale)]}</p>
        <TocList headings={headings} locale={locale} side />
      </nav>
      <TocSpy />
    </aside>
  );
}
