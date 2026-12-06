import { MetadataRoute } from "next";
import { projects } from "@/lib/content/projects";
import { getAllPosts } from "@/lib/content/blog";
import { HIRE_ENABLED, SITE_URL } from "@/lib/site/site";
import { POLICY_PAGES } from "@/lib/site/site-map";
import { JAPAN_MONTH_PAGES, TOOL_PAGES, TOPIC_PAGES } from "@/lib/site/tool-registry";
import { allRouteSlugs } from "@/lib/tools/popular-routes";
import { originSlugs } from "@/lib/tools/direct-flights-japan";
import { AIRPORT_SLUGS } from "@/lib/tools/airport-city";
import { MONTHS } from "@/lib/travel/fukuoka-climate";
import { JP_WEATHER_CITIES } from "@/lib/travel/weather-cities";
import { SKI_RESORT_IDS } from "@/lib/travel/ski-resorts";
import { englishPath, japanesePath } from "@/lib/i18n/config";
import { sitemapLanguages } from "@/lib/i18n/seo";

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

// lastModified 只給有真實日期的頁面（blog 文章的 frontmatter date）。
// 原本每頁都填 new Date()，等於每次 build 都告訴 Google「全站剛改過」；
// Google 發現 lastmod 不可信之後會整份忽略，不如不填。
export default function sitemap(): MetadataRoute.Sitemap {
  const zh: Entry[] = [
    page("", "monthly", 1),
    page("/now", "weekly", 0.6),
    page("/uses", "monthly", 0.5),
    page("/ask", "monthly", 0.5),
    page("/ask/private", "monthly", 0.4),
    ...(HIRE_ENABLED ? [page("/hire", "monthly", 0.6)] : []),
    page("/resume", "monthly", 0.6),
    page("/blog", "weekly", 0.8),
    page("/flights", "monthly", 0.3),
    page("/hotels", "monthly", 0.3),
    page("/travel", "monthly", 0.4),
    page("/stats", "daily", 0.3),
    page("/radar", "daily", 0.5),
    page("/radar/zukan", "daily", 0.5),
    page("/airports", "hourly", 0.4),
    // 高雄小港機場航班動態（流量待辦，2026-12-01）：也在 TOOL_PAGES 裡（/tools 總覽列得到），下面的工具清單只收 /tools/ 開頭的，這裡不會重複
    page("/airports/khh", "hourly", 0.7),
    page("/changelog", "weekly", 0.4),
    page("/2026", "weekly", 0.4),
    page("/status", "daily", 0.4),
    page("/colophon", "weekly", 0.5),
    // 說明頁（隱私權、Cookie、條款、無障礙、授權、AI、安全回報）跟頁尾那排共用 site-map.ts 的 POLICY_PAGES
    ...POLICY_PAGES.map((p) => page(p.href, "yearly", 0.2)),
    page("/developers", "monthly", 0.4),
    // /tools 有英文版（2026-12-03 包 B 起 /en/tools）跟日文版，englishVersions／japaneseVersions 自動補
    page("/tools", "monthly", 0.6),
    // 工具清單跟 /tools、Ctrl+K 共用 site-map.ts 的 TOOL_PAGES（2026-11-25 之前這裡另外手寫一份）
    ...TOOL_PAGES.filter((t) => t.href.startsWith("/tools/")).map((t) => page(t.href, "weekly", 0.6)),
    // 三個主題頁（機場與航班、日本旅行指南、台灣開放資料；2026-12-03 包 B 起不在 TOOL_PAGES，網址留給搜尋）
    ...TOPIC_PAGES.map((t) => page(t.href, "weekly", 0.6)),
    // 熱門航線距離頁 30 頁（TODO V3，/tools/airport-distance/tpe-fuk）
    ...allRouteSlugs().map((s) => page(`/tools/airport-distance/${s}`, "monthly", 0.5)),
    // 從台灣各機場直飛日本總表 5 頁（2026-12-02，/tools/direct-flights-japan/khh）
    ...originSlugs().map((s) => page(`/tools/direct-flights-japan/${s}`, "weekly", 0.6)),
    // 日本機場到市區 7 頁（總覽在 TOOL_PAGES 裡）
    ...AIRPORT_SLUGS.map((s) => page(`/tools/airport-to-city/${s}`, "monthly", 0.6)),
    // 日本天氣穿搭：總覽（/tools/japan-weather）在上面的 TOOL_PAGES 裡；9 個城市頁網址照舊、不在 TOOL_PAGES，這裡補上（2026-12-02 合成一個入口，城市頁不能掉）
    ...JP_WEATHER_CITIES.map((c) => page(`/tools/${c.slug}`, "weekly", 0.6)),
    // 每月穿搭：福岡 12 頁（TODO V2，/tools/fukuoka-weather/3）＋大阪、東京各 12 頁（2026-12-02），三城共 36 頁
    ...JP_WEATHER_CITIES.flatMap((c) => MONTHS.map((m) => page(`/tools/${c.slug}/${m}`, "monthly", 0.5))),
    // 日本幾月去：索引＋12 個月頁（2026-12-07，JAPAN_MONTH_PAGES 在 site-map.ts）
    ...JAPAN_MONTH_PAGES.map((p) => page(p.href, "monthly", 0.6)),
    // 滑雪場天氣：總覽在 TOOL_PAGES 裡，這裡是 4 個雪場各一頁（2026-12-02）
    ...SKI_RESORT_IDS.map((id) => page(`/tools/ski-weather/${id}`, "weekly", 0.6)),
    ...projects.map((p) => page(`/projects/${p.slug}`, "monthly", 0.7)),
    ...getAllPosts().map((post) => page(`/blog/${post.slug}`, "monthly", 0.6, new Date(post.date))),
    // tag 頁 noindex（2026-11-12，見 app/blog/tags/[tag]/page.tsx），不列
  ];
  return [...zh, ...englishVersions(zh), ...japaneseVersions(zh)];
}
