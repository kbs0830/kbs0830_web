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
import { flagshipCover } from "@/features/home/lib/flagship-cover";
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
  /** 手繪示意圖（features/projects/lib/project-covers.ts，中文首頁才有）：寬螢幕的作品卡優先用它，沒有才用 image */
  cover?: { svg: string };
  /** 年份（lg 以上作品列）：只取 projects.ts 的 period（有出處的才有），沒有就不寫 */
  year?: string;
  /** 技術（lg 以上作品列）：tags 前 3 個 */
  tech: string[];
  /** 只在寬螢幕（3xl，≥1920）顯示的作品：那裡作品列變成三欄封面卡，多放一排（2026-12-14） */
  wide?: boolean;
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
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-sm bg-(--surface) text-[1.625rem] leading-none select-none ${className}`}>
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

// 寬螢幕（3xl）作品卡的封面：手繪示意圖優先（跟 /projects 的卡片同一張），沒有就用 project.image。
// 1919 以下 display:none——next/image 預設 lazy，不顯示的圖不會下載，手機與筆電的流量不變
function WideCover({ item }: { item: WorkItem }) {
  if (item.cover)
    return (
      // 封面在連結裡面：標題已經是連結的名字，圖不再念一次（aria-hidden）
      <span
        aria-hidden
        className="hidden 3xl:block relative aspect-video bg-(--surface) [&>svg]:absolute [&>svg]:inset-0 [&>svg]:size-full"
        dangerouslySetInnerHTML={{ __html: item.cover.svg }}
      />
    );
  if (!item.image) return null;
  // 作品封面（/cover/）外圍有截圖框，放大裁掉；其他照片（FRC 現場照）照原比例裁
  const framed = item.image.includes("/cover/");
  return (
    <span aria-hidden className="hidden 3xl:block relative aspect-video overflow-hidden bg-(--surface)">
      <Image
        src={item.image}
        alt=""
        fill
        className={`object-cover ${framed ? "scale-[1.17]" : ""} ${item.imageDark ? "in-data-[theme=dark]:hidden" : "in-data-[theme=dark]:brightness-90"}`}
        sizes="(width >= 120rem) 34vw, 1px"
      />
    </span>
  );
}

// 卡片、列的無障礙名稱跟作品集頁一樣（e2e/project-detail.spec 用這個名字找連結）；日文連到英文頁要講
const detailsLabel = (title: string, locale: Locale) =>
  locale === "ja" ? `${title}の詳細（英語）` : locale === "en" ? `View details: ${title}` : `查看「${title}」詳情`;

function Flagship({ item, locale, className, reveal = true }: { item: WorkItem; locale: Locale; className: string; reveal?: boolean }) {
  const m = METRICS[item.slug]?.[locale];
  const crop = COVER_CROP[item.slug] ?? COVER_CROP.default;
  const flag = item.slug === DESKTOP_FLAGSHIP ? flagshipCover(locale) : undefined;
  const en = locale === "en";
  const ja = locale === "ja";
  // reveal=false（手機那張，2026-12-14）：手機 Hero 縮短後第一屏底部要露出這張卡的上緣（「看得出下面還有東西」），
  // 淡入要等卡片進到視窗裡 60px 才開始、露出的那一小截會是透明的 → 手機這張不淡入，直接顯示
  const Wrap = reveal ? Reveal : Plain;
  return (
    <Wrap distance={24} margin={60} className={className}>
      <div className="group relative grid md:grid-cols-[1.1fr_1fr] border border-(--border) rounded-sm bg-(--bg) overflow-hidden hover:border-(--accent) transition-colors">
        <Link
          href={item.href}
          hrefLang={ja ? "en" : undefined}
          data-track={`home-flagship-${item.slug}`}
          className="absolute inset-0 z-10 rounded-sm"
          aria-label={detailsLabel(item.title, locale)}
        />
        {flag ? (
          // 本站：畫「這個網站怎麼跑」的示意圖，不放 Hero 截圖（即時面板的數字每天變，截圖隔天就過期；見 flagship-cover.ts）
          <div className="relative aspect-[16/7] sm:aspect-video md:aspect-auto md:min-h-72 bg-(--surface)">
            <div role="img" aria-label={flag.alt} className="absolute inset-0 p-2 3xl:p-4 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: flag.svg }} />
          </div>
        ) : item.image && (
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
          <p className="text-[0.75rem] 3xl:text-[0.8125rem] tracking-[0.25em] uppercase font-mono text-(--accent) mb-3">{ja ? "代表作" : en ? "Flagship" : "代表作 · Flagship"}</p>
          <h3 className="text-xl sm:text-2xl 3xl:text-3xl font-light font-serif text-(--text) leading-snug group-hover:text-(--accent) transition-colors">{item.title}</h3>
          {item.sub && <p className="mt-1 text-xs 3xl:text-sm font-light text-(--muted)">{item.sub}</p>}
          <p className="hidden sm:block mt-4 text-sm 3xl:text-[0.9375rem] font-light leading-relaxed text-(--text) text-pretty">{item.desc}</p>
          {item.slug === MOBILE_FLAGSHIP && <HomeRadarTotal locale={locale} />}
          {m && (
            <div className="mt-3 sm:mt-6 pt-3 sm:pt-4 border-t border-(--border)">
              <p className="text-xs 3xl:text-sm font-light text-(--muted)">{m.label}</p>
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
          <p className="hidden sm:block sm:mt-auto sm:pt-6 text-xs 3xl:text-sm font-mono text-(--muted) group-hover:text-(--accent) transition-colors">
            {ja ? "詳細（英語）→" : en ? "Read the case study →" : "查看詳情 →"}
          </p>
        </div>
      </div>
    </Wrap>
  );
}

function Plain({ className, children }: { className: string; children: React.ReactNode; distance?: number; margin?: number }) {
  return <div className={className}>{children}</div>;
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
    // cv-auto 的預估高度：手機約 950、桌機約 1,000（2026-12-08 量的）；寬螢幕兩排封面卡約 1,600～1,900（2026-12-14，2560 量 1,900，用 rem 跟著放大）
    <section id="portfolio" className="cv-auto [--cv-h:950px] md:[--cv-h:1000px] 3xl:[--cv-h:95rem] pt-10 sm:pt-16 3xl:pt-8 pb-8 sm:pb-16 md:pb-20">
      <div className={`${HOME_WIDTH} mx-auto px-6`}>
        <Reveal className="mb-6 md:mb-10">
          <Eyebrow className="mb-4">01 — Work</Eyebrow>
          <RevealHeading
            text={ja ? "製作物" : en ? "Work" : "製作物 · Portfolio"}
            className="text-3xl sm:text-4xl 3xl:text-5xl font-light text-(--text) sm:mb-3 font-serif"
          />
          <p className="max-sm:hidden text-sm 3xl:text-[0.9375rem] font-light text-(--muted)">
            {ja ? "自分で作ったものから、いくつか。" : en ? "A few things I built on my own. The rest are one click away." : "挑幾件自己做的作品，其他在作品頁。"}
          </p>
        </Reveal>

        {desk && <Flagship item={desk} locale={locale} className="hidden sm:block" />}
        {mobile && <Flagship item={mobile} locale={locale} className="sm:hidden" reveal={false} />}

        {/* 作品列：手機列高 ≥ 64px（整列可點）。另一個裝置的旗艦在這裡變成一列（max-sm:hidden／sm:hidden）
            寬螢幕（3xl，≥1920，2026-12-14 使用者在 2560 看：「首頁內容有點少ㄟ!」）：同一份清單變成三欄封面卡（封面 16:9＋標題＋兩行成果），
            再多一排只在寬螢幕出現的作品（item.wide）。1919 以下（含手機）的版面一個 class 都沒變：3xl 以外的樣式照舊、封面圖 display:none 不會下載 */}
        <Reveal delay={0.1} distance={16} margin={60}>
          {/* 分隔線：上框在 ul、每列自己畫底線（不用 divide-y：它是「最後一個子元素以外」都畫，後面接著 display:none 的寬螢幕作品時，
              最後一列會多一條線、高 1px——手機 390 前後對照抓到的） */}
          <ul className="mt-4 sm:mt-6 border-t border-(--border) 3xl:mt-8 3xl:grid 3xl:grid-cols-3 3xl:gap-6 3xl:border-t-0">
            {items.map((item) => {
              const show = item.wide ? "hidden 3xl:flex" : item.slug === DESKTOP_FLAGSHIP ? "sm:hidden" : item.slug === MOBILE_FLAGSHIP ? "max-sm:hidden 3xl:flex" : "3xl:flex";
              return (
                <li key={item.slug} className={`${show} border-b border-(--border) 3xl:border-b-0`}>
                  <Link
                    href={item.href}
                    hrefLang={ja ? "en" : undefined}
                    data-track={`home-work-${item.slug}`}
                    className="group flex items-center gap-4 sm:gap-5 min-h-16 py-3 sm:py-4 lg:-mx-4 lg:px-4 lg:my-1 lg:rounded-sm lg:border lg:border-transparent lg:hover:border-(--border) lg:hover:bg-(--surface) 3xl:mx-0 3xl:my-0 3xl:px-0 3xl:flex-1 3xl:flex-col 3xl:items-stretch 3xl:gap-0 3xl:py-0 3xl:border 3xl:border-(--border) 3xl:rounded-sm 3xl:bg-(--bg) 3xl:hover:bg-(--bg) 3xl:overflow-hidden 3xl:hover:border-(--accent) transition-colors"
                  >
                    <Thumb item={item} className="size-12 sm:size-14 3xl:hidden" />
                    <WideCover item={item} />
                    <span className="flex-1 min-w-0 3xl:px-6 3xl:pt-5 3xl:pb-6">
                      {/* 寬螢幕封面卡：年份＋技術放在標題上面一行 */}
                      <span className="hidden 3xl:block mb-2 font-mono text-[0.8125rem] text-(--muted) tracking-wide truncate">{[item.year, ...item.tech].filter(Boolean).join(" · ")}</span>
                      <span className="flex items-baseline gap-x-3 flex-wrap">
                        <span className="text-[0.9375rem] 3xl:text-lg font-light text-(--text) group-hover:text-(--accent) transition-colors">{item.title}</span>
                        {item.sub && <span className="hidden sm:inline text-xs 3xl:text-sm font-light text-(--muted)">{item.sub}</span>}
                      </span>
                      <span className="mt-0.5 3xl:mt-2 text-xs 3xl:text-sm font-light text-(--muted) leading-relaxed line-clamp-1 3xl:line-clamp-2">
                        {/* 雷達這一列（桌機；手機它是旗艦）放永不歸零的累計架次，不放 projects.ts 的解碼數 highlight（2026-12-09 使用者） */}
                        {item.slug === MOBILE_FLAGSHIP ? <HomeRadarTotal locale={locale} variant="row" /> : item.highlight}
                      </span>
                    </span>
                    {/* lg 以上：技術、年份補在中段（麻糬 H3：「每列補年份、技術標籤」；一句成果是上面那行 highlight） */}
                    <span className="hidden lg:block 3xl:hidden shrink-0 w-64 font-mono text-xs text-(--muted) tracking-wide text-right truncate">{item.tech.join(" · ")}</span>
                    <span className="hidden lg:block 3xl:hidden shrink-0 w-12 font-mono text-xs text-(--muted) text-right tabular-nums">{item.year}</span>
                    <span aria-hidden className="shrink-0 font-mono text-sm text-(--muted) group-hover:text-(--accent) lg:group-hover:translate-x-1 transition 3xl:hidden">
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
