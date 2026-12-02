// 首頁的「旅行工具」入口（2026-12-02）：現在流量主要來自工具頁（機場飛多久、福岡天氣、消費稅、小港航班），
// 首頁原本沒有任何入口。Server Component、零 JS；排序是 /tools 同一份「近 30 天最常用」（lib/site/home-tools.ts）。
// 不編號、不進 NavBar（跟 LatestPosts 一樣是延伸，不是新的一區）。手機：整列可點的清單（列高 ≥ 60px），sm 以上兩欄、lg 三欄的細框卡片。
import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import { TOOL_PAGES } from "@/lib/site/site-map";
import { homeTools } from "@/lib/site/home-tools";
import Reveal from "@/components/ui/Reveal";
import Eyebrow from "@/components/ui/Eyebrow";
import { HOME_WIDTH } from "@/components/layout/home-width";

export default function HomeTools({ locale = "zh-Hant" }: { locale?: Locale }) {
  const tools = homeTools(locale);
  if (tools.length === 0) return null;
  const en = locale === "en";
  const ja = locale === "ja";

  return (
    <section aria-labelledby="home-tools" className="pb-20 md:pb-32">
      <div className={`${HOME_WIDTH} mx-auto px-6`}>
        <Reveal className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 mb-8 border-t border-(--border) pt-12">
          <div>
            <Eyebrow className="mb-3">Tools</Eyebrow>
            <h2 id="home-tools" className="text-xl sm:text-2xl 3xl:text-3xl font-light text-(--text) font-serif whitespace-nowrap">
              {ja ? "旅行ツール" : en ? "Travel tools" : "旅行工具 · Travel Tools"}
            </h2>
          </div>
          {/* 連結本身 44px 高（手機點擊範圍）；英文版沒有 /en/tools，連到中文總覽並標明 */}
          <Link
            href={ja ? "/ja/tools" : "/tools"}
            hrefLang={en ? "zh-Hant" : undefined}
            className="ml-auto shrink-0 inline-flex items-center min-h-11 text-xs text-(--muted) hover:text-(--accent) transition-colors font-mono tracking-wide"
          >
            {ja ? "すべてのツール →" : en ? "All tools (in Chinese) →" : `全部 ${TOOL_PAGES.length} 個 →`}
          </Link>
        </Reveal>

        <Reveal>
          <ul className="grid divide-y divide-(--border) border-y border-(--border) sm:grid-cols-2 sm:gap-4 sm:divide-y-0 sm:border-y-0 lg:grid-cols-3">
            {tools.map((t) => (
              <li key={t.href} className="flex">
                <Link
                  href={t.href}
                  className="group flex-1 flex flex-col justify-center min-h-16 py-3.5 sm:border sm:border-(--border) sm:rounded-sm sm:p-5 sm:bg-(--bg) sm:hover:border-(--accent) transition-colors"
                >
                  <span className="text-[15px] font-light text-(--text) group-hover:text-(--accent) transition-colors">{t.name}</span>
                  <span className="mt-1 text-xs font-light text-(--muted) leading-relaxed line-clamp-2 text-pretty">{t.line}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
