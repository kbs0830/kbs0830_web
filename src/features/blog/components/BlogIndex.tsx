import "server-only";
import type { ReactNode } from "react";
import type { Route } from "next";
import Link from "next/link";
import { ViewTransition } from "react";
import Phrase from "@/shared/ui/Phrase";
import { BLOG_TOPICS } from "@/features/blog/lib/blog-topics";
import { readingMinutes, tagSlug, type BlogPost } from "@/features/blog/lib/blog";
import { biLocale, type Locale } from "@/shared/i18n/config";
import { monthNameEn } from "@/shared/format";

// 記事列表頁（/blog、/blog/tags/<主題>、/en/blog）共用的零件（2026-12-01 改版，待辦「改版：記事列表頁」）。
// 全部是 Server Component：主題篩選是連結（/blog/tags/<slug>，原本就有的靜態頁），歸檔是頁內錨點，沒有一行 client JS。
//
// 版面：
// - 桌機（lg 以上）左邊一欄固定的「主題／歸檔」導覽，右邊是內容；手機主題攤成一排小字連結、歸檔縮成一行跳轉
// - 一篇一列：標題（中文包 <Phrase>）→ 一行摘要 → 日期・閱讀時間・主題。日期在桌機獨立一欄、手機併進最後一行（樣式在 globals.css「記事列表」）
// - 文章多時的效能：每一列 content-visibility: auto（量過的數字寫在 globals.css 那段）

/** 列表一列需要的資料（server 端先算好，閱讀時間要讀全文） */
export type ListPost = {
  slug: string;
  href: Route;
  title: string;
  date: string;
  description: string;
  minutes: number;
  topics: string[];
  /** 系列文在「依主題」頁會混在一起列，標出是哪個系列的第幾篇 */
  series?: { name: string; order: number; total: number };
};

const TEXT = {
  "zh-Hant": {
    minutes: (n: number) => `${n} 分鐘`,
    posts: (n: number) => `${n} 篇`,
    month: (m: number) => `${m} 月`,
    archive: "歸檔 · Archive",
    archiveNav: "依年月跳到文章",
    jumpTo: "跳到 ↓",
    topic: (t: string) => t,
  },
  en: {
    minutes: (n: number) => `${n} min`,
    posts: (n: number) => `${n} ${n === 1 ? "post" : "posts"}`,
    month: (m: number) => monthNameEn(m),
    archive: "Archive",
    archiveNav: "Jump to a month",
    jumpTo: "Jump to ↓",
    // 11 個主題只有「隱私」是中文（英文頁看得到的地方不能有漢字）
    topic: (t: string) => (t === "隱私" ? "Privacy" : t),
  },
} as const;

export function toListPost(post: BlogPost, seriesTotal?: Map<string, number>): ListPost {
  return {
    slug: post.slug,
    href: `/blog/${post.slug}` as Route,
    title: post.title,
    date: post.date,
    description: post.description,
    minutes: readingMinutes(post.content),
    topics: post.tags,
    ...(post.series && seriesTotal ? { series: { name: post.series, order: post.seriesOrder ?? 0, total: seriesTotal.get(post.series) ?? 0 } } : {}),
  };
}

// ── 年 → 月 分組 ─────────────────────────────────────────────────────────────
type MonthGroup = { key: string; month: number; posts: ListPost[] };
type YearGroup = { year: string; count: number; months: MonthGroup[] };

/** posts 已經是新的在前；依年、月分組（Map.groupBy 保留原順序） */
export function groupByYearMonth(posts: ListPost[]): YearGroup[] {
  return [...Map.groupBy(posts, (p) => p.date.slice(0, 4))].map(([year, items]) => ({
    year,
    count: items.length,
    months: [...Map.groupBy(items, (p) => p.date.slice(0, 7))].map(([key, ps]) => ({ key, month: Number(key.slice(5, 7)), posts: ps })),
  }));
}

const monthId = (key: string) => `m${key}`;
const label = "text-xs font-mono tracking-[0.2em] uppercase text-(--muted)";

// ── 主題篩選 ─────────────────────────────────────────────────────────────────
/**
 * 11 個主題（只用 blog-topics.ts 的，沒文章的不列）＋「全部」。active＝目前所在主題的 slug，「全部」是 /blog 本身。
 * 篇數多的在前，一樣多照 BLOG_TOPICS 的順序（跟原本 getAllTags 一樣）
 */
export function topicItems(posts: Pick<BlogPost, "tags">[]): { name: string; slug: string; href: Route; n: number }[] {
  const counts = new Map<string, number>();
  for (const t of posts.flatMap((p) => p.tags)) counts.set(t, (counts.get(t) ?? 0) + 1);
  const topics = BLOG_TOPICS.filter((t) => counts.has(t))
    .map((t, i) => ({ t, i, slug: tagSlug(t), n: counts.get(t)! }))
    .toSorted((a, b) => b.n - a.n || a.i - b.i);
  return [{ name: "全部", slug: "", href: "/blog" as Route, n: posts.length }, ...topics.map((x) => ({ name: x.t, slug: x.slug, href: `/blog/tags/${x.slug}` as Route, n: x.n }))];
}

export function TopicNav({ posts, active }: { posts: BlogPost[]; active?: string }) {
  const items = topicItems(posts);
  const current = active ?? "";
  return (
    <nav aria-labelledby="blog-topics">
      {/* 手機上標題只給讀屏（「全部 64」打頭、底線標出目前所在，看得出是篩選）。
          手機一排左右滑（.blog-topics，globals.css）：攤開要 4 行，第一篇文章被擠到第二屏；右邊被切掉一半的那個就是「還有」的提示 */}
      <h2 id="blog-topics" className={`${label} max-lg:sr-only lg:mb-3`}>
        主題 · Topics
      </h2>
      <ul className="blog-topics filter-scroll flex gap-x-3.5 lg:flex-col lg:gap-x-0">
        {items.map((it) => {
          const on = it.slug === current;
          return (
            <li key={it.slug || "all"} className="shrink-0">
              <Link
                href={it.href}
                aria-current={on ? "page" : undefined}
                className={`group inline-flex items-center min-h-11 min-w-11 lg:min-h-0 lg:min-w-0 gap-1.5 lg:py-1 text-[13px] font-mono transition-colors ${
                  on ? "text-(--accent) underline decoration-1 underline-offset-[6px]" : "text-(--muted) hover:text-(--accent)"
                }`}
              >
                {it.name}
                <span className="text-[11px]">{it.n}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// ── 歸檔（跳到某年某月）──────────────────────────────────────────────────────
/** 桌機左欄：年 → 月一串直的（手機版的跳轉併在 PostArchive 的年份標題那一行） */
export function ArchiveNav({ groups, locale = "zh-Hant" }: { groups: YearGroup[]; locale?: Locale }) {
  const t = TEXT[biLocale(locale)];
  return (
    <nav aria-labelledby="blog-archive">
      <h2 id="blog-archive" className={`${label} mb-3`}>
        {t.archive}
      </h2>
      {groups.map((y) => (
        <div key={y.year} className="mb-3">
          <p className="text-[13px] font-mono text-(--text)">
            {y.year} <span className="text-[11px] text-(--muted)">{y.count}</span>
          </p>
          <ul>
            {y.months.map((m) => (
              <li key={m.key}>
                <a href={`#${monthId(m.key)}`} className="inline-flex items-baseline gap-1.5 py-1 pl-3 text-[13px] font-mono text-(--muted) hover:text-(--accent) transition-colors">
                  {t.month(m.month)} <span className="text-[11px]">{m.posts.length}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

// ── 依年月列文章 ─────────────────────────────────────────────────────────────
/**
 * yearLevel：年份標題的層級（/blog 在「單篇」h2 底下所以是 h3；/en/blog、主題頁直接是 h2），月份再低一層。
 * jump：手機（lg 以下，桌機有左欄 ArchiveNav）在年份標題右邊列出這一年的月份，點了跳過去
 */
export function PostArchive({ groups, locale = "zh-Hant", yearLevel = 3, jump = false }: { groups: YearGroup[]; locale?: Locale; yearLevel?: 2 | 3; jump?: boolean }) {
  const t = TEXT[biLocale(locale)];
  const Y = yearLevel === 2 ? "h2" : "h3";
  const M = yearLevel === 2 ? "h3" : "h4";
  return (
    <div className="space-y-10">
      {groups.map((y) => (
        <section key={y.year} aria-labelledby={`y${y.year}`}>
          <div className="mb-3">
            <Y id={`y${y.year}`} className="scroll-mt-24 font-serif text-2xl font-light text-(--text)">
              {y.year} <span className="ml-1 text-xs font-mono font-normal text-(--muted)">{t.posts(y.count)}</span>
            </Y>
          </div>
          {/* 2026-12-08（A21s 實機＋Gemini：「12 月 11 月 7 月」是一排灰字，看不出能點）：改成一顆顆膠囊（細框＋「跳到 ↓」引導），自己一列、放不下就換行；
              每顆高 32px（≥24px），樣式跟站內「換到最多 ↓」這類切換鈕同一套（細框、灰字、hover／按下變強調色） */}
          {jump && y.months.length > 1 && (
            <nav aria-label={`${y.year} ${t.archiveNav}`} className="lg:hidden mb-4 flex flex-wrap items-center gap-2 text-xs font-mono text-(--muted)">
              <span aria-hidden>{t.jumpTo}</span>
              {y.months.map((m) => (
                <a key={m.key} href={`#${monthId(m.key)}`} className="inline-flex min-h-11 min-w-11 justify-center items-center rounded-full border border-(--border) px-3 transition-colors hover:border-(--accent) hover:text-(--accent) active:border-(--accent) active:text-(--accent)">
                  {t.month(m.month)}
                </a>
              ))}
            </nav>
          )}
          <div className="space-y-8">
            {y.months.map((m) => (
              <div key={m.key}>
                <M id={monthId(m.key)} className="scroll-mt-24 text-xs font-mono tracking-[0.15em] text-(--muted) pb-2 border-b border-(--border)">
                  {t.month(m.month)} <span>· {m.posts.length}</span>
                </M>
                <ul>
                  {m.posts.map((p) => (
                    <PostRow key={p.slug} post={p} locale={locale} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** 一篇一列（格線區塊排法在 globals.css 的 .blog-row） */
export function PostRow({ post, locale = "zh-Hant" }: { post: ListPost; locale?: Locale }) {
  const t = TEXT[biLocale(locale)];
  const title: ReactNode = locale === "en" ? post.title : <Phrase>{post.title}</Phrase>;
  return (
    <li className="blog-row border-b border-(--border)">
      <Link href={post.href} className="group py-2.5 sm:py-3">
        {/* 點進文章時標題 morph 到文章頁的 <h1>（O3，2026-11-26） */}
        <ViewTransition name={`post-title-${post.slug}`} share="morph" default="none">
          <span className="blog-row-title text-[15px] sm:text-base font-light leading-snug text-(--text) group-hover:text-(--accent) transition-colors">{title}</span>
        </ViewTransition>
        <span className="blog-row-desc mt-1 text-[13px] leading-5 sm:text-sm font-light text-(--muted) line-clamp-1">{post.description}</span>
        <time dateTime={post.date} className="blog-row-date mt-1 sm:mt-0 sm:pt-[3px] text-xs leading-5 font-mono text-(--muted)">
          {post.date.slice(5)}
        </time>
        <span className="blog-row-meta mt-1 text-xs leading-5 font-mono text-(--muted)">
          <span>{t.minutes(post.minutes)}</span>
          {post.series && (
            <span>
              {post.series.name} {post.series.order}/{post.series.total}
            </span>
          )}
          {post.topics.map((topic) => (
            <span key={topic}>{t.topic(topic)}</span>
          ))}
        </span>
      </Link>
    </li>
  );
}

// ── 系列 ─────────────────────────────────────────────────────────────────────
/** 系列集中在一塊（不跟單篇混）：一個系列一列「名稱・篇數・期間」，點開照 seriesOrder 列篇目 */
export function SeriesShelf({ series }: { series: { name: string; posts: ListPost[] }[] }) {
  return (
    <ul className="rounded-sm bg-(--surface) px-4 sm:px-5 sm:grid sm:grid-cols-2 sm:gap-x-8 sm:items-start">
      {series.map((s) => (
        <li key={s.name} className="border-b border-(--border) last:border-b-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-b-0">
          <SeriesItem name={s.name} posts={s.posts} />
        </li>
      ))}
    </ul>
  );
}

function SeriesItem({ name, posts }: { name: string; posts: ListPost[] }) {
  const dates = posts.map((p) => p.date).toSorted();
  const [from, to] = [dates[0], dates.at(-1)!];
  const range = from === to ? from : from.slice(0, 4) === to.slice(0, 4) ? `${from} – ${to.slice(5)}` : `${from} – ${to}`;
  const minutes = posts.reduce((sum, p) => sum + p.minutes, 0);
  return (
    <details className="group">
      <summary className="flex items-start justify-between gap-4 py-2.5 sm:py-3.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-base font-light text-(--text) group-hover:text-(--accent) transition-colors">
            {name} <span className="text-sm text-(--muted)">· {posts.length} 篇</span>
          </span>
          {/* 期間跟總閱讀時間：手機省掉這一行（四個系列從 4 行×2 變 4 行），點開篇目每篇都有日期 */}
          <span className="hidden sm:block mt-0.5 text-xs font-mono text-(--muted)">
            {range} · 共 {minutes} 分鐘
          </span>
        </span>
        <span className="shrink-0 pt-1 text-xs font-mono text-(--accent)">
          <span className="group-open:hidden">篇目 ▾</span>
          <span className="hidden group-open:inline">收合 ▴</span>
        </span>
      </summary>
      <ol className="pb-4 space-y-3">
        {posts.map((p, i) => (
          <li key={p.slug}>
            <Link href={p.href} className="group/item flex gap-3 py-1 -my-1">
              <span className="text-xs text-(--muted) font-mono shrink-0 w-5 pt-1">{i + 1}.</span>
              <span className="min-w-0">
                <ViewTransition name={`post-title-${p.slug}`} share="morph" default="none">
                  <span className="block text-[15px] font-light text-(--text) group-hover/item:text-(--accent) transition-colors leading-snug">
                    <Phrase>{p.title}</Phrase>
                  </span>
                </ViewTransition>
                <span className="block text-xs text-(--muted) font-mono mt-1">
                  {p.date} · {p.minutes} 分鐘
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </details>
  );
}

/** 列表頁的兩欄外框：桌機左邊固定導覽、右邊內容；手機 aside 在上面 */
export function BlogLayout({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  return (
    <div className="lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-16">
      <aside className="mb-8 lg:mb-0 lg:sticky lg:top-24 lg:self-start lg:space-y-10">{aside}</aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
