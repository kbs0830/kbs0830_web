// 首頁的「旅行工具」入口（2026-12-02）：現在流量主要來自工具頁（機場飛多久、福岡天氣、消費稅、小港航班），
// 首頁原本沒有任何入口。Server Component、零 JS；排序是 /tools 同一份「近 30 天最常用」（features/home/lib/home-tools.ts）。
// 2026-12-08 第二輪：順序改成 作品 → 自介 → 工具 → 編號 03；只放最常用 3 個（HOME_TOOLS_COUNT）、桌機一排三欄。
// 2026-12-14 八方討論共識 3：lg 以上 6 格（兩排三欄，第 4～6 個 lg 以下 display:none，手機、平板不變）＋下面一列熱門分類文字連結＋「全部 N 個 →」
//   （lg 以上標題旁的「全部」藏起來、改放在這一列尾巴，同一個連結不出現兩次）。卡片字靠上、高度貼字，不再垂直置中留一塊空白（麻糬 H5）。
// 2026-12-07 B1：編號 — Tools、id="tools" 給鍵盤快捷鍵。第二批 #1：順序改成精選作品之後 → 編號 02（B1 時是 01、緊接 Hero）。手機：整列可點的清單（列高 ≥ 60px），sm 以上兩欄、lg 三欄的細框卡片。
import Link from "next/link";
import type { Locale } from "@/shared/i18n/config";
import { toolCardCount } from "@/features/tool-catalog/lib/tool-cards";
import { TOOL_JA } from "@/shared/registry/tool-ja";
import { HOME_TOOLS_COUNT, homeToolGroups, homeTools } from "@/features/home/lib/home-tools";
import Reveal from "@/shared/ui/Reveal";
import Eyebrow from "@/shared/ui/Eyebrow";
import SectionNo from "@/features/home/components/SectionNo";
import { HOME_WIDTH } from "@/shared/layout/home-width";

// pb-8／md:pb-12：下面接自介區（自己有 py-16／md:py-20），原本 pb-20／md:pb-32 加起來太長（2026-12-07 B1 量到的）
export default function HomeTools({ locale = "zh-Hant" }: { locale?: Locale }) {
  const tools = homeTools(locale);
  if (tools.length === 0) return null;
  const en = locale === "en";
  const ja = locale === "ja";
  const groups = homeToolGroups(locale);
  const allHref = ja ? "/ja/tools" : en ? "/en/tools" : "/tools";
  const allLabel = ja ? `すべてのツール（${TOOL_JA.length}）→` : en ? `All ${toolCardCount("en")} tools →` : `全部 ${toolCardCount()} 個 →`;

  return (
    <section id="tools" aria-labelledby="home-tools" className="pt-10 sm:pt-12 md:pt-16 pb-6 sm:pb-8 md:pb-12">
      <div className={`${HOME_WIDTH} mx-auto px-6`}>
        <Reveal className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 mb-6 sm:mb-8">
          <div>
            <Eyebrow className="mb-3">
              <SectionNo n={3} shift={!ja} /> — Tools
            </Eyebrow>
            <h2 id="home-tools" className="text-xl sm:text-2xl 3xl:text-3xl font-light text-(--text) font-serif whitespace-nowrap">
              {ja ? "旅行ツール" : en ? "Travel tools" : "旅行工具 · Travel Tools"}
            </h2>
          </div>
          {/* 連結本身 44px 高（手機點擊範圍）；英文總覽 /en/tools 2026-12-03 包 B 起有 */}
          <Link
            href={allHref}
            className="lg:hidden ml-auto shrink-0 inline-flex items-center min-h-11 text-xs 3xl:text-sm text-(--muted) hover:text-(--accent) transition-colors font-mono tracking-wide"
          >
            {ja ? "すべてのツール →" : en ? "All tools →" : `全部 ${toolCardCount()} 個 →`}
          </Link>
        </Reveal>

        <Reveal>
          <ul className="grid divide-y divide-(--border) border-y border-(--border) sm:grid-cols-3 sm:gap-4 sm:divide-y-0 sm:border-y-0">
            {tools.map((t, i) => (
              // 第 3 個在 lg 以下是看得到的最後一個，但 divide-y 只認 DOM 上的最後一個（後面還有 display:none 的 4～6）→ 自己拿掉底線，不然手機多 1px（390 對照抓到）
              <li key={t.href} className={i < HOME_TOOLS_COUNT ? `flex ${i === HOME_TOOLS_COUNT - 1 ? "max-lg:border-b-0" : ""}` : "hidden lg:flex"}>
                <Link
                  href={t.href}
                  data-track={`home-tool-${i + 1}`}
                  className="group flex-1 flex flex-col justify-center lg:justify-start min-h-16 py-3.5 sm:border sm:border-(--border) sm:rounded-sm sm:p-5 3xl:p-6 sm:bg-(--bg) sm:hover:border-(--accent) transition-colors"
                >
                  <span className="text-[0.9375rem] 3xl:text-lg font-light text-(--text) group-hover:text-(--accent) transition-colors">{t.name}</span>
                  <span className="mt-1 3xl:mt-1.5 text-xs 3xl:text-sm font-light text-(--muted) leading-relaxed line-clamp-2 text-pretty">{t.line}</span>
                </Link>
              </li>
            ))}
          </ul>

          {/* lg 以上：熱門分類（照組內最熱門工具的名次）＋全部 */}
          <div className="hidden lg:flex flex-wrap items-baseline gap-x-6 gap-y-2 mt-5 3xl:mt-6 text-xs 3xl:text-sm font-light">
            <span className="text-(--muted) font-mono tracking-wide">{ja ? "カテゴリ" : en ? "By topic" : "分類"}</span>
            {groups.map((g) => (
              <Link key={g.id} href={g.href} data-track={`home-tool-group-${g.id}`} className="inline-flex items-center min-h-8 text-(--text) hover:text-(--accent) underline decoration-(--border) underline-offset-4 hover:decoration-(--accent) transition-colors">
                {g.label}
              </Link>
            ))}
            <Link href={allHref} data-track="home-tools-all" className="ml-auto inline-flex items-center min-h-8 text-(--muted) hover:text-(--accent) transition-colors font-mono tracking-wide">
              {allLabel}
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
