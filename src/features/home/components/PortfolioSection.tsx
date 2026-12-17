// Server Component：卡片在 server 產生 HTML，projects.ts（含詳細頁才用到的長篇說明、
// 架構圖）不再進首頁的 client bundle。互動只有 tag 篩選（ProjectFilter）。
//
// 兩種版本（2026-12-07 首頁改版第二批 #3，使用者選「獨立頁」）：
//   variant="featured"（預設，首頁）：FEATURED_SLUGS 那幾件交給 HomeWork（2026-12-08 第二輪：旗艦一件＋3 列精簡作品列）＋「看全部作品 →」
//   variant="all"（/projects、/en/projects）：全部作品＋tag 篩選，沒有標題（頁面自己有 <h1>）、不再收合（頁面就是要看全部）
import { ViewTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { projects, personalProjects, courseProjects, listedProjects } from "@/features/projects/lib/projects";
import Reveal from "@/shared/ui/Reveal";
import { GitHubIcon } from "@/shared/ui/icons";
import TagBadge from "@/shared/ui/TagBadge";
import StatusBadge from "@/features/projects/components/StatusBadge";
import ProjectHighlight from "@/features/projects/components/ProjectHighlight";
import RadarCardChart from "@/features/radar/components/RadarCardChart";
import ProjectFilter, { type FilterGroup } from "@/features/home/components/ProjectFilter";
import HomeWork, { type WorkItem } from "@/features/home/components/HomeWork";
import { imageAlt } from "@/features/projects/lib/image-alt";
import { projectCover } from "@/features/projects/lib/project-covers";
import type { Route } from "next";
import { localeHref, type Locale } from "@/shared/i18n/config";
import { tagLabel } from "@/features/projects/lib/tag-en";

// 英文首頁（/en，2026-12-01 雙語版）也用這個區塊：卡片換成英文標題、英文說明、英文成果；有英文作品頁的連英文版（localeHref）。
// 卡片的 ViewTransition 名稱兩種語言一樣（中英文是不同的 root layout，不會同時出現）。

// 篩選列：2 個以上作品用到的 tag 直接列出（多的排前面），只出現一次的收進「更多」。
// 2026-11-09 作品加到 13 個、tag 變 42 個，全部攤開桌機要排 5 行。
const tagCounts = new Map<string, number>();
for (const tag of [...personalProjects, ...courseProjects].flatMap((p) => p.tags)) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
const byCountThenName = ([a, ca]: [string, number], [b, cb]: [string, number]) => cb - ca || a.localeCompare(b, "en");
const sortedTags = [...tagCounts].sort(byCountThenName);
const mainTags = sortedTags.filter(([, c]) => c >= 2).map(([t]) => t);
const moreTags = sortedTags
  .filter(([, c]) => c < 2)
  .map(([t]) => t)
  .sort((a, b) => a.localeCompare(b, "en"));

function ProjectCard({
  project,
  index,
  locale,
}: {
  project: (typeof projects)[0];
  index: number;
  locale: Locale;
}) {
  const en = locale === "en";
  // 淡入（Reveal 的 translate）跟 hover 上浮（卡片本身的 translate）分在兩層，互不覆蓋
  // min-w-0（Reveal、卡片兩層都要）：讓卡片能縮到螢幕寬，裡面不換行的「英文 · 日文」才會截斷，
  // 不然整頁被撐得比手機螢幕寬（2026-11-24 在 360px 實測 401px，頂端導覽列跟著變寬、選單按鈕被擠出畫面）
  // 2026-11-24 手機精簡版（使用者：「手機每次要滑到最底下都很久」，首頁 14.6 個螢幕、作品集一區就 9 個）：
  // 640px 以下改成「左邊小縮圖＋右邊標題、兩行說明、前 3 個 tag」，英文說明、成果、「查看詳情」只在 sm 以上顯示。
  // 整張卡片本來就是連結，點了進詳細頁看完整內容
  // cover 的 SVG 是 repo 裡寫死的字串（不含任何使用者資料），所以下面用 dangerouslySetInnerHTML 是安全的
  // 手繪示意圖裡的字是中文（SVG 文字），英文版先用作品頁那張截圖（2026-12-01；示意圖要另外做英文版）
  const cover = en ? undefined : projectCover(project.slug);
  const screenshot = project.image && (
    <>
      <Image
        src={project.image}
        alt={en ? `${project.title} screenshot` : (project.imageAlt ?? imageAlt(project.image, `${project.titleZh} 截圖`))}
        fill
        className={`object-cover grayscale-[10%] group-hover:grayscale-0 ${project.imageDark ? "in-data-[theme=dark]:hidden" : "in-data-[theme=dark]:brightness-90"} transition-[filter] duration-500`}
        sizes="(width <= 768px) 100vw, 50vw"
      />
      {project.imageDark && (
        <Image
          src={project.imageDark}
          alt=""
          aria-hidden
          fill
          className="object-cover grayscale-[10%] group-hover:grayscale-0 hidden in-data-[theme=dark]:block transition-[filter] duration-500"
          sizes="(width <= 768px) 100vw, 50vw"
        />
      )}
    </>
  );
  return (
    <Reveal distance={28} delay={index * 0.1} margin={60} className="flex min-w-0">
      <div className="group relative flex-1 min-w-0 border border-(--border) bg-(--bg) rounded-sm p-4 sm:p-7 hover:border-(--accent) hover:-translate-y-1 transition-all duration-300 flex flex-col">
        <Link
          href={localeHref(locale, `/projects/${project.slug}` as Route)}
          className="absolute inset-0 z-0 rounded-sm"
          aria-label={en ? `View details: ${project.title}` : `查看「${project.titleZh}」詳情`}
        />
        <div className="absolute top-0 left-0 h-[2px] w-0 bg-(--accent) group-hover:w-full transition-all duration-500 rounded-t-sm" />

        <div className="relative z-10 flex flex-row items-start gap-4 sm:flex-col sm:items-stretch sm:gap-0 flex-1 pointer-events-none">
          {project.image && (
            <ViewTransition name={`project-image-${project.slug}`} share="morph" default="none">
              {/* 桌機的大圖（使用者：桌機不用改）。手機 display:none，lazy 圖不會下載 */}
              <div className="relative hidden sm:block overflow-hidden rounded-sm bg-(--surface) -mx-7 -mt-7 mb-5 aspect-video rounded-b-none">
                {project.slug === "fr24-receiver" ? (
                  // 雷達站：放作品頁同一份即時快照（RadarSnapshot 的卡片版，TODO R6／2026-12-02 改版），截圖只在抓不到資料時才出現
                  <RadarCardChart fallback={screenshot} />
                ) : cover ? (
                  // 手繪封面（features/projects/lib/project-covers.ts）：原本的截圖不好看的作品改用照內容重畫的示意圖，
                  // 只用網站的顏色變數，深色模式自動換色。實際截圖還是在作品頁
                  <div
                    role="img"
                    aria-label={en ? `${project.title} — illustration` : cover.alt}
                    className="absolute inset-0 [&>svg]:size-full"
                    dangerouslySetInnerHTML={{ __html: cover.svg() }}
                  />
                ) : (
                  screenshot
                )}
              </div>
            </ViewTransition>
          )}
          {/* 手機：左邊一個小圖示，截圖點進作品頁才看（2026-11-25 使用者：「截圖好醜，點進去再顯示截圖」
              「先畫，畫不出來再用 emoji」）：有畫好的 thumb 用圖，沒有才用 emoji */}
          {project.thumb ? (
            <div aria-hidden className="sm:hidden relative w-16 h-16 shrink-0 overflow-hidden rounded-sm">
              <Image src={project.thumb} alt="" fill className="object-cover" sizes="64px" />
            </div>
          ) : (
            <div
              aria-hidden
              className="sm:hidden w-16 h-16 shrink-0 grid place-items-center rounded-sm bg-(--surface) text-[30px] leading-none select-none"
            >
              {project.icon}
            </div>
          )}
          <div className="flex flex-col flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-start justify-between mb-2 sm:mb-4">
            <div className="flex-1 min-w-0">
              {/* 桌機：原本的「日文小字＋狀態 → 中文標題 → 英文」（使用者：桌機不用改） */}
              <div className="hidden sm:flex items-center gap-2 mb-1 flex-wrap">
                <p lang="ja" className="text-xs tracking-[0.25em] text-(--muted) font-mono">{project.titleJa}</p>
                <StatusBadge status={project.status} locale={locale} />
              </div>
              {/* 跟 /projects/[slug] 的 <h1> 同名，點進詳細頁時標題會 morph 過去 */}
              {/* items-baseline：狀態標籤對齊標題第一行的文字（2026-11-25 使用者：「藍底的完成飄掉了，沒有對齊」，原本 items-start＋mt-0.5 偏下） */}
              <div className="flex items-baseline gap-2">
                <ViewTransition name={`project-title-${project.slug}`} share="morph" default="none">
                  <h3 className="text-base 3xl:text-lg font-light text-(--text) leading-snug group-hover:text-(--accent) transition-colors">
                    {en ? project.title : project.titleZh}
                  </h3>
                </ViewTransition>
                {/* 手機：狀態跟中文標題同一行；課程專題那一區的標題已經寫了，不再重複「課程專題」（會把標題擠成兩行） */}
                {project.status !== "課程專題" && (
                  <span className="sm:hidden shrink-0">
                    <StatusBadge status={project.status} locale={locale} />
                  </span>
                )}
              </div>
              {!en && <p className="hidden sm:block text-xs text-(--muted) font-light mt-0.5">{project.title}</p>}
              {/* 手機（使用者：「中文大字、英文備註、最後才是日文」）：英文 · 日文併一行；放不下就換行完整顯示，不截斷（2026-12-10 健檢：英文名被截成「FoodLens Advisor…」） */}
              <p className="sm:hidden mt-1 flex flex-wrap items-baseline gap-x-2 text-xs text-(--muted) font-light">
                {!en && (
                  <>
                    <span className="min-w-0 text-pretty">{project.title}</span>
                    <span aria-hidden className="shrink-0">·</span>
                  </>
                )}
                <span lang="ja" className="tracking-[0.15em] font-mono min-w-0">{project.titleJa}</span>
              </p>
            </div>
            {project.github && (
              <a
                href={project.github}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:block pointer-events-auto relative z-20 text-(--border) hover:text-(--accent) transition-colors ml-2 p-1 -mr-1 -mb-1 shrink-0"
                aria-label="GitHub"
              >
                <GitHubIcon />
              </a>
            )}
            {!project.github && (en ? project.sourceNoteEn : project.sourceNote) && (
              <span className="hidden sm:block relative z-20 text-xs text-(--muted) font-light ml-2 shrink-0">{en ? project.sourceNoteEn : project.sourceNote}</span>
            )}
          </div>

          {/* 中文說明（主） */}
          <p className="text-sm sm:text-[13px] 3xl:text-sm font-light text-(--text) leading-relaxed mb-2 line-clamp-2 sm:line-clamp-none">
            {en ? project.description : project.descriptionZh}
          </p>
          {/* 2026-11-30（美編，使用者選「兩個都做」）：桌機首頁作品集 4,904px（5.4 個畫面），每張卡中英說明、中英成果各寫一次。
              首頁只留中文說明＋中文成果，英文說明跟英文成果在作品頁；標題的「中文 · English」照舊 */}
          <ProjectHighlight project={project} zhOnly locale={locale} className="hidden sm:block text-xs mt-2 mb-4" />

          {/* Tags */}
          <div className="flex flex-wrap gap-1.5 mt-auto sm:mb-3">
            {project.tags.map((tag, i) => (
              <TagBadge key={tag} className={i >= 3 ? "hidden sm:inline" : ""}>
                {tagLabel(tag, en)}
              </TagBadge>
            ))}
          </div>

          <p className="hidden sm:block text-xs text-(--muted) group-hover:text-(--accent) transition-colors font-mono">
            {en ? "View details →" : "查看詳情 · View Details →"}
          </p>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

function SectionLabel({ label, labelZh, en }: { label: string; labelZh: string; en: boolean }) {
  return (
    <Reveal from="left" duration={0.5} margin={60} className="flex items-center gap-4 mb-6">
      <div className="w-5 h-[1px] bg-(--accent)" />
      {/* 手機只放中文（英文太長會把「· 課程專題」擠到第二行）；桌機維持原本「英文 · 中文」 */}
      <p className="text-xs tracking-[0.18em] sm:tracking-[0.3em] text-(--accent) uppercase font-mono">
        {en ? (
          <span className="whitespace-nowrap">{label}</span>
        ) : (
          <>
            <span className="hidden sm:inline">{label} &nbsp;·&nbsp; </span>
            <span className="whitespace-nowrap">{labelZh}</span>
          </>
        )}
      </p>
    </Reveal>
  );
}

// 首頁精選（2026-12-07 第二批 #3；2026-12-08 第二輪起前兩件是旗艦：桌機 kbs0830-web、手機 fr24-receiver，見 HomeWork）：使用者 2026-11-25 選的「自架 FR24 雷達站、個人網站（本站）」排最前，
// 後面兩件挑「不同種類」：Web＋資料視覺化（台灣選舉地圖，有可玩的工具頁）、硬體（自走車，全國專題競賽佳作）。
// 2026-12-17 使用者同意 SignalForge（最新、邊緣運算智慧號誌課程專題）放首頁精選：版面是「1 旗艦＋3 列」固定 4 件，換掉自走車（2024 年作品、全國專題競賽佳作，仍在 /projects）；
// FoodLens 原本排第三，專案已廢棄（GitHub 已封存），2026-12-07 使用者決定換成選舉地圖；使用者要換改這一行（slug 對得到 projects.ts 才會顯示，hidden 的自動略過）
export const FEATURED_SLUGS = ["fr24-receiver", "kbs0830-web", "signalforge", "election-map"];
// 寬螢幕（3xl，≥1920）多一排的作品（2026-12-14，使用者在 2560 看：「首頁內容有點少ㄟ!」）：作品列在那裡變成三欄封面卡，
// 精選 4 件扣掉旗艦是 3 張，再補 3 張湊兩排。其餘個人作品都停止維護（FoodLens、報名系統）或隱藏（FRC），所以挑三個有完整案例、有手繪封面的課程專題
export const WIDE_EXTRA_SLUGS = ["yen-rate-analyzer", "lukou-pailei", "sql-analysis"];

const toItems = (list: typeof projects, locale: Locale) =>
  list.map((p, i) => ({ slug: p.slug, tags: p.tags, card: <ProjectCard project={p} index={i} locale={locale} /> }));

// grid-cols-1 要明確寫：沒寫的話手機那一欄是 auto，會被卡片裡不換行的「英文 · 日文」撐寬，
// 整頁變得比螢幕寬（2026-11-24 在 360px 實測 401px，固定在頂端的導覽列跟著變寬、選單按鈕被擠出畫面）
const groupsFor = (locale: Locale): FilterGroup[] => [
  {
    key: "personal",
    className: "mb-10 md:mb-16",
    gridClassName: "grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-5",
    label: <SectionLabel label="Personal Projects" labelZh="個人專案" en={locale === "en"} />,
    items: toItems(personalProjects, locale),
  },
  {
    key: "course",
    className: "",
    gridClassName: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5",
    label: <SectionLabel label="Course Projects" labelZh="課程專題" en={locale === "en"} />,
    items: toItems(courseProjects, locale),
    // 首頁時代的「先露一排、其他按顯示全部」（mobileLimit／desktopLimit，2026-11-30 美編）拿掉了：/projects 就是要看全部
  },
];

export default function PortfolioSection({ locale = "zh-Hant", variant = "featured" }: { locale?: Locale; variant?: "featured" | "all" }) {
  const en = locale === "en";
  if (variant === "all") {
    // /projects：沒有標題（PageShell 的 <h1>）；id="portfolio" 留著（E2E、舊的 #portfolio 錨點、技能 chip 的 ?tag= 都認這個 id）
    return (
      <section id="portfolio" aria-label={en ? "All projects" : "全部作品"}>
        <ProjectFilter tags={mainTags} moreTags={moreTags} groups={groupsFor(locale)} />
        <Reveal delay={0.3} distance={0}>
          <p className="text-xs text-(--muted) font-light mt-10 text-center">
            {en ? "Coursework lives in a private repo." : "課堂練習放在私人 repo，沒有公開 · Coursework lives in a private repo."}
          </p>
        </Reveal>
      </section>
    );
  }
  const pick = (slugs: string[]) => slugs.flatMap((s) => listedProjects.filter((p) => p.slug === s));
  const wide = new Set(WIDE_EXTRA_SLUGS);
  const items: WorkItem[] = [...pick(FEATURED_SLUGS), ...pick(WIDE_EXTRA_SLUGS)].map((p) => ({
    slug: p.slug,
    href: localeHref(locale, `/projects/${p.slug}` as Route),
    title: en ? p.title : p.titleZh,
    sub: en ? undefined : p.title,
    desc: en ? p.description : p.descriptionZh,
    highlight: (en ? p.highlight : p.highlightZh) ?? "",
    thumb: p.thumb,
    icon: p.icon,
    image: p.image,
    imageDark: p.imageDark,
    imageAlt: en ? `${p.title} screenshot` : (p.imageAlt ?? imageAlt(p.image ?? "", `${p.titleZh} 截圖`)),
    // 手繪示意圖的字是中文，英文首頁用截圖（跟 /projects 卡片同一套規則）
    cover: en ? undefined : (() => { const c = projectCover(p.slug); return c && { svg: c.svg() }; })(),
    wide: wide.has(p.slug),
    // 年份只取 period（每個 period 都有寫出處：about.ts 時間軸、git 紀錄…）；沒有 period 的作品不寫年份（2026-12-14 麻糬 H3）
    year: /\d{4}/.exec(p.period?.zh ?? "")?.[0],
    tech: p.tags.slice(0, 3),
  }));
  return (
    <HomeWork
      locale={locale}
      items={items}
      allHref={localeHref(locale, "/projects")}
      allLabel={en ? `All ${listedProjects.length} projects →` : `看全部 ${listedProjects.length} 件作品 →`}
    />
  );
}
