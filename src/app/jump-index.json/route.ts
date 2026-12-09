import { getAllPosts } from "@/features/blog/lib/blog";
import { getAllPostsEn, topicLabelEn } from "@/features/blog/lib/blog-en";
import { listedProjects as projects } from "@/features/projects/lib/projects";
import { type JumpItem } from "@/shared/registry/site-map";
import { ALL_TOOL_PAGES, DIRECT_FLIGHT_PAGES } from "@/shared/registry/tool-registry";
import { hasEnglish, localeHref } from "@/shared/i18n/config";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { monthPathEn, monthSummaryEn, MONTHS } from "@/features/japan-month/lib/japan-month-en";

// Ctrl+K 快速跳轉的作品＋文章清單：build 時產生，第一次打開快速跳轉才下載（頁面清單直接編在 client 裡，不用等這個）。
// 不放進 layout 的 props：那樣每一頁的 HTML 都會多帶一份，即時頁每次請求還要重讀一次文章。

export function GET() {
  const index: { projects: JumpItem[]; posts: JumpItem[]; postsEn: JumpItem[]; toolsEn: JumpItem[] } = {
    projects: projects.map((p) => ({
      href: `/projects/${p.slug}`,
      title: p.titleZh,
      sub: p.title,
      keywords: `${p.titleJa} ${p.tags.join(" ")} ${p.status}`,
    })),
    posts: getAllPosts().map((p) => ({
      href: `/blog/${p.slug}`,
      title: p.title,
      sub: p.date,
      keywords: `${p.titleEn} ${p.tags.join(" ")} ${p.series ?? ""}`,
    })),
    // 英文版文章（2026-12-01 雙語版第三階段）：只有英文頁的 Ctrl+K 會列
    postsEn: getAllPostsEn().map((p) => ({
      href: `/en/blog/${p.slug}`,
      title: p.title,
      sub: p.date,
      keywords: `${p.description} ${p.tags.map(topicLabelEn).join(" ")}`,
    })),
    // 英文頁的小工具（2026-12-02）：頁面清單編在 client 裡只有中文說明，英文關鍵字（"airport to city"、"tax free"）搜不到；
    // 英文名稱＋英文說明放這裡（第一次打開才下載，不增加每頁 bundle）。只列有英文版的工具，連英文頁
    toolsEn: [
      ...ALL_TOOL_PAGES.flatMap((p) => {
        const e = TOOL_EN[p.href];
        return e && hasEnglish(p.href) ? [{ href: localeHref("en", p.href), title: e.name, sub: "", keywords: `${e.desc} ${p.href}` }] : [];
      }),
      ...DIRECT_FLIGHT_PAGES.map((p) => ({
        href: localeHref("en", p.href),
        title: p.en,
        sub: "",
        keywords: `direct flights nonstop Japan airlines flight time distance from airport ${p.href}`,
      })),
      // Japan by month（2026-12-09）：不在 ALL_TOOL_PAGES／TOOL_EN（JAPAN_MONTH_PAGES 的 en 欄是中文 Ctrl+K 用的），英文名稱直接取英文頁的 h1
      { href: "/en/tools/japan-month", title: "Japan by month: weather and what to wear", sub: "", keywords: "best time to visit japan weather by month what to wear when to go" },
      ...MONTHS.map((m) => {
        const s = monthSummaryEn(m)!;
        return { href: monthPathEn(m), title: s.h1, sub: "", keywords: `${s.name} ${s.name.slice(0, 3)} weather temperature what to wear japan` };
      }),
    ],
  };
  return Response.json(index, { headers: { "Cache-Control": "public, max-age=3600" } });
}
