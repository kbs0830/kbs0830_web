import { POLICY_PAGES, SITE_GROUPS } from "../../../shared/registry/site-map";
import { ALL_TOOL_PAGES } from "../../../shared/registry/tool-registry";
import { projects } from "@/features/projects/lib/projects";
import { getAllPosts } from "@/features/blog/lib/blog";
import { getAllPostsEn } from "@/features/blog/lib/blog-en";

// 路徑 → 看得懂的頁名（/stats、/reports 的熱門頁面用）。2026-11-25 從 stats 頁抽出來：原本手寫一張 PAGE_NAMES，
// 跟 site-map.ts 重複維護、新加的工具頁都沒列到。現在一般頁面直接用 site-map 的中文名，作品、文章查資料。
// 會讀文章（fs），只能在伺服器用；site-map.ts 本身 client 也在用，所以分開放。

const NAMES = new Map<string, string>([
  ["/", "首頁"],
  ...[...SITE_GROUPS.flatMap((g) => g.pages), ...ALL_TOOL_PAGES, ...POLICY_PAGES].map((p): [string, string] => [p.href, p.zh]),
]);

export function pageTitle(path: string): string {
  const known = NAMES.get(path);
  if (known) return known;
  const [, section, slug, rest] = path.split("/");
  if (section === "projects") return projects.find((p) => p.slug === slug)?.titleZh ?? path;
  if (section === "blog" && slug === "tags" && rest) return `標籤：${rest}`;
  if (section === "blog") return getAllPosts().find((p) => p.slug === slug)?.title ?? path;
  return path;
}

// 英文頁（2026-12-02 /en/stats）：一般頁面用 site-map 的英文名（SitePage.en；少數是中文，退回路徑）、作品用英文名、有英文版的文章用英文標題；
// 其他（沒翻的文章、中文標籤）顯示路徑本身——英文頁不能露出漢字。
const NAMES_EN = new Map<string, string>([
  ["/", "Home"],
  ...[...SITE_GROUPS.flatMap((g) => g.pages), ...ALL_TOOL_PAGES, ...POLICY_PAGES].map((p): [string, string] => [p.href, p.en]),
]);
const plainEn = (s: string) => !/\p{Script=Han}/u.test(s);

export function pageTitleEn(path: string): string {
  const known = NAMES_EN.get(path);
  if (known && plainEn(known)) return known;
  const [, section, slug, rest] = path.split("/");
  if (section === "projects") return projects.find((p) => p.slug === slug)?.title ?? path;
  if (section === "blog" && slug === "tags" && rest) return plainEn(rest) ? `Tag: ${rest}` : "Tag page";
  if (section === "blog") return getAllPostsEn().find((p) => p.slug === slug)?.title ?? (plainEn(path) ? path : "Post");
  return plainEn(path) ? path : "Page";
}
