// 首頁的「旅行工具」入口（2026-12-02）：現在流量主要來自工具頁（機場飛多久、福岡天氣、消費稅、小港航班），
// 首頁原本沒有任何入口。Server Component、零 JS；排序是 /tools 同一份「近 30 天最常用」（features/home/lib/home-tools.ts）。
// 2026-12-08 第二輪：順序改成 作品 → 自介 → 工具 → 編號 03；只放最常用 3 個（HOME_TOOLS_COUNT）、桌機一排三欄。
// 2026-12-07 B1：編號 — Tools、id="tools" 給鍵盤快捷鍵。第二批 #1：順序改成精選作品之後 → 編號 02（B1 時是 01、緊接 Hero）。手機：整列可點的清單（列高 ≥ 60px），sm 以上兩欄、lg 三欄的細框卡片。
import Link from "next/link";
import type { Locale } from "@/shared/i18n/config";
import { toolCardCount } from "@/features/tool-catalog/lib/tool-cards";
import { homeTools } from "@/features/home/lib/home-tools";
import Reveal from "@/shared/ui/Reveal";
import Eyebrow from "@/shared/ui/Eyebrow";
import { HOME_WIDTH } from "@/shared/layout/home-width";

// pb-8／md:pb-12：下面接自介區（自己有 py-16／md:py-20），原本 pb-20／md:pb-32 加起來太長（2026-12-07 B1 量到的）
export default function HomeTools({ locale = "zh-Hant" }: { locale?: Locale }) {
  const tools = homeTools(locale);
  if (tools.length === 0) return null;
  const en = locale === "en";
  const ja = locale === "ja";

  return (
    <section id="tools" aria-labelledby="home-tools" className="pt-10 sm:pt-12 md:pt-16 pb-6 sm:pb-8 md:pb-12">
      <div className={`${HOME_WIDTH} mx-auto px-6`}>
        <Reveal className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 mb-6 sm:mb-8">
          <div>
            <Eyebrow className="mb-3">03 — Tools</Eyebrow>
            <h2 id="home-tools" className="text-xl sm:text-2xl 3xl:text-3xl font-light text-(--text) font-serif whitespace-nowrap">
              {ja ? "旅行ツール" : en ? "Travel tools" : "旅行工具 · Travel Tools"}
            </h2>
          </div>
          {/* 連結本身 44px 高（手機點擊範圍）；英文總覽 /en/tools 2026-12-03 包 B 起有 */}
          <Link
            href={ja ? "/ja/tools" : en ? "/en/tools" : "/tools"}
            className="ml-auto shrink-0 inline-flex items-center min-h-11 text-xs 3xl:text-sm text-(--muted) hover:text-(--accent) transition-colors font-mono tracking-wide"
          >
            {ja ? "すべてのツール →" : en ? "All tools →" : `全部 ${toolCardCount()} 個 →`}
          </Link>
        </Reveal>

        <Reveal>
          <ul className="grid divide-y divide-(--border) border-y border-(--border) sm:grid-cols-3 sm:gap-4 sm:divide-y-0 sm:border-y-0">
            {tools.map((t) => (
              <li key={t.href} className="flex">
                <Link
                  href={t.href}
                  className="group flex-1 flex flex-col justify-center min-h-16 py-3.5 sm:border sm:border-(--border) sm:rounded-sm sm:p-5 3xl:p-6 sm:bg-(--bg) sm:hover:border-(--accent) transition-colors"
                >
                  <span className="text-[0.9375rem] 3xl:text-lg font-light text-(--text) group-hover:text-(--accent) transition-colors">{t.name}</span>
                  <span className="mt-1 3xl:mt-1.5 text-xs 3xl:text-sm font-light text-(--muted) leading-relaxed line-clamp-2 text-pretty">{t.line}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
