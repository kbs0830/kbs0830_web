import type { Metadata } from "next";
import DotList from "@/components/ui/DotList";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import BulletList from "@/components/ui/BulletList";
import { nowItems, nowUpdated } from "@/lib/content/page-content";
import Link from "next/link";
import { groupByWeek, readChangelog } from "@/lib/ops/changelog";
import { getAllPosts } from "@/lib/content/blog";
import Phrase from "@/components/ui/Phrase";
import SpotifyTop from "@/components/live/SpotifyTop";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `近況 · 現在在做什麼、在學什麼 — ${OWNER_NAME}`,
  description: "PINGWEI LI 的近況：在學、在忙的事，最近寫的文章，在學的技術（WebGPU、React Three Fiber、本地端 ML 推論），不定期更新。",
  alternates: { canonical: "/now", types: { "text/markdown": "/now.md" } },
}, { ownImage: true });

// 2026-11-29 美編：原本「最近在做」是更新紀錄的前 5 條，跟 /changelog 重複、又都是 commit 原文。
// /now 是寫「人」的近況（nownownow.com 的原意）：手寫的在學在忙放最上面，再來是最近寫的文章，
// 最近在聽（SpotifyTop，D9），網站本身的更新只留一行連到 /changelog
const fmt = (d: string) => d.slice(5).replace("-", "/");

export default function NowPage() {
  const posts = getAllPosts().slice(0, 3);
  const week = groupByWeek(readChangelog())[0];
  return (
    <PageShell
      eyebrow="Now"
      title={<DotList items={["現在", "What I'm doing"]} />}
      intro={
        <>
          這頁寫我最近在忙什麼，想到就更新。
          <br />
          點子來自{" "}
          <a
            href="https://nownownow.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-(--accent) hover:opacity-70 transition-opacity"
          >
            nownownow.com
          </a>
          。
        </>
      }
    >
      <section aria-labelledby="now-learning" className="mb-14">
        <h2 id="now-learning" className="text-xs tracking-[0.2em] text-(--accent) font-mono mb-4">
          在學、在忙<span className="text-(--muted) tracking-normal"> · {nowUpdated} 更新</span>
        </h2>
        <BulletList items={nowItems} className="space-y-4" />
      </section>

      {posts.length > 0 && (
        <section aria-labelledby="now-writing">
          <h2 id="now-writing" className="text-xs tracking-[0.2em] text-(--accent) font-mono mb-4">
            最近寫的 · Writing
          </h2>
          <ul className="divide-y divide-(--border) border-y border-(--border)">
            {posts.map((p) => (
              <li key={p.slug}>
                <Link href={`/blog/${p.slug}`} className="group py-3 grid grid-cols-[auto_1fr] items-baseline gap-x-3">
                  <time dateTime={p.date} className="text-[11px] text-(--muted) font-mono">
                    {fmt(p.date)}
                  </time>
                  <span className="text-[15px] sm:text-sm font-light leading-relaxed group-hover:text-(--accent) transition-colors">
                    <Phrase>{p.title}</Phrase>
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
          網站本身改了什麼：
          <Link href="/changelog" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            更新紀錄
          </Link>
          （{fmt(week.from)} – {fmt(week.to)} 這週 {week.items.length} 項）
        </p>
      )}
    </PageShell>
  );
}
