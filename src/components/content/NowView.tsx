import Link from "next/link";
import PageShell from "@/components/layout/PageShell";
import SpotifyTop from "@/components/live/SpotifyTop";
import BulletList from "@/components/ui/BulletList";
import DotList from "@/components/ui/DotList";
import Phrase from "@/components/ui/Phrase";
import { getAllPosts } from "@/lib/content/blog";
import { getAllPostsEn } from "@/lib/content/blog-en";
import { nowItems, nowItemsEn, nowUpdated } from "@/lib/content/page-content";
import type { Locale } from "@/lib/i18n/config";
import { groupByWeek, readChangelog } from "@/lib/ops/changelog";

// /now 跟 /en/now 共用（2026-12-01 雙語版第三階段）。
// 2026-11-29 美編：原本「最近在做」是更新紀錄的前 5 條，跟 /changelog 重複、又都是 commit 原文。
// /now 是寫「人」的近況（nownownow.com 的原意）：手寫的在學在忙放最上面，再來是最近寫的文章，
// 最近在聽（SpotifyTop，D9），網站本身的更新只留一行連到 /changelog
// 英文版：「最近寫的」列的是有英文版的文章（content/blog-en）；更新紀錄只有中文，連結旁邊寫明
const fmt = (d: string) => d.slice(5).replace("-", "/");
const heading = "text-xs tracking-[0.2em] text-(--accent) font-mono mb-4";

export default function NowView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const posts = (en ? getAllPostsEn() : getAllPosts()).slice(0, 3);
  const week = groupByWeek(readChangelog())[0];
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
      <section aria-labelledby="now-learning" className="mb-14">
        <h2 id="now-learning" className={heading}>
          {en ? "Learning and working on" : "在學、在忙"}
          <span className="text-(--muted) tracking-normal"> · {en ? `updated ${nowUpdated}` : `${nowUpdated} 更新`}</span>
        </h2>
        <BulletList items={en ? nowItemsEn : nowItems} className="space-y-4" />
      </section>

      {posts.length > 0 && (
        <section aria-labelledby="now-writing">
          <h2 id="now-writing" className={heading}>
            {en ? "Writing" : "最近寫的 · Writing"}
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

      <SpotifyTop />

      {week && (
        <p className="mt-14 text-xs font-mono text-(--muted)">
          {en ? "What changed on the site itself: " : "網站本身改了什麼："}
          <Link href="/changelog" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            {en ? "changelog" : "更新紀錄"}
          </Link>
          {en
            ? ` (in Chinese; ${week.items.length} items in the week of ${fmt(week.from)} – ${fmt(week.to)})`
            : `（${fmt(week.from)} – ${fmt(week.to)} 這週 ${week.items.length} 項）`}
        </p>
      )}
    </PageShell>
  );
}
