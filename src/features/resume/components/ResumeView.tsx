import Link from "next/link";
import type { ReactNode } from "react";
import { projects } from "@/features/projects/lib/projects";
import { EMAIL, GITHUB_URL, LINKEDIN_URL } from "@/shared/site/site";
// 信箱 EMAIL＝系統信箱 otemon（2026-11-30 起，值在 site.config.ts）。public/resume.pdf 是部署時自動重印的快照，site.config.ts 也在 deploy.ps1 的重印來源清單裡
import { certifications, education, resumeFeaturedSlugs, resumeRole, resumeRoleEn, resumeSkillGroups } from "@/features/seo/lib/page-content";
import DotList from "@/shared/ui/DotList";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import type { Locale } from "@/shared/i18n/config";

// 履歷的內容（2026-12-01 雙語版從 app/(zh)/resume/page.tsx 搬出來，中文 /resume 跟英文 /en/resume 共用）。
// 中文版照舊「中文＋英文小字」；英文版只放英文，資料的英文欄位在 page-content.ts（*En）跟 projects.ts（title／description／highlight）。
// 改這支記得 deploy.ps1 的履歷 PDF 重印來源清單也有列它。

const featured = resumeFeaturedSlugs.flatMap((slug) => projects.filter((p) => p.slug === slug));

function ResumeSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-10 print:mb-6">
      <SectionHeading className="mb-4 print:mb-2">{title}</SectionHeading>
      {children}
    </section>
  );
}

export default function ResumeView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell printable locale={locale}>
      <div className="mt-10 print:mt-0 mb-10 print:mb-6">
        <h1 className="text-3xl font-light text-(--text) mb-1 font-serif">
          PINGWEI LI
        </h1>
        <p className="text-sm text-(--accent) font-light mb-3">
          <DotList items={(en ? resumeRoleEn : resumeRole).split(" · ")} />
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-(--muted) font-mono">
          <span>{EMAIL}</span>
          <span>{GITHUB_URL.replace("https://", "")}</span>
          <span>{LINKEDIN_URL.replace("https://www.", "")}</span>
          <span>{en ? "Kaohsiung, Taiwan ↔ Fukuoka, Japan" : "高雄，台灣 ↔ 福岡，日本"}</span>
        </div>
      </div>

      <ResumeSection title={en ? "Education" : "教育 · Education"}>
        <div className="space-y-4 print:space-y-2">
          {education.map((e) => (
            <div key={e.school} className="grid sm:grid-cols-[1fr_auto] gap-1">
              <div>
                {en ? (
                  <>
                    <p className="text-sm text-(--text)">{e.schoolEn}</p>
                    <p className="text-xs text-(--muted)">{e.programEn}</p>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-(--text)">{e.school}　{e.program}</p>
                    <p className="text-xs text-(--muted)">{e.schoolEn}</p>
                  </>
                )}
              </div>
              <p className="text-xs text-(--muted) sm:text-right font-mono">
                {en ? e.periodEn : e.period}
              </p>
            </div>
          ))}
        </div>
      </ResumeSection>

      <ResumeSection title={en ? "Skills" : "技能 · Skills"}>
        <div className="space-y-2">
          {resumeSkillGroups.map((g) => (
            <div key={g.label} className="grid sm:grid-cols-[100px_1fr] gap-1 sm:gap-3">
              <p className="text-xs text-(--muted)">{en ? g.labelEn : g.label}</p>
              <p className="text-sm text-(--text)">{en ? (("itemsEn" in g && g.itemsEn) || g.items).join(", ") : g.items.join("、")}</p>
            </div>
          ))}
        </div>
      </ResumeSection>

      <ResumeSection title={en ? "Certifications" : "證照 · Certifications"}>
        <div className="space-y-2">
          {certifications.map((g) => (
            <div key={g.group} className="grid sm:grid-cols-[100px_1fr] gap-1 sm:gap-3">
              <p className="text-xs text-(--muted)">{en ? g.groupEn : g.group}</p>
              <ul className="text-sm text-(--text) space-y-0.5">
                {g.items.map((c) => {
                  const detail = en ? ("detailEn" in c ? c.detailEn : undefined) : "detail" in c ? c.detail : undefined;
                  const issuer = en ? ("issuerEn" in c ? c.issuerEn : undefined) : "issuer" in c ? c.issuer : undefined;
                  return (
                    <li key={c.name}>
                      {en ? c.nameEn : c.name}
                      {detail && <span className="text-(--accent) font-mono text-xs">{en ? " · " : "　"}{detail}</span>}
                      {issuer && <span className="text-(--muted) text-xs">{en ? " · " : "　"}{issuer}</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </ResumeSection>

      <ResumeSection title={en ? "Projects" : "作品 · Projects"}>
        <div className="space-y-5 print:space-y-3">
          {featured.map((p) => (
            <div key={p.slug} className="break-inside-avoid">
              <p className="text-sm text-(--text)">{en ? p.title : `${p.titleZh}　${p.title}`}</p>
              <p className="text-xs text-(--muted) leading-relaxed mt-0.5">{en ? p.description : p.descriptionZh}</p>
              <p className="text-xs text-(--accent) mt-1 font-mono">{en ? p.highlight : p.highlightZh}</p>
            </div>
          ))}
        </div>
      </ResumeSection>

      <p className="text-xs text-(--muted) print:hidden">
        {en ? "Full project write-ups and technical details at " : "完整作品說明與技術細節請見 "}
        <Link href={en ? "/en" : "/"} className="underline hover:text-(--accent) transition-colors">
          kbs0830.com
        </Link>
        {en ? "." : "。"}
      </p>
    </PageShell>
  );
}
