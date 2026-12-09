import Link from "next/link";
import type { Route } from "next";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { TOOL_GROUPS, TOOL_PAGES, type ToolHubId } from "@/shared/registry/tool-registry";
import { TOOL_HUBS } from "@/features/tool-catalog/lib/tool-hubs";
import { TOOL_EN, toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { hasEnglish, type Locale } from "@/shared/i18n/config";

// 三個主題頁（機場與航班、日本旅行指南、台灣開放資料）共用的頁面（2026-12-03，小工具整併第二輪）。
// 包 B（同一天稍晚）起不再是「入口」：成員直接列在 /tools 對應的組裡，這頁留給搜尋進來的人當主題整理（分段、一項一句話、相關頁、常見問答）。
// 返回連結回到 /tools 的那一組（#g-組 id）。
// 內容（分段、一句話、說明）在 features/tool-catalog/lib/tool-hubs.ts；英文版只列有英文頁的成員。Server Component，沒有 JS。

const card = "group block h-full border border-(--border) rounded-sm bg-(--surface) px-4 py-3 hover:border-(--accent) transition-colors";
const chip = "inline-flex min-h-11 items-center text-sm font-light text-(--text) hover:text-(--accent) transition-colors";

export default function ToolHubPage({ id, locale = "zh-Hant" }: { id: ToolHubId; locale?: Locale }) {
  const en = locale === "en";
  const hub = TOOL_HUBS[id];
  const zhName = new Map(TOOL_PAGES.map((p) => [p.href as string, p.zh]));
  const group = TOOL_GROUPS.find((g) => g.topic === id);
  const sections = hub.sections
    .map((s) => ({ ...s, members: s.members.filter((mem) => !en || hasEnglish(mem.href)) }))
    .filter((s) => s.members.length > 0);
  const extras = hub.extras.filter((e) => !en || hasEnglish(e.href));
  return (
    <PageShell
      locale={locale}
      narrow
      backHref={`${toolPath(locale, "/tools")}${group ? `#g-${group.id}` : ""}` as Route}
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
            ? "This page groups related tools by topic. Each tool has its own address and is also listed directly on the tools page."
            : "這一頁是主題整理：每個工具都有自己的網址，也都直接列在小工具總覽的同一組裡，書籤和分享過的連結都照舊能用。"}
        </p>
      </ToolNote>
    </PageShell>
  );
}
