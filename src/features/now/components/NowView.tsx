import Link from "next/link";
import { Suspense } from "react";
import NowLive, { NowLiveFallback, NowStale } from "@/features/now/components/NowLive";
import PageShell from "@/shared/layout/PageShell";
import BulletList from "@/shared/ui/BulletList";
import DotList from "@/shared/ui/DotList";
import Phrase from "@/shared/ui/Phrase";
import { getAllPosts } from "@/features/blog/lib/blog";
import { getAllPostsEn } from "@/features/blog/lib/blog-en";
import { nowItems, nowItemsEn, nowUpdated } from "@/features/seo/lib/page-content";
import { readChangelog } from "@/features/ops/lib/changelog";
import { toolPath } from "@/shared/registry/tool-en";
import { recentTools } from "@/features/now/lib/now-tools";
import type { Locale } from "@/shared/i18n/config";

// /now 跟 /en/now 共用（2026-12-01 雙語版第三階段）。
// 2026-11-29 美編：原本「最近在做」是更新紀錄的前 5 條，跟 /changelog 重複、又都是 commit 原文。
// /now 是寫「人」的近況（nownownow.com 的原意）：手寫的在學在忙放最上面，再來是最近寫的文章，
// 最近在聽（SpotifyTop，D9）。2026-12-01 改版：加「活的」區塊（NowLive：部署、feat 標題、雷達今天），取代原本連到 /changelog 的一行
// 英文版：「最近寫的」列的是有英文版的文章（content/blog-en）；更新紀錄只有中文，連結旁邊寫明
const fmt = (d: string) => d.slice(5).replace("-", "/");
const heading = "text-xs tracking-[0.2em] text-(--accent) font-mono mb-4";

export default function NowView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const posts = (en ? getAllPostsEn() : getAllPosts()).slice(0, 5);
  // 最近更新的工具：從 /changelog 同一份 feat 紀錄自動取（features/now/lib/now-tools.ts），不手寫
  const tools = recentTools(readChangelog(), en);
  // 加底線（2026-12-01）：英文版這句比較長，axe 判定是「文字段落裡的連結」，只靠顏色分辨不過（link-in-text-block）；
  // 中文版那行太短沒被掃到，但問題一樣，兩邊都改成跟站上其他內文連結同一個樣子
  const nowLink = (
    <a
      href="https://nownownow.com"
      target="_blank"
      rel="noopener noreferrer"
      className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent) transition-colors"
    >
      nownownow.com
    </a>
  );
  return (
    <PageShell
      locale={locale}
      eyebrow="Now"
      title={en ? "What I'm doing now" : <DotList items={["現在", "What I'm doing"]} />}
      intro={
        en ? (
          <>
            What I am busy with lately, updated whenever I think of it.
            <br />
            The idea comes from {nowLink}.
          </>
        ) : (
          <>
            這頁寫我最近在忙什麼，想到就更新。
            <br />
            點子來自 {nowLink}。
          </>
        )
      }
    >
      <section aria-labelledby="now-learning" >
        <h2 id="now-learning" className={heading}>
          {en ? "Learning and working on" : "在學、在忙"}
          <span className="text-(--muted) tracking-normal">{" · "}{en ? `updated ${nowUpdated}` : `${nowUpdated} 更新`}</span>
        </h2>
        <BulletList items={en ? nowItemsEn : nowItems} className="space-y-4" />
        {/* 超過 30 天沒更新就淡淡提示（要 Date.now()，放在 Suspense 裡） */}
        <Suspense fallback={null}>
          <NowStale updated={nowUpdated} locale={locale} />
        </Suspense>
      </section>

      {posts.length > 0 && (
        <section aria-labelledby="now-writing" className="mt-14">
          <h2 id="now-writing" className={heading}>
            {en ? "Writing" : <DotList items={["最近寫的", "Writing"]} />}
          </h2>
          <ul className="divide-y divide-(--border) border-y border-(--border)">
            {posts.map((p) => (
              <li key={p.slug}>
                <Link href={en ? `/en/blog/${p.slug}` : `/blog/${p.slug}`} className="group py-3 grid grid-cols-[auto_1fr] items-baseline gap-x-3">
                  <time dateTime={p.date} className="text-[11px] text-(--muted) font-mono">
                    {fmt(p.date)}
                  </time>
                  <span className="text-[15px] sm:text-sm font-light leading-relaxed group-hover:text-(--accent) transition-colors">
                    {en ? p.title : <Phrase>{p.title}</Phrase>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tools.length > 0 && (
        <section aria-labelledby="now-tools" className="mt-14">
          <h2 id="now-tools" className={heading}>
            {en ? "Recently updated tools" : <DotList items={["最近更新的工具", "Tools"]} />}
          </h2>
          <ul className="divide-y divide-(--border) border-y border-(--border)">
            {tools.map((t) => (
              <li key={t.href}>
                <Link href={toolPath(locale, t.href)} className="group py-3 grid grid-cols-[auto_1fr] items-baseline gap-x-3">
                  <time dateTime={t.date} className="text-[11px] text-(--muted) font-mono">
                    {fmt(t.date)}
                  </time>
                  <span className="text-[15px] sm:text-sm font-light leading-relaxed group-hover:text-(--accent) transition-colors">{t.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 活的區塊（最近在做、自家雷達今天、Spotify）放最下面：一次串流進來，fallback 先留高度；沒資料整塊不出現 */}
      <Suspense fallback={<NowLiveFallback />}>
        <NowLive locale={locale} />
      </Suspense>
    </PageShell>
  );
}
