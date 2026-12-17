import type { ReactNode } from "react";
import Link from "next/link";
import type { Project } from "@/features/projects/lib/projects";
import { projectDetailEn, projectLiveEn } from "@/features/projects/lib/en/projects";
import { tagLabel } from "@/features/projects/lib/tag-en";
import { GitHubIcon } from "@/shared/ui/icons";
import TagBadge from "@/shared/ui/TagBadge";
import DotList from "@/shared/ui/DotList";

// 作品頁開頭的摘要卡（2026-12-01 case study 改版）：角色、期間、技術、連結、成果。
// 每一列都只用資料裡已經有的事實，沒有就整列不出現——不為了版面整齊去補（角色＝caseStudy.role、期間＝period、成果＝highlight）。
// 日式簡約：不加底色方框，上下兩條細線＋列與列之間細線，標籤是等寬小字。Server Component。

function Row({ label, labelEn, en, children }: { label: string; labelEn: string; en: boolean; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] sm:grid-cols-[7rem_minmax(0,1fr)] gap-x-4 py-3">
      <dt className="text-[11px] font-mono tracking-wide text-(--muted) pt-0.5 leading-relaxed">
        {en ? labelEn : (
          <>
            {label}
            <span className="block sm:inline sm:ml-1.5">{labelEn}</span>
          </>
        )}
      </dt>
      <dd className="text-[15px] sm:text-sm font-light text-(--text) leading-relaxed">{children}</dd>
    </div>
  );
}

export default function ProjectSummary({ project, en, className = "" }: { project: Project; en: boolean; className?: string }) {
  const role = (en ? projectDetailEn[project.slug] : project.detail)?.caseStudy?.role;
  const sourceNote = en ? project.sourceNoteEn : project.sourceNote;
  const hasLinks = !!project.live || !!project.github || !!sourceNote;
  const liveParts = project.live ? (en ? (projectLiveEn[project.slug] ?? project.live.label) : project.live.label).split(/\s*·\s*/) : [];

  return (
    <dl className={`border-y border-(--border) divide-y divide-(--border) ${className}`} data-project-summary>
      {role && (
        <Row label="角色" labelEn="Role" en={en}>
          {role}
        </Row>
      )}
      {project.period && (
        <Row label="期間" labelEn="Period" en={en}>
          <span className="tabular-nums">{en ? project.period.en : project.period.zh}</span>
        </Row>
      )}
      <Row label="技術" labelEn="Stack" en={en}>
        {/* tag 連到作品頁（/projects）並篩好（ProjectFilter 讀 ?tag=；2026-12-07 作品搬到獨立頁，原本連回首頁 /?tag=…#portfolio）。用一般 <a>：client 換頁時網址參數不一定已經換好 */}
        <span className="flex flex-wrap gap-1.5">
          {project.tags.map((tag) => (
            <a
              key={tag}
              href={`${en ? "/en" : ""}/projects?tag=${encodeURIComponent(tag)}`}
              title={en ? `More projects using ${tagLabel(tag, true)}` : `看其他用到 ${tag} 的作品`}
              className="hover:opacity-70 transition-opacity"
            >
              <TagBadge>{tagLabel(tag, en)}</TagBadge>
            </a>
          ))}
        </span>
      </Row>
      {hasLinks && (
        <Row label="連結" labelEn="Links" en={en}>
          <span className="flex flex-wrap gap-x-6 gap-y-2">
            {project.live && (
              // 外部網址（2026-12-17 SignalForge 的線上展示在 traffic.kbs0830.com）用 <a> 另開分頁，站內路徑照舊用 <Link>
              /^https?:\/\//.test(project.live.href) ? (
                <a
                  href={project.live.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 py-1 -my-1 text-xs text-(--accent) hover:underline underline-offset-4 font-mono"
                >
                  <DotList items={liveParts.map((t, i) => (i === liveParts.length - 1 ? `${t} →` : t))} />
                </a>
              ) : (
                <Link
                  href={project.live.href}
                  className="inline-flex items-center gap-2 py-1 -my-1 text-xs text-(--accent) hover:underline underline-offset-4 font-mono"
                >
                  {/* 「看架構圖（即時數字）· Colophon」320px 時「·」會掛在行尾（2026-12-01 ui-scan）→ DotList，箭頭黏在最後一段 */}
                  <DotList items={liveParts.map((t, i) => (i === liveParts.length - 1 ? `${t} →` : t))} />
                </Link>
              )
            )}
            {project.github && (
              <a
                href={project.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 py-1 -my-1 text-xs text-(--muted) hover:text-(--accent) transition-colors font-mono"
              >
                <GitHubIcon />
                {en ? "Source code" : "原始碼 · Source Code"}
              </a>
            )}
            {!project.github && sourceNote && <span className="text-xs text-(--muted) font-mono py-1 -my-1">{sourceNote}</span>}
          </span>
        </Row>
      )}
      <Row label="成果" labelEn="Outcome" en={en}>
        {/* 作品原本的一句話成果（highlight），跟首頁卡片同一句；中文頁下面一行灰色英文 */}
        <span className="block text-(--accent) tabular-nums">{en ? project.highlight : project.highlightZh}</span>
        {!en && <span className="block mt-0.5 text-xs text-(--muted) font-mono">{project.highlight}</span>}
      </Row>
    </dl>
  );
}
