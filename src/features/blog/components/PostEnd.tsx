import type { Route } from "next";
import Link from "next/link";
import Phrase from "@/shared/ui/Phrase";
import Mascot from "@/shared/ui/Mascot";
import { siteConfig } from "@/config/site.config";
import { OWNER_NAME } from "@/shared/site/site";
import { biLocale, type Locale } from "@/shared/i18n/config";

// 文章最後那幾塊（2026-12-01 改版，中英文章頁共用）：作者、上一篇／下一篇、相關文章。
// 原本三塊各用一種標題樣式（相關文章是 accent 色的 SectionHeading、上下篇是 12px、相關工具是 10px 字距大的），
// 間距也各自是 mt-10／14／16。統一成：
// - 每塊的小標一律 END_LABEL（跟 RelatedLinks 的「相關工具」同一款：10px 大寫、字距 0.25em、灰色）
// - 塊跟塊之間一律 mt-12；文章標題一律 15px（手機）／14px（桌機）細字、hover 變 accent
// 作者區只用 PINGWEI LI（不放中文本名，CLAUDE.md Key Constraints 1）；右邊是吉祥物ピコ（裝飾，2026-12-16）

export const END_LABEL = "text-[11px] sm:text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono";
const TITLE = "text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors leading-relaxed";

type PostRef = { slug: string; title: string };
const T = {
  "zh-Hant": { author: "作者 · Author", about: "關於我", all: "所有文章", older: "← 上一篇", newer: "下一篇 →", nav: "上一篇／下一篇", related: "相關文章 · Related" },
  en: { author: "Author", about: "About me", all: "All notes", older: "← Older", newer: "Newer →", nav: "Previous and next post", related: "Related" },
} as const;

const title = (text: string, locale: Locale) => (locale === "en" ? text : <Phrase>{text}</Phrase>);

/** 作者：名字＋一句介紹（site.config.ts 的 tagline）＋兩個連結。列印只印名字跟介紹 */
export function PostAuthor({ locale }: { locale: Locale }) {
  const t = T[biLocale(locale)];
  const en = locale === "en";
  const links: { href: Route; label: string }[] = [
    { href: (en ? "/en/about" : "/about") as Route, label: t.about },
    { href: en ? "/en/blog" : "/blog", label: t.all },
  ];
  return (
    <section aria-label={t.author} className="mt-12 border-l-2 border-(--border) pl-4 break-inside-avoid flex items-start gap-4">
      <div className="min-w-0 flex-1">
        <p className={`${END_LABEL} mb-2`}>{t.author}</p>
        <p className="font-serif text-lg font-light text-(--text) tracking-wide">{OWNER_NAME}</p>
        <p className="mt-1 text-sm font-light text-(--muted) leading-relaxed">{en ? siteConfig.taglineEn : siteConfig.tagline}</p>
        <p className="mt-2 flex flex-wrap gap-x-5 text-xs font-mono print:hidden">
          {links.map((l) => (
            <Link key={l.label} href={l.href} className="inline-block py-2 -my-1 text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent) transition-colors">
              {l.label}
            </Link>
          ))}
        </p>
      </div>
      {/* 吉祥物ピコ（2026-12-16）：站的吉祥物陪在作者旁邊，不是作者本人；名字小字寫在下面（英文頁只寫 Piko）。列印不印 */}
      <div className="shrink-0 flex flex-col items-center gap-1 pt-5 print:hidden">
        <Mascot size={52} className="w-12 sm:w-14" />
        <span className="text-[10px] tracking-[0.15em] text-(--muted) font-mono">{en ? "Piko" : "ピコ Piko"}</span>
      </div>
    </section>
  );
}

/** 上一篇（比較舊）／下一篇（比較新）。帶 transitionTypes：文章頁的 <ViewTransition> 依方向左右淡入（TODO O3） */
export function PostNav({ older, newer, base, locale }: { older?: PostRef; newer?: PostRef; base: "/blog" | "/en/blog"; locale: Locale }) {
  if (!older && !newer) return null;
  const t = T[biLocale(locale)];
  const item = (p: PostRef, label: string, direction: "nav-back" | "nav-forward", className = "") => (
    <Link href={`${base}/${p.slug}` as Route} transitionTypes={[direction]} data-track={`post-${direction === "nav-back" ? "older" : "newer"}`} className={`group block ${className}`}>
      <span className={`block ${END_LABEL} mb-2`}>{label}</span>
      {/* block text-balance：標題折兩行時平均分，不會剩「20／處」一個字掛在第二行（2026-12-01 手機寬度掃描） */}
      <span className={`block text-balance ${TITLE}`}>{title(p.title, locale)}</span>
    </Link>
  );
  return (
    <nav aria-label={t.nav} className="mt-12 pt-8 border-t border-(--border) grid sm:grid-cols-2 gap-x-8 gap-y-6 print:hidden">
      {older ? item(older, t.older, "nav-back") : <span />}
      {newer && item(newer, t.newer, "nav-forward", "sm:text-right")}
    </nav>
  );
}

/** 相關文章：標題＋一行小字（主題） */
export function RelatedPosts({ posts, base, locale }: { posts: (PostRef & { meta: string })[]; base: "/blog" | "/en/blog"; locale: Locale }) {
  if (posts.length === 0) return null;
  return (
    <section className="mt-12 print:hidden">
      <h2 className={`${END_LABEL} mb-4`}>{T[biLocale(locale)].related}</h2>
      <ul className="space-y-1">
        {posts.map((p, i) => (
          <li key={p.slug}>
            {/* 一行標題（使用者：太複雜、相關比內文還多）：不放主題小字，最多 3 篇 */}
            <Link href={`${base}/${p.slug}` as Route} data-track={`post-related-${i + 1}`} className="group flex min-h-11 items-center">
              <span className={TITLE}>{title(p.title, locale)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
