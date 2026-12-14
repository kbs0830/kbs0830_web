// 首頁的最新文章（TODO「首頁顯示最新文章」，2026-11-09）：部落格原本只靠頁尾一個小連結。
// Server Component，零 JS。2026-12-07 B1：編號 04 — Blog（id="blog" 給鍵盤快捷鍵 4）；NavBar 的「記事」連到 /blog 頁。
import Link from "next/link";
import { ViewTransition } from "react";
import { getAllPosts } from "@/features/blog/lib/blog";
import { getAllPostsEn } from "@/features/blog/lib/blog-en";
import type { Locale } from "@/shared/i18n/config";
import Reveal from "@/shared/ui/Reveal";
import Eyebrow from "@/shared/ui/Eyebrow";
import SectionNo from "@/features/home/components/SectionNo";
import { HOME_WIDTH } from "@/shared/layout/home-width";
import Phrase from "@/shared/ui/Phrase";

// 輪播圓點的規則不放 globals.css：Lightning CSS（Next 的 CSS 處理）不認得 ::scroll-marker-group／::scroll-marker，
// next dev 每處理一次就印一次警告，CI 一次 E2E 印了 45 萬次、log 大到卡住 runner（2026-11-28）。寫成字串就不經過它。
// 圓點 6px，可點範圍 24px（WCAG 2.5.8 目標尺寸）。href＋precedence：React 19 會把它提到 <head>、只放一份
const CAROUSEL_MARKERS = `@media (width < 640px) {
  .post-carousel::scroll-marker-group { display: flex; justify-content: center; gap: 4px; margin-top: 12px; }
  .post-carousel [data-marker]::scroll-marker {
    content: "" / attr(data-marker);
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: radial-gradient(circle, var(--border) 3px, transparent 3.5px);
    transition: background 0.3s var(--ease-ma);
  }
  .post-carousel [data-marker]::scroll-marker:target-current { background: radial-gradient(circle, var(--accent) 3px, transparent 3.5px); }
  .post-carousel [data-marker]::scroll-marker:focus-visible { outline: 1px solid var(--accent); outline-offset: -4px; }
}
/* 手感（2026-12-02）：快速甩動不會跳過一張；點圓點／鍵盤切換用平滑捲動，減少動態時直接跳過去（全部支援度都不影響：不認得的瀏覽器就忽略）。 */
@media (width < 640px) {
  .post-carousel > * { scroll-snap-stop: always; }
}
@media (width < 640px) and (prefers-reduced-motion: no-preference) {
  .post-carousel { scroll-behavior: smooth; }
}
@media (width < 640px) and (prefers-reduced-motion: reduce) {
  .post-carousel [data-marker]::scroll-marker { transition: none; }
}`;

// locale="en"（2026-12-01 雙語版第三階段）：英文首頁列有英文版的文章（content/blog-en），連到 /en/blog
export default function LatestPosts({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const all = en ? getAllPostsEn() : getAllPosts();
  // 寬螢幕（3xl，≥1920）多一排：6 篇（2026-12-14，使用者在 2560 看：「首頁內容有點少ㄟ!」）。第 4～6 篇 1919 以下 display:none，
  // 手機輪播的圓點（::scroll-marker）只算看得到的卡，所以手機照舊 3 篇 3 個點
  const posts = all.slice(0, 6);
  if (posts.length === 0) return null;

  return (
    // lg 以上 pb-32 → pb-12（2026-12-14 麻糬 H8：文章卡到聯絡區色塊之間約 150px 純白，捲到時像一塊空板子）；手機、平板不變
    <section id="blog" aria-labelledby="latest-posts" className="pb-12 sm:pb-20 md:pb-32 lg:pb-12">
      <style href="post-carousel-markers" precedence="default">{CAROUSEL_MARKERS}</style>
      <div className={`${HOME_WIDTH} mx-auto px-6`}>
        {/* flex-wrap＋連結 ml-auto（2026-11-30）：320px 寬時標題（不換行）＋「全部 N 篇 →」放不下，連結被擠出畫面 26px、整頁能左右滑；
            現在放不下就換到下一行、照樣靠右。360px 以上跟原本一樣在同一行 */}
        <Reveal className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 mb-6 sm:mb-8 border-t border-(--border) pt-10 sm:pt-12">
          <div>
            <Eyebrow className="mb-3">
              <SectionNo n={4} /> — Blog
            </Eyebrow>
            <h2 id="latest-posts" className="text-xl sm:text-2xl 3xl:text-3xl font-light text-(--text) font-serif whitespace-nowrap">
              {en ? "Latest notes" : "最新記事 · Latest Notes"}
            </h2>
          </div>
          <Link
            href={en ? "/en/blog" : "/blog"}
            className="ml-auto shrink-0 inline-flex items-center min-h-11 text-xs 3xl:text-sm text-(--muted) hover:text-(--accent) transition-colors font-mono tracking-wide"
          >
            {en ? `All ${all.length} in English →` : `全部 ${all.length} 篇 →`}
          </Link>
        </Reveal>

        {/* 手機（TODO Q10，2026-11-28）：原本 2 篇直排、第 3 篇藏起來 → 3 篇橫向滑動（一次露 1.15 張，看得出右邊還有）＋下面圓點，
            高度只剩一張卡、3 篇都看得到。圓點是瀏覽器產生的（CSS 原生輪播 ::scroll-marker，globals.css .post-carousel＋上面的 CAROUSEL_MARKERS），零 JS；
            不支援的瀏覽器就是普通的橫向捲動。sm 以上照舊格線 */}
        <div className="post-carousel grid md:grid-cols-3 gap-5 3xl:gap-6">
          {posts.map((post, i) => (
            <Reveal key={post.slug} delay={(i % 3) * 0.08} distance={20} className={i < 3 ? "flex" : "hidden 3xl:flex"}>
              <div className="flex-1 flex" data-marker={en ? `Post ${i + 1}: ${post.title}` : `第 ${i + 1} 篇：${post.title}`}>
                <Link
                  href={en ? `/en/blog/${post.slug}` : `/blog/${post.slug}`}
                  className="group flex-1 flex flex-col border border-(--border) rounded-sm p-5 3xl:p-6 bg-(--bg) hover:border-(--accent) transition-colors"
                >
                  <span className="text-xs 3xl:text-[0.8125rem] text-(--muted) font-mono tracking-wide mb-2">{post.date}</span>
                  {/* 跟文章頁的 <h1> 同名，點進去標題會 morph 過去（TODO O3） */}
                  <ViewTransition name={`post-title-${post.slug}`} share="morph" default="none">
                    <span className="text-[0.9375rem] 3xl:text-lg font-light text-(--text) leading-relaxed group-hover:text-(--accent) transition-colors mb-2">
                      {en ? post.title : <Phrase>{post.title}</Phrase>}
                    </span>
                  </ViewTransition>
                  {/* 手機不放摘要（2026-12-08 第二輪，手機整頁 ≤ 4 屏）：卡片只留日期＋標題 */}
                  <span className="max-sm:hidden text-xs 3xl:text-sm text-(--muted) font-light leading-relaxed line-clamp-2">{post.description}</span>
                </Link>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
