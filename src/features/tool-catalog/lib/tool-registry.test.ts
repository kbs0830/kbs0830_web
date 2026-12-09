/**
 * 工具名單完整性（2026-12-07 工具頁登記檔整併）：src/app/(zh)/tools/ 底下每個工具目錄都要在 tool-registry.ts 登記，
 * 這樣選單、/tools、Ctrl+K、sitemap、llms.txt 才會自動跟上。刻意不進 /tools 總覽的頁要放在 registry 的「不進總覽」那幾份（主題頁、城市頁、日本幾月去、直飛總表）。
 * 只有轉址的目錄（只有 route.ts、或 page.tsx 呼叫 redirect()）自動跳過。
 */
import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { DIRECT_FLIGHT_PAGES, JAPAN_MONTH_PAGES, TOOL_PAGES, TOPIC_PAGES, WEATHER_CITY_PAGES, TAIWAN_WEATHER_PAGES } from "@/shared/registry/tool-registry";
import { TOOL_DETAILS, UNLISTED_TOOL_SITEMAP, toolSitemap } from "@/features/tool-catalog/lib/tool-details";
import { originSlugs } from "@/features/direct-flights-japan/lib/direct-flights-japan";

const APP = path.resolve(import.meta.dirname, "../../../app/(zh)");
const TOOLS = path.join(APP, "tools");

const registered = [...TOOL_PAGES, ...TOPIC_PAGES, ...WEATHER_CITY_PAGES, ...TAIWAN_WEATHER_PAGES, ...JAPAN_MONTH_PAGES, ...DIRECT_FLIGHT_PAGES].map((p) => p.href as string);
const isRegistered = (href: string) => registered.some((r) => r === href || r.startsWith(`${href}/`));

/** 這個目錄只是轉址：沒有 page.tsx（只有 route.ts），或 page.tsx 一開始就 redirect() */
function isRedirectDir(dir: string): boolean {
  const page = path.join(dir, "page.tsx");
  if (!existsSync(page)) return !readdirSync(dir).some((n) => statSync(path.join(dir, n)).isDirectory());
  return /\b(permanentRedirect|redirect)\(/.test(readFileSync(page, "utf8"));
}

describe("工具名單完整性", () => {
  it("src/app/(zh)/tools/ 每個工具目錄都在 tool-registry.ts（不是轉址的話）", () => {
    const missing = readdirSync(TOOLS)
      .filter((n) => statSync(path.join(TOOLS, n)).isDirectory())
      .filter((slug) => !isRegistered(`/tools/${slug}`) && !isRedirectDir(path.join(TOOLS, slug)))
      .map((slug) => `/tools/${slug}`);
    expect(missing, `這些工具頁沒登記（加進 tool-registry.ts 的 TOOL_PAGES，刻意不進 /tools 總覽的加進下面那幾份）：\n${missing.join("\n")}`).toEqual([]);
  });

  it("名單裡每個工具都有頁面（中文版）", () => {
    const noPage = TOOL_PAGES.map((t) => t.href as string).filter((h) => !existsSync(path.join(APP, h, "page.tsx")));
    expect(noPage).toEqual([]);
  });

  it("TOOL_DETAILS 跟 TOOL_PAGES 一對一（tsc 也會擋，這裡防 as 硬轉）", () => {
    expect(Object.keys(TOOL_DETAILS).toSorted()).toEqual(TOOL_PAGES.map((t) => t.href as string).toSorted());
  });

  it("不在 /tools/ 底下的工具，問答不能寫在 TOOL_DETAILS.faq（TOOL_FAQ 以 /tools/ 後面那段當 key，會被略過）", () => {
    // 這種頁（例：/airports/khh）問答放自己的檔，登記在 tool-faq.ts 的 OTHER_FAQ
    const bad = TOOL_PAGES.filter((t) => !t.href.startsWith("/tools/") && TOOL_DETAILS[t.href].faq).map((t) => t.href as string);
    expect(bad, `改登記到 features/tool-catalog/lib/tool-faq.ts 的 OTHER_FAQ：\n${bad.join("\n")}`).toEqual([]);
  });

  it("直飛總表：Ctrl+K 的機場跟實際頁面（originSlugs）是同一組", () => {
    expect(DIRECT_FLIGHT_PAGES.map((p) => p.href.slice(p.href.lastIndexOf("/") + 1)).toSorted()).toEqual(originSlugs().toSorted());
  });

  it("sitemap 的工具網址不重複；子頁都在工具自己底下", () => {
    const all = [...TOOL_PAGES.flatMap((t) => toolSitemap(t.href)), ...UNLISTED_TOOL_SITEMAP()].map((p) => p.path as string);
    expect(new Set(all).size).toBe(all.length);
    for (const t of TOOL_PAGES) {
      const [self, ...subs] = toolSitemap(t.href);
      expect(self.path).toBe(t.href);
      // 日本天氣穿搭的城市頁是例外：網址照舊（/tools/fukuoka-weather），沒有搬到 /tools/japan-weather 底下
      for (const s of subs) if (t.href !== "/tools/japan-weather") expect(s.path.startsWith(`${t.href}/`), s.path).toBe(true);
    }
  });
});
