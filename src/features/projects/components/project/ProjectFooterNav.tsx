import type { Route } from "next";
import Link from "next/link";
import { listedProjects, type Project } from "@/features/projects/lib/projects";
import { getAllPosts } from "@/features/blog/lib/blog";
import { getAllPostsEn } from "@/features/blog/lib/blog-en";
import { EN_POSTS } from "@/shared/i18n/config";
import Phrase from "@/shared/ui/Phrase";

// 作品頁最後（2026-12-01 case study 改版）：有寫到這個作品的文章（projects.ts 的 relatedPosts）＋上一個／下一個作品。
// 上一個／下一個照首頁作品集的順序（listedProjects：個人專案 → 課程專題）；只從別頁連過來的 unlisted 作品不放。
// 英文頁：文章有英文版就連英文版；沒有就連中文原文、字面寫「(in Chinese)」，標題用 frontmatter 的 titleEn（英文頁不能有漢字）。

const LABEL = "text-[11px] font-mono tracking-[0.2em] uppercase text-(--muted)";

export function relatedPostsFor(project: Project, en: boolean) {
  const slugs = project.relatedPosts ?? [];
  if (slugs.length === 0) return [];
  const zhPosts = new Map(getAllPosts().map((p) => [p.slug, p]));
  const enPosts = en ? new Map(getAllPostsEn().map((p) => [p.slug, p])) : undefined;
  return slugs.flatMap((slug) => {
    const zh = zhPosts.get(slug);
    if (!zh) return [];
    if (!en) return [{ slug, href: `/blog/${slug}` as Route, title: zh.title, date: zh.date, inChinese: false }];
    const enPost = EN_POSTS.includes(slug) ? enPosts?.get(slug) : undefined;
    return enPost
      ? [{ slug, href: `/en/blog/${slug}` as Route, title: enPost.title, date: enPost.date, inChinese: false }]
      : [{ slug, href: `/blog/${slug}` as Route, title: zh.titleEn, date: zh.date, inChinese: true }];
  });
}

export function adjacentProjects(slug: string): { prev?: Project; next?: Project } {
  const i = listedProjects.findIndex((p) => p.slug === slug);
  if (i === -1) return {};
  return { prev: listedProjects[i - 1], next: listedProjects[i + 1] };
}

export default function ProjectFooterNav({ project, en }: { project: Project; en: boolean }) {
  const posts = relatedPostsFor(project, en);
  const { prev, next } = adjacentProjects(project.slug);
  const projectHref = (p: Project) => (en ? `/en/projects/${p.slug}` : `/projects/${p.slug}`) as Route;

  return (
    <>
      {posts.length > 0 && (
        <section aria-labelledby="related-posts" className="mt-16">
          <h2 id="related-posts" className={`${LABEL} mb-4`}>
            {en ? "Posts about this project" : <>相關文章<span className="normal-case tracking-normal"> · Posts</span></>}
          </h2>
          <ul className="border-t border-(--border) divide-y divide-(--border)">
            {posts.map((post) => (
              <li key={post.slug}>
                <Link
                  href={post.href}
                  {...(post.inChinese ? { hrefLang: "zh-Hant" } : {})}
                  className="group flex flex-col sm:flex-row sm:items-baseline gap-x-6 gap-y-1 py-3.5"
                >
                  <time dateTime={post.date} className="shrink-0 text-[11px] font-mono text-(--muted) tabular-nums sm:w-20">
                    {post.date.replaceAll("-", ".")}
                  </time>
                  <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors leading-relaxed">
                    {en ? post.title : <Phrase>{post.title}</Phrase>}
                    {post.inChinese && <span className="text-(--muted)"> (in Chinese)</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(prev || next) && (
        <nav aria-label={en ? "More projects" : "其他作品"} className="mt-16 grid grid-cols-2 gap-4 border-t border-(--border) pt-6">
          {prev ? (
            <Link href={projectHref(prev)} className="group min-w-0">
              <span className={`block ${LABEL} mb-1.5`}>← {en ? "Previous" : "上一個"}</span>
              <span className="block text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors leading-snug">
                {en ? prev.title : <Phrase>{prev.titleZh}</Phrase>}
              </span>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={projectHref(next)} className="group min-w-0 text-right">
              <span className={`block ${LABEL} mb-1.5`}>{en ? "Next" : "下一個"} →</span>
              <span className="block text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors leading-snug">
                {en ? next.title : <Phrase>{next.titleZh}</Phrase>}
              </span>
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
