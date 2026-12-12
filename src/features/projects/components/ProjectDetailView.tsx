import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import type { Project } from "@/features/projects/lib/projects";
import { projectDetailEn } from "@/features/projects/lib/en/projects";
import { SITE_URL } from "@/shared/site/site";
import type { Locale } from "@/shared/i18n/config";
import JpyRateLive from "@/features/jpy/components/JpyRateLive";
import AirQualityLive from "@/features/now/components/AirQualityLive";
import FoodDetectDemo from "@/features/projects/components/FoodDetectDemo";
import Eyebrow from "@/shared/ui/Eyebrow";
import StatusBadge from "@/features/projects/components/StatusBadge";
import JsonLd from "@/shared/ui/JsonLd";
import PageShell from "@/shared/layout/PageShell";
import RadarSnapshot from "@/features/radar/components/RadarSnapshot";
import { buildProjectOutline, needsToc } from "@/features/projects/lib/project-outline";
import ProjectSummary from "@/features/projects/components/project/ProjectSummary";
import ProjectArticle, { PROSE } from "@/features/projects/components/project/ProjectArticle";
import { ProjectTocAside, ProjectTocInline } from "@/features/projects/components/project/ProjectToc";
import ProjectFooterNav from "@/features/projects/components/project/ProjectFooterNav";
import { imageAlt } from "@/features/projects/lib/image-alt";
import WidgetBoundary from "@/shared/ui/WidgetBoundary";

// 作品詳細頁的內容（2026-12-01 雙語版從 app/(zh)/projects/[slug]/page.tsx 搬出來，中文 /projects/<slug> 跟英文 /en/projects/<slug> 共用）。
// 英文版：標題、說明、案例、段落、架構圖都用 features/projects/lib/en/projects.ts；只放英文（中文版照舊「中文大字＋英文小字」）。
// 介面全是中文的即時小工具（日圓牌價、空品、食物辨識試玩、雷達快照）英文版不放，改成一行連到中文頁的說明。
// 2026-12-01 case study 改版：標題 → 封面 → 一段介紹 → 摘要卡（角色／期間／技術／連結／成果）→ 目錄 →
// 背景與問題 → 做法 → 結果 → 學到的 → 補充說明 → 相關文章 → 上一個／下一個作品。元件在 features/projects/components/project/。
// 既有內容只歸位不改寫（歸位規則在 features/projects/lib/project-outline.ts）；摘要卡、期間、相關文章沒資料的列就不出現。

export default function ProjectDetailView({ project, locale = "zh-Hant" }: { project: Project; locale?: Locale }) {
  const en = locale === "en";
  const detail = en ? projectDetailEn[project.slug] : project.detail;
  const home = en ? `${SITE_URL}/en` : SITE_URL;
  const pagePath = en ? `/en/projects/${project.slug}` : `/projects/${project.slug}`;
  const hasLiveWidget = !!project.liveWidget || project.slug === "fr24-receiver";
  const parts = project.detail && detail ? buildProjectOutline(project.detail, detail) : [];
  const hasToc = !!project.detail && needsToc(project.detail, parts);

  return (
    <PageShell locale={locale} backHref={(en ? "/en/projects" : "/projects") as Route} backLabel={en ? "Back to work" : "返回作品集"}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: en ? "Home" : "首頁", item: home },
            { "@type": "ListItem", position: 2, name: en ? "Work" : "製作物", item: `${home}/projects` },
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
              className={`w-full h-auto ${project.imageDark ? "in-data-[theme=dark]:hidden" : "in-data-[theme=dark]:brightness-90"}`}
            />
            {project.imageDark && (
              // 深色那張不 eager／high：淺色訪客不該為它付流量（display:none 的 eager 圖照樣會下載）；深色訪客它在首屏，lazy 會在版面排好後立刻抓
              <Image
                src={project.imageDark}
                alt=""
                aria-hidden
                width={1600}
                height={900}
                sizes="(width < 1152px) calc(100vw - 3rem), 1104px"
                className="w-full h-auto hidden in-data-[theme=dark]:block"
              />
            )}
          </div>
        </ViewTransition>
      )}

      <div className={hasToc ? "lg:grid lg:grid-cols-[minmax(0,1fr)_13rem] lg:gap-x-14" : ""}>
        <div className="min-w-0">
          {/* Intro */}
          {/* 2026-11-29 美編：文字段落收到 PROSE 寬（約跟文章頁一樣，一行四十幾個字）；截圖、架構圖、數字照舊滿版——寬的是畫面、窄的是文字 */}
          <p className={`${PROSE} text-[15px] sm:text-sm font-light text-(--text) leading-[1.9] sm:leading-relaxed mb-4`}>
            {detail ? detail.intro : en ? project.description : project.descriptionZh}
          </p>
          {!detail && !en && (
            <p className={`${PROSE} text-xs font-light text-(--muted) leading-relaxed mb-4`}>
              {project.description}
            </p>
          )}

          <ProjectSummary project={project} en={en} className={`${PROSE} mt-8`} />

          {/* 課程作品的「線上版」：client 元件自己跟 /api 要資料（作品頁是預先產生的靜態頁）。英文版介面還沒翻，改成連到中文頁 */}
          {!en && project.liveWidget === "jpy-rate" && <WidgetBoundary><JpyRateLive /></WidgetBoundary>}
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

          {hasToc && <ProjectTocInline parts={parts} en={en} className={`${PROSE} mt-10`} />}

          <ProjectArticle parts={parts} locale={locale} />

          {detail?.context && (
            <p className="text-xs font-light text-(--muted) mt-14 pt-6 border-t border-(--border)">
              <span className={`block ${PROSE}`}>{detail.context}</span>
            </p>
          )}

          <ProjectFooterNav project={project} en={en} />
        </div>
        {hasToc && <ProjectTocAside parts={parts} en={en} />}
      </div>
    </PageShell>
  );
}
