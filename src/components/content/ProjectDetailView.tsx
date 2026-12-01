import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import type { Project } from "@/lib/content/projects";
import { projectDetailEn, projectLiveEn } from "@/lib/content/en/projects";
import { tagLabel } from "@/lib/content/tag-en";
import { SITE_URL } from "@/lib/site/site";
import { localeHref, type Locale } from "@/lib/i18n/config";
import ArchitectureDiagram from "@/components/content/ArchitectureDiagram";
import JpyRateLive from "@/components/live/JpyRateLive";
import AirQualityLive from "@/components/live/AirQualityLive";
import FoodDetectDemo from "@/components/live/FoodDetectDemo";
import { GitHubIcon } from "@/components/ui/icons";
import TagBadge from "@/components/ui/TagBadge";
import Eyebrow from "@/components/ui/Eyebrow";
import StatusBadge from "@/components/ui/StatusBadge";
import SectionHeading from "@/components/ui/SectionHeading";
import BulletList from "@/components/ui/BulletList";
import JsonLd from "@/components/ui/JsonLd";
import PageShell from "@/components/layout/PageShell";
import ProjectHighlight from "@/components/ui/ProjectHighlight";
import RadarSnapshot from "@/components/live/RadarSnapshot";
import CaseStudy from "@/components/content/CaseStudy";
import { imageAlt } from "@/lib/content/image-alt";

// 作品詳細頁的內容（2026-12-01 雙語版從 app/(zh)/projects/[slug]/page.tsx 搬出來，中文 /projects/<slug> 跟英文 /en/projects/<slug> 共用）。
// 英文版：標題、說明、案例、段落、架構圖都用 lib/content/en/projects.ts；只放英文（中文版照舊「中文大字＋英文小字」）。
// 介面全是中文的即時小工具（日圓牌價、空品、食物辨識試玩、雷達快照）英文版不放，改成一行連到中文頁的說明。

const PROSE = "max-w-2xl";

export default function ProjectDetailView({ project, locale = "zh-Hant" }: { project: Project; locale?: Locale }) {
  const en = locale === "en";
  const detail = en ? projectDetailEn[project.slug] : project.detail;
  const home = en ? `${SITE_URL}/en` : SITE_URL;
  const pagePath = en ? `/en/projects/${project.slug}` : `/projects/${project.slug}`;
  const hasLiveWidget = !!project.liveWidget || project.slug === "fr24-receiver";

  return (
    <PageShell locale={locale} backHref={en ? ("/en#portfolio" as Route) : "/#portfolio"} backLabel={en ? "Back to work" : "返回作品集"}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: en ? "Home" : "首頁", item: home },
            { "@type": "ListItem", position: 2, name: en ? "Work" : "製作物", item: `${home}#portfolio` },
            { "@type": "ListItem", position: 3, name: en ? project.title : project.titleZh, item: `${SITE_URL}${pagePath}` },
          ],
        }}
      />

      {/* 桌機：原本的「日文小字＋狀態 → 中文標題 → 英文」（使用者：桌機不用改） */}
      <div className="hidden sm:flex items-center gap-2 mt-10 mb-4 flex-wrap">
        <Eyebrow lang="ja">{project.titleJa}</Eyebrow>
        <StatusBadge status={project.status} locale={locale} />
      </div>

      {/* 跟 PortfolioSection 作品卡片的 <h3> 同名，從卡片點進來時標題會 morph 過來 */}
      <ViewTransition name={`project-title-${project.slug}`} share="morph" default="none">
        <h1 className="mt-10 sm:mt-0 text-3xl sm:text-4xl font-light text-(--text) mb-3 sm:mb-2 font-serif">
          {en ? project.title : project.titleZh}
        </h1>
      </ViewTransition>
      {!en && <p className="hidden sm:block text-sm font-light text-(--muted) mb-8">{project.title}</p>}
      {en && <div className="hidden sm:block mb-8" />}
      {/* 手機（2026-11-24）：中文 → 英文 · 日文 ＋狀態；英文版是 日文 ＋狀態 */}
      <div className="sm:hidden flex flex-wrap items-center gap-x-3 gap-y-1 mb-8 text-sm font-light text-(--muted)">
        {!en && (
          <>
            <span>{project.title}</span>
            <span aria-hidden>·</span>
          </>
        )}
        <span lang="ja" className="text-xs tracking-[0.2em] font-mono">{project.titleJa}</span>
        <StatusBadge status={project.status} locale={locale} />
      </div>

      {(project.github || project.live) && (
        <div className="mb-8 flex flex-wrap gap-x-6 gap-y-3">
          {project.live && (
            <Link
              href={project.live.href}
              className="inline-flex items-center gap-2 py-2 -my-2 text-xs text-(--accent) hover:underline underline-offset-4 font-mono"
            >
              {en ? (projectLiveEn[project.slug] ?? project.live.label) : project.live.label} →
            </Link>
          )}
          {project.github && (
          <a
            href={project.github}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 py-2 -my-2 text-xs text-(--muted) hover:text-(--accent) transition-colors font-mono"
          >
            <GitHubIcon />
            {en ? "Source code" : "原始碼 · Source Code"}
          </a>
          )}
        </div>
      )}

      {/* 雷達站：首圖換成真的數字跟長條圖（TODO M14），其他作品照舊放截圖。英文版雷達站也放截圖（快照小卡的字是中文） */}
      {project.slug === "fr24-receiver" && !en ? (
        <RadarSnapshot />
      ) : project.image && (
        <ViewTransition name={`project-image-${project.slug}`} share="morph" default="none">
          {/* 封面是透明留白＋圓角視窗（見 projects.ts 的 image），底色由這裡的 --surface 給 */}
          <div className="mb-10 border border-(--border) rounded-sm overflow-hidden bg-(--surface)">
            <Image
              src={project.image}
              alt={en ? `${project.title} screenshot` : (project.imageAlt ?? imageAlt(project.image, `${project.titleZh} 截圖`))}
              width={1600}
              height={900}
              // 2026-12-01（新技術第四輪 A2）：封面是作品頁的 LCP（真實訪客 29 筆都是它）。原本沒寫 sizes → srcset 只有 1920w，
              // 手機也抓最大張；又是預設的 lazy，要等版面排好才開始抓。正式站攔截 HTML 交錯實測（390px DPR2、RTT 150ms、1.6Mbps、CPU ×4）：
              // LCP 2196 → 1288、2236 → 1348ms，圖 19 → 8、25 → 8 KB。不用 preload：文件建議 LCP 圖用 fetchPriority／eager
              sizes="(width < 1152px) calc(100vw - 3rem), 1104px"
              loading="eager"
              fetchPriority="high"
              className="w-full h-auto in-data-[theme=dark]:brightness-90"
            />
          </div>
        </ViewTransition>
      )}

      <ProjectHighlight project={project} locale={locale} className="text-[13px] mb-10" />

      {/* Intro */}
      {/* 2026-11-29 美編：文字段落收到 PROSE 寬（約跟文章頁一樣，一行四十幾個字）；截圖、架構圖、數字照舊滿版——寬的是畫面、窄的是文字 */}
      <p className={`${PROSE} text-[15px] sm:text-sm font-light text-(--text) leading-[1.9] sm:leading-relaxed mb-4`}>
        {detail ? detail.intro : en ? project.description : project.descriptionZh}
      </p>
      {!detail && !en && (
        <p className={`${PROSE} text-xs font-light text-(--muted) leading-relaxed mb-10`}>
          {project.description}
        </p>
      )}

      {/* 課程作品的「線上版」：client 元件自己跟 /api 要資料（作品頁是預先產生的靜態頁）。英文版介面還沒翻，改成連到中文頁 */}
      {!en && project.liveWidget === "jpy-rate" && <JpyRateLive />}
      {!en && project.liveWidget === "air-quality" && <AirQualityLive />}
      {!en && project.liveWidget === "food-detect" && <FoodDetectDemo />}
      {en && hasLiveWidget && (
        <p className={`${PROSE} mt-6 text-xs font-light text-(--muted) leading-relaxed`}>
          The Chinese version of this page has a live demo with real data.{" "}
          <Link href={`/projects/${project.slug}` as Route} lang="zh-Hant" hrefLang="zh-Hant" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            Open it (in Chinese) →
          </Link>
        </p>
      )}

      {/* 案例：背景 → 角色 → 關鍵決定 → 取捨 → 成果（TODO B9）；下面的架構圖、條列是技術細節 */}
      {detail?.caseStudy && (
        <div className={PROSE}>
          <CaseStudy data={detail.caseStudy} en={en} />
        </div>
      )}

      {detail?.architectureDiagram && (
        <div className="mt-12">
          {en ? <SectionHeading>Architecture</SectionHeading> : <SectionHeading en="Architecture">架構圖</SectionHeading>}
          <ArchitectureDiagram chart={detail.architectureDiagram} />
        </div>
      )}

      {detail && (
        <div className="space-y-10 mt-12">
          {detail.sections.map((section) => {
            // 上面已經有「架構圖 · Architecture」時，條列的「架構 · Architecture」改叫「架構細節」，不然兩個標題緊鄰像重複（2026-11-29）
            const isArchitecture = (section.headingEn ?? section.heading) === "Architecture";
            return (
              <div key={section.heading}>
                {detail.architectureDiagram && isArchitecture ? (
                  en ? <SectionHeading>Details</SectionHeading> : <SectionHeading en="Details">架構細節</SectionHeading>
                ) : (
                  <SectionHeading en={en ? undefined : section.headingEn}>{section.heading}</SectionHeading>
                )}
                <BulletList items={section.body} className={`${PROSE} space-y-2.5`} />
                {section.images && (
                  <div className={`mt-5 grid gap-3 ${section.images.length > 1 ? "sm:grid-cols-2" : ""}`}>
                    {section.images.map((img) => (
                      <figure key={img.src} className={section.images!.length === 3 && img === section.images![0] ? "sm:col-span-2" : ""}>
                        <Image src={img.src} alt={img.alt} width={img.width} height={img.height} className="w-full h-auto rounded-sm border border-(--border)" sizes="(width < 640px) 100vw, 640px" />
                        {img.caption && <figcaption className="mt-1.5 text-xs text-(--muted) font-light">{img.caption}</figcaption>}
                      </figure>
                    ))}
                  </div>
                )}
                {section.links?.map((l) => (
                  <Link
                    key={l.href}
                    href={localeHref(locale, l.href)}
                    className="inline-block mt-3 py-2 -my-2 text-xs text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent) transition-colors font-mono"
                  >
                    {l.label}
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {detail?.context && (
        <p className="text-xs font-light text-(--muted) mt-12 pt-6 border-t border-(--border)">
          <span className={`block ${PROSE}`}>{detail.context}</span>
        </p>
      )}

      {/* tag 連回首頁作品集並篩好（ProjectFilter 讀 ?tag=）。用一般 <a>：client 換頁時網址參數不一定已經換好 */}
      <div className="flex flex-wrap gap-1.5 mt-12">
        {project.tags.map((tag) => (
          <a
            key={tag}
            href={`${en ? "/en" : "/"}?tag=${encodeURIComponent(tag)}#portfolio`}
            title={en ? `More projects using ${tagLabel(tag, true)}` : `看其他用到 ${tag} 的作品`}
            className="hover:opacity-70 transition-opacity"
          >
            <TagBadge>{tagLabel(tag, en)}</TagBadge>
          </a>
        ))}
      </div>
    </PageShell>
  );
}
