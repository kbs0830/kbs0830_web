import Link from "next/link";
import type { Route } from "next";
import PageShell from "@/components/layout/PageShell";
import SectionHeading from "@/components/ui/SectionHeading";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { HUB_MEMBER_PAGES, type ToolHubId } from "@/lib/site/site-map";
import { TOOL_HUBS } from "@/lib/site/tool-hubs";
import { TOOL_EN, toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { hasEnglish, type Locale } from "@/lib/i18n/config";

// 三個總覽入口（機場與航班、日本旅行指南、台灣開放資料）共用的頁面（2026-12-03，小工具整併第二輪）。
// 只是「入口」：每個成員頁的網址、標題、內容都照舊（有搜尋曝光的航線頁、季節頁不能動），這頁把它們分段列出、一項一句話。
// 內容（分段、一句話、說明）在 lib/site/tool-hubs.ts；英文版只列有英文頁的成員。Server Component，沒有 JS。

const card = "group block h-full border border-(--border) rounded-sm bg-(--surface) px-4 py-3 hover:border-(--accent) transition-colors";
const chip = "inline-flex min-h-11 items-center text-sm font-light text-(--text) hover:text-(--accent) transition-colors";

export default function ToolHubPage({ id, locale = "zh-Hant" }: { id: ToolHubId; locale?: Locale }) {
  const en = locale === "en";
  const hub = TOOL_HUBS[id];
  const zhName = new Map(HUB_MEMBER_PAGES.map((p) => [p.href as string, p.zh]));
  const sections = hub.sections
    .map((s) => ({ ...s, members: s.members.filter((mem) => !en || hasEnglish(mem.href)) }))
    .filter((s) => s.members.length > 0);
  const extras = hub.extras.filter((e) => !en || hasEnglish(e.href));
  return (
    <PageShell
      locale={locale}
      narrow
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow={hub.eyebrow}
      title={en ? hub.titleEn : hub.title}
      intro={en ? hub.introEn : hub.intro}
    >
      <ToolJsonLd href={hub.href} locale={locale} />
      <div className="space-y-10">
        {sections.map((s) => (
          <section key={s.id} aria-labelledby={`hub-${s.id}`}>
            <SectionHeading as="h2" className="mb-3">
              <span id={`hub-${s.id}`}>{en ? s.titleEn : s.title}</span>
            </SectionHeading>
            <ul className="grid gap-2 sm:grid-cols-2">
              {s.members.map((mem) => (
                <li key={mem.href}>
                  <Link href={toolPath(locale, mem.href) as Route} className={card}>
                    <span className="text-[15px] sm:text-sm font-light text-(--text) group-hover:text-(--accent) transition-colors">
                      {en ? (TOOL_EN[mem.href]?.name ?? mem.nameEn ?? mem.href) : (zhName.get(mem.href) ?? mem.href)}
                    </span>
                    <span className="block mt-0.5 text-xs font-light text-(--muted) leading-relaxed text-pretty">{en ? mem.lineEn : mem.line}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {extras.length > 0 && (
          <section aria-labelledby="hub-extras">
            <SectionHeading as="h2" className="mb-3">
              <span id="hub-extras">{en ? "Related" : "也可以看"}</span>
            </SectionHeading>
            <ul className="flex flex-wrap gap-x-5 gap-y-1">
              {extras.map((e) => (
                <li key={e.href}>
                  <Link href={toolPath(locale, e.href) as Route} className={chip}>
                    {en ? e.en : e.zh}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <ToolFaq href={hub.href} locale={locale} />
      <ToolNote locale={locale}>
        <p>
          {en
            ? "This page is only an index: each tool keeps its own address, and the links above go straight to it."
            : "這一頁只是入口：每個工具都有自己的網址，點上面的項目直接進去，書籤和分享過的連結都照舊能用。"}
        </p>
      </ToolNote>
    </PageShell>
  );
}
