// 首頁「01 — Work」（2026-12-08 首頁大改版第二輪，使用者決定的規格）。Server Component、零 JS（淡入是 <Reveal>）。
//   - 旗艦一件：桌機放「本站 kbs0830.com」、手機放「自家雷達」（使用者：「手機版呃我覺得旗艦放雷達」）。
//     靜態封面圖＋一個數字，不用 iframe／即時元件（雷達的即時圖表在作品頁跟 /radar）。
//     本站是「改前→改後」（部署停站秒數）；雷達原本也是（調整增益後的解碼數 0 → 6,663），
//     2026-12-08 晚上使用者：「不要寫解碼數，你就寫總共收到幾架」→ 改成累計架次（HomeRadarTotal，每分鐘更新）；
//     12-09 使用者：「永不歸零」，而且桌機作品列的雷達那一列也改成同一個數字（原本寫「0 → 6,663」解碼數）
//   - 下面 3 列精簡作品列（縮圖小方塊＋標題＋一行成果）：另一個裝置的旗艦在這裡變成一列，所以兩種寬度都是「1 旗艦＋3 列」
//   - 「看全部 N 件作品 →」
// 中文、英文首頁由 PortfolioSection 從 projects.ts 組資料；日文首頁由 JaHome 用日文說明組（作品頁連到英文版）。
// 兩個旗艦都在 HTML 裡、用 sm: 切換顯示（各自只有一張封面圖；next/image 預設 lazy，display:none 的那張不會下載）。
//
// 舊版（2026-12-07 第二批 #3）是 2×2 卡片；那時 lg 以上的「圖左字右」直式框把 16:9 的手繪示意圖縮在中間、上下一大片空白
// （機器人那張最明顯）——這版的列用正方形小圖示（project.thumb），旗艦用 16:9 框放 16:9 封面，不會再留白。
import Link from "next/link";
import Image from "next/image";
import type { Route } from "next";
import Reveal from "@/shared/ui/Reveal";
import RevealHeading from "@/shared/ui/RevealHeading";
import Eyebrow from "@/shared/ui/Eyebrow";
import HomeRadarTotal from "@/features/home/components/HomeRadarTotal";
import { HOME_WIDTH } from "@/shared/layout/home-width";
import type { Locale } from "@/shared/i18n/config";

export type WorkItem = {
  slug: string;
  href: Route;
  title: string;
  /** 標題下面的小字（中文版放英文名） */
  sub?: string;
  desc: string;
  /** 一行成果（作品列用） */
  highlight: string;
  thumb?: string;
  icon: string;
  image?: string;
  /** 深色模式的封面；有的話淺色那張在深色隱藏、這張在淺色隱藏（CSS 切換） */
  imageDark?: string;
  imageAlt: string;
};

// 旗艦的「改前 → 改後」：數字是 projects.ts 的 highlight 裡已經寫的（部署停站），這裡只拆成兩半排版。
// 雷達不在這裡：它放累計架次（HomeRadarTotal）
type Metric = { label: string; before: string; after: string };
const METRICS: Record<string, Record<Locale, Metric>> = {
  "kbs0830-web": {
    "zh-Hant": { label: "部署時的停站時間", before: "5～40 秒", after: "1～2 秒" },
    en: { label: "Downtime per deploy", before: "5–40 s", after: "1–2 s" },
    ja: { label: "デプロイ中の停止時間", before: "5〜40 秒", after: "1〜2 秒" },
  },
};

export const DESKTOP_FLAGSHIP = "kbs0830-web";
export const MOBILE_FLAGSHIP = "fr24-receiver";

function Thumb({ item, className }: { item: WorkItem; className: string }) {
  return item.thumb ? (
    // 圖示 jpg 是淺色底（#fafaf8）：淺色 multiply、深色反相＋轉色相再 screen，底色都融進 --surface，
    // 跟沒有圖示的那格（emoji＋--surface）看起來是同一種方塊（2026-12-08 Gemini：深色時白塊刺眼、三格底色不一）
    <span aria-hidden className={`relative block shrink-0 overflow-hidden rounded-sm isolate bg-(--surface) ${className}`}>
      <Image
        src={item.thumb}
        alt=""
        fill
        className="object-cover mix-blend-multiply in-data-[theme=dark]:invert in-data-[theme=dark]:hue-rotate-180 in-data-[theme=dark]:mix-blend-screen"
        sizes="56px"
      />
    </span>
  ) : (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-sm bg-(--surface) text-[26px] leading-none select-none ${className}`}>
      {item.icon}
    </span>
  );
}

// 封面裁切：作品封面是「截圖放在白框裡」的 16:9 圖。預設放大 1.17 倍把外框裁掉；
// 雷達（手機旗艦，卡片是 16:7）整張縮進去字太小，只放大「一天的節奏」柱狀圖那一段（圖上約 x 30～70%、y 15～40%）
const COVER_CROP: Record<string, { cls: string; sizes: string }> = {
  default: { cls: "scale-[1.17]", sizes: "(width < 768px) 100vw, 600px" },
  // 放大 2.3 倍、定點 16%（object-position 與 transform-origin 同一點）＝看到 y 約 93～397（900 高）：標題「一天的節奏」＋柱狀圖，不露出下面「近 30 天」。
  // 放大了圖就要抓大一號（230vw），不然 390 寬的圖放大 2.3 倍是糊的；原圖 1600 寬 webp 才 22 KB
  "fr24-receiver": { cls: "object-[50%_16%] origin-[50%_16%] scale-[2.3]", sizes: "230vw" },
};

// 卡片、列的無障礙名稱跟作品集頁一樣（e2e/project-detail.spec 用這個名字找連結）；日文連到英文頁要講
const detailsLabel = (title: string, locale: Locale) =>
  locale === "ja" ? `${title}の詳細（英語）` : locale === "en" ? `View details: ${title}` : `查看「${title}」詳情`;

function Flagship({ item, locale, className }: { item: WorkItem; locale: Locale; className: string }) {
  const m = METRICS[item.slug]?.[locale];
  const crop = COVER_CROP[item.slug] ?? COVER_CROP.default;
  const en = locale === "en";
  const ja = locale === "ja";
  return (
    <Reveal distance={24} margin={60} className={className}>
      <div className="group relative grid md:grid-cols-[1.1fr_1fr] border border-(--border) rounded-sm bg-(--bg) overflow-hidden hover:border-(--accent) transition-colors">
        <Link
          href={item.href}
          hrefLang={ja ? "en" : undefined}
          data-track={`home-flagship-${item.slug}`}
          className="absolute inset-0 z-10 rounded-sm"
          aria-label={detailsLabel(item.title, locale)}
        />
        {item.image && (
          // 封面圖（projects.ts 的 image）外圍有一圈白邊＋陰影的「截圖框」，放大 1.17 倍裁掉，只留畫面本身
          <div className="relative aspect-[16/7] sm:aspect-video md:aspect-auto md:min-h-72 overflow-hidden bg-(--surface)">
            <Image
              src={item.image}
              alt={item.imageAlt}
              fill
              className={`object-cover ${crop.cls} ${item.imageDark ? "in-data-[theme=dark]:hidden" : "in-data-[theme=dark]:brightness-90"}`}
              sizes={crop.sizes}
            />
            {item.imageDark && (
              <Image
                src={item.imageDark}
                alt=""
                aria-hidden
                fill
                className={`object-cover ${crop.cls} hidden in-data-[theme=dark]:block`}
                sizes={crop.sizes}
              />
            )}
          </div>
        )}
        <div className="flex flex-col p-5 sm:p-7 3xl:p-9">
          <p className="text-[11px] tracking-[0.25em] uppercase font-mono text-(--accent) mb-3">{ja ? "代表作" : en ? "Flagship" : "代表作 · Flagship"}</p>
          <h3 className="text-xl sm:text-2xl 3xl:text-3xl font-light font-serif text-(--text) leading-snug group-hover:text-(--accent) transition-colors">{item.title}</h3>
          {item.sub && <p className="mt-1 text-xs font-light text-(--muted)">{item.sub}</p>}
          <p className="hidden sm:block mt-4 text-sm 3xl:text-[15px] font-light leading-relaxed text-(--text) text-pretty">{item.desc}</p>
          {item.slug === MOBILE_FLAGSHIP && <HomeRadarTotal locale={locale} />}
          {m && (
            <div className="mt-3 sm:mt-6 pt-3 sm:pt-4 border-t border-(--border)">
              <p className="text-xs font-light text-(--muted)">{m.label}</p>
              <p className="mt-1 font-mono font-light text-xl sm:text-2xl 3xl:text-3xl tracking-tight whitespace-nowrap">
                <span className="sr-only">{ja ? "改善前" : en ? "Before:" : "改前"}</span>
                <span className="text-(--muted)">{m.before}</span>
                <span aria-hidden className="mx-2 sm:mx-3 text-(--muted)">→</span>
                <span className="sr-only">{ja ? "改善後" : en ? ", after:" : "，改後"}</span>
                <span className="text-(--accent)">{m.after}</span>
              </p>
            </div>
          )}
          {/* 手機不放這行（整張卡就是連結、下面作品列有 →；手機整頁 ≤ 4 屏） */}
          <p className="hidden sm:block sm:mt-auto sm:pt-6 text-xs font-mono text-(--muted) group-hover:text-(--accent) transition-colors">
            {ja ? "詳細（英語）→" : en ? "Read the case study →" : "查看詳情 →"}
          </p>
        </div>
      </div>
    </Reveal>
  );
}

export default function HomeWork({
  locale,
  items,
  allHref,
  allLabel,
}: {
  locale: Locale;
  /** 精選 4 件（含兩個旗艦），照作品列的顯示順序 */
  items: WorkItem[];
  allHref: Route;
  allLabel: string;
}) {
  const en = locale === "en";
  const ja = locale === "ja";
  const desk = items.find((i) => i.slug === DESKTOP_FLAGSHIP);
  const mobile = items.find((i) => i.slug === MOBILE_FLAGSHIP);
  return (
    // cv-auto 的預估高度：手機約 950、桌機約 1,000（2026-12-08 量的）
    <section id="portfolio" className="cv-auto [--cv-h:950px] md:[--cv-h:1000px] pt-10 sm:pt-16 3xl:pt-8 pb-8 sm:pb-16 md:pb-20">
      <div className={`${HOME_WIDTH} mx-auto px-6`}>
        <Reveal className="mb-6 md:mb-10">
          <Eyebrow className="mb-4">01 — Work</Eyebrow>
          <RevealHeading
            text={ja ? "製作物" : en ? "Work" : "製作物 · Portfolio"}
            className="text-3xl sm:text-4xl 3xl:text-5xl font-light text-(--text) sm:mb-3 font-serif"
          />
          <p className="max-sm:hidden text-sm 3xl:text-[15px] font-light text-(--muted)">
            {ja ? "自分で作ったものから、いくつか。" : en ? "A few things I built on my own. The rest are one click away." : "挑幾件自己做的作品，其他在作品頁。"}
          </p>
        </Reveal>

        {desk && <Flagship item={desk} locale={locale} className="hidden sm:block" />}
        {mobile && <Flagship item={mobile} locale={locale} className="sm:hidden" />}

        {/* 作品列：手機列高 ≥ 64px（整列可點）。另一個裝置的旗艦在這裡變成一列（max-sm:hidden／sm:hidden） */}
        <Reveal delay={0.1} distance={16} margin={60}>
          <ul className="mt-4 sm:mt-6 border-y border-(--border) divide-y divide-(--border)">
            {items.map((item) => {
              const show = item.slug === DESKTOP_FLAGSHIP ? "sm:hidden" : item.slug === MOBILE_FLAGSHIP ? "max-sm:hidden" : "";
              return (
                <li key={item.slug} className={show}>
                  <Link
                    href={item.href}
                    hrefLang={ja ? "en" : undefined}
                    data-track={`home-work-${item.slug}`}
                    className="group flex items-center gap-4 sm:gap-5 min-h-16 py-3 sm:py-4"
                  >
                    <Thumb item={item} className="size-12 sm:size-14" />
                    <span className="flex-1 min-w-0">
                      <span className="flex items-baseline gap-x-3 flex-wrap">
                        <span className="text-[15px] 3xl:text-base font-light text-(--text) group-hover:text-(--accent) transition-colors">{item.title}</span>
                        {item.sub && <span className="hidden sm:inline text-xs font-light text-(--muted)">{item.sub}</span>}
                      </span>
                      <span className="mt-0.5 text-xs font-light text-(--muted) leading-relaxed line-clamp-1">
                        {/* 雷達這一列（桌機；手機它是旗艦）放永不歸零的累計架次，不放 projects.ts 的解碼數 highlight（2026-12-09 使用者） */}
                        {item.slug === MOBILE_FLAGSHIP ? <HomeRadarTotal locale={locale} variant="row" /> : item.highlight}
                      </span>
                    </span>
                    <span aria-hidden className="shrink-0 font-mono text-sm text-(--muted) group-hover:text-(--accent) transition-colors">
                      →
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Reveal>

        <Reveal delay={0.2} distance={0} className="mt-6 sm:mt-8 flex justify-center">
          <Link
            href={allHref}
            hrefLang={ja ? "en" : undefined}
            data-track="home-all-projects"
            className="inline-flex items-center min-h-11 px-5 border border-(--border) rounded-sm text-sm font-light text-(--text) hover:border-(--accent) hover:text-(--accent) transition-colors"
          >
            {allLabel}
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
