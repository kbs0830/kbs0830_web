import type { Metadata, Route } from "next";
import Link from "next/link";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import JsonLd from "@/shared/ui/JsonLd";
import SectionHeading from "@/shared/ui/SectionHeading";
import { breadcrumbLd } from "@/shared/site/json-ld";
import { hasEnglish } from "@/shared/i18n/config";
import { ALL_TOOL_PAGES } from "@/shared/registry/tool-registry";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { jaToolPath, TOOL_JA, TOOL_JA_GROUPS, toolJa } from "@/shared/registry/tool-ja";
import { OWNER_NAME } from "@/shared/site/site";

// 日本語版の旅行ツール一覧（2026-12-02 日文版第一階段）。日本語になっているツールを先に、日本語版のないツールは
// 英語版（なければ中国語版）へのリンクとして、言語を明記して並べる。偽の日本語ページは作らない。
export const metadata: Metadata = withShare({
  title: `旅行ツール一覧｜日本円レート・消費税・免税・祝日・福岡の天気 — ${OWNER_NAME}`,
  description: "台湾と日本を行き来する人が自分で使っている、無料の旅行ツール。台湾の銀行の日本円レート比較、消費税と免税の計算、祝日・連休カレンダー、家電の電圧チェック、台湾⇄福岡の直行便、福岡・大阪・東京の天気と服装。登録不要、入力した内容は保存しません。",
  alternates: { canonical: "/ja/tools" },
});

const chip = "text-sm font-light text-(--text) hover:text-(--accent) transition-colors";

export default function JapaneseToolsPage() {
  // 日本語版のないツールのうち、英語版があるもの（英語）
  const english = ALL_TOOL_PAGES.filter((t) => t.href.startsWith("/tools/") && !toolJa(t.href) && hasEnglish(t.href) && TOOL_EN[t.href]);
  return (
    <PageShell
      locale="ja"
      eyebrow="Tools"
      title="旅行ツール"
      intro={`台湾と日本を行き来する中で、自分で使っているツールです。日本語で使えるものは ${TOOL_JA.length} 個。無料・登録不要で、入力した内容は保存されません。`}
    >
      <JsonLd data={breadcrumbLd([{ name: "ホーム", path: "/ja" }, { name: "旅行ツール", path: "/ja/tools" }])} />
      <div className="space-y-12">
        {TOOL_JA_GROUPS.map((g) => (
          <section key={g.id} aria-labelledby={`g-${g.id}`}>
            <SectionHeading as="h2" className="mb-4">
              <span id={`g-${g.id}`}>{g.label}</span>
            </SectionHeading>
            <ul className="divide-y divide-(--border) border-y border-(--border)">
              {TOOL_JA.filter((t) => t.group === g.id).map((t) => (
                <li key={t.href}>
                  <Link href={jaToolPath(t.href)} className="group block py-4">
                    <span className="text-[15px] font-light text-(--text) group-hover:text-(--accent) transition-colors">{t.name}</span>
                    <span className="block mt-1 text-xs font-light text-(--muted) leading-relaxed text-pretty">{t.desc}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section aria-labelledby="g-other">
          <SectionHeading as="h2" className="mb-2">
            <span id="g-other">ほかのツール（英語版・中国語版）</span>
          </SectionHeading>
          <p className="mb-4 text-xs font-light text-(--muted) leading-relaxed">
            以下はまだ日本語版がありません。英語版があるものは英語のページへ、ないものは
            <Link href="/tools" className="mx-1 text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)" lang="zh-Hant" hrefLang="zh-Hant">
              中国語版の一覧
            </Link>
            から見られます。
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {english.map((t) => (
              <li key={t.href}>
                <Link href={`/en${t.href}` as Route} lang="en" hrefLang="en" className={`inline-block py-1.5 ${chip}`}>
                  {TOOL_EN[t.href].name}
                  <span className="ml-1.5 text-[11px] text-(--muted) font-mono">English</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PageShell>
  );
}
