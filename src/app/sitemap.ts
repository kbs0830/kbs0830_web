import { MetadataRoute } from "next";
import { projects } from "@/features/projects/lib/projects";
import { getAllPosts } from "@/features/blog/lib/blog";
import { HIRE_ENABLED, SITE_URL } from "@/shared/site/site";
import { POLICY_PAGES } from "@/shared/registry/site-map";
import { EN_ONLY_TOOL_PAGES, TOOL_PAGES } from "@/shared/registry/tool-registry";
import { UNLISTED_TOOL_SITEMAP, toolSitemap, type SitemapPage } from "@/features/tool-catalog/lib/tool-details";
import { englishPath, japanesePath } from "@/shared/i18n/config";
import { sitemapLanguages } from "@/shared/i18n/seo";

type Entry = MetadataRoute.Sitemap[number];
// 雙語版（2026-12-01，待辦 A4）：有英文版的頁面帶 hreflang（Next 輸出 xhtml:link），英文版另外一筆（englishVersions）
const page = (path: string, changeFrequency: Entry["changeFrequency"], priority: number, lastModified?: Date): Entry => {
  const languages = sitemapLanguages(path || "/");
  return {
    url: `${SITE_URL}${path}`,
    changeFrequency,
    priority,
    ...(lastModified && { lastModified }),
    ...(languages && { alternates: { languages } }),
  };
};

const fromTool = (p: SitemapPage): Entry => page(p.path, p.changeFrequency, p.priority);

/** 有英文版的中文頁面 → 英文那一筆（優先度、更新頻率跟中文一樣） */
const englishVersions = (entries: Entry[]): Entry[] =>
  entries.flatMap((e) => {
    const zh = e.url.slice(SITE_URL.length) || "/";
    const en = englishPath(zh);
    return en ? [{ ...e, url: `${SITE_URL}${en}` }] : [];
  });

/** 有日文版的中文頁面 → 日文那一筆（2026-12-02 日文版第一階段；優先度、更新頻率跟中文一樣） */
const japaneseVersions = (entries: Entry[]): Entry[] =>
  entries.flatMap((e) => {
    const zh = e.url.slice(SITE_URL.length) || "/";
    const ja = japanesePath(zh);
    return ja ? [{ ...e, url: `${SITE_URL}${ja}` }] : [];
  });

// 新增工具頁不用改這支（tool-registry.ts＋tool-details.ts 就會進來）；其他獨立頁面（不是小工具）照舊在下面手動加一行，sitemap-coverage.test 會擋漏掉的。
// lastModified 只給有真實日期的頁面（blog 文章的 frontmatter date）。
// 原本每頁都填 new Date()，等於每次 build 都告訴 Google「全站剛改過」；
// Google 發現 lastmod 不可信之後會整份忽略，不如不填。
export default function sitemap(): MetadataRoute.Sitemap {
  const zh: Entry[] = [
    page("", "monthly", 1),
    // 全部作品、完整自介（2026-12-07 首頁改版第二批；以前是 307 回首頁錨點）。englishVersions 自動補英文那筆
    page("/projects", "weekly", 0.8),
    page("/about", "monthly", 0.7),
    page("/now", "weekly", 0.6),
    page("/uses", "monthly", 0.5),
    page("/ask", "monthly", 0.5),
    page("/ask/private", "monthly", 0.4),
    ...(HIRE_ENABLED ? [page("/hire", "monthly", 0.6)] : []),
    page("/resume", "monthly", 0.6),
    page("/credentials", "monthly", 0.4), // 公開的證照與獲獎清單（資料在 data/，標 yes 的才列；驗證頁 /credentials/<id> 不進 sitemap）
    page("/blog", "weekly", 0.8),
    page("/flights", "monthly", 0.3),
    page("/hotels", "monthly", 0.3),
    page("/travel", "monthly", 0.4),
    page("/stats", "daily", 0.3),
    page("/radar", "daily", 0.5),
    page("/radar/zukan", "daily", 0.5),
    page("/radar/3d", "monthly", 0.5), // 3D 立體雷達：外殼靜態、資料在瀏覽器抓
    page("/airports", "hourly", 0.4),
    page("/changelog", "weekly", 0.4),
    page("/2026", "weekly", 0.4),
    page("/status", "daily", 0.4),
    page("/colophon", "weekly", 0.5),
    // 說明頁（隱私權、Cookie、條款、無障礙、授權、AI、安全回報）跟頁尾那排共用 site-map.ts 的 POLICY_PAGES
    ...POLICY_PAGES.map((p) => page(p.href, "yearly", 0.2)),
    page("/developers", "monthly", 0.4),
    // /tools 有英文版（2026-12-03 包 B 起 /en/tools）跟日文版，englishVersions／japaneseVersions 自動補
    page("/tools", "monthly", 0.6),
    // 小工具（2026-12-07 工具頁登記檔整併）：全部從 tool-registry.ts 的 TOOL_PAGES 產生，子頁（城市頁、每月頁、雪場、機場、熱門航線）
    // 在 tool-details.ts 各工具的 subPages 自動展開；/airports/khh 也在 TOOL_PAGES 裡。新增工具不用改這支
    ...TOOL_PAGES.flatMap((t) => toolSitemap(t.href)).map(fromTool),
    // 不進 /tools 總覽的工具頁：三個主題頁、日本幾月去、直飛總表（tool-details.ts 的 UNLISTED_TOOL_SITEMAP）
    ...UNLISTED_TOOL_SITEMAP().map(fromTool),
    ...projects.map((p) => page(`/projects/${p.slug}`, "monthly", 0.7)),
    ...getAllPosts().map((post) => page(`/blog/${post.slug}`, "monthly", 0.6, new Date(post.date))),
    // tag 頁 noindex（2026-11-12，見 app/blog/tags/[tag]/page.tsx），不列
  ];
  // 只剩英文版的一日遊頁（2026-12-10，中文版已併進 /tools/japan-intercity 並轉址，所以不在 TOOL_PAGES；hreflang 不帶中文）
  const enOnly: Entry[] = EN_ONLY_TOOL_PAGES.map((p) => ({ url: `${SITE_URL}/en${p.href}`, changeFrequency: "weekly", priority: 0.6 }));
  return [...zh, ...englishVersions(zh), ...japaneseVersions(zh), ...enOnly];
}
