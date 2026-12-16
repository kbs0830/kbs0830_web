// Server Component；互動只有複製 Email（CopyEmailButton）跟磁吸效果（Magnetic），兩地時刻在 ContactRoute
//
// 2026-11-27（TODO M16，使用者：「按下連絡先的時候頁面自動往下以外還要放大滿版有視覺衝擊」；決定「1 保留 2 做」）：
//   - 整區是一整個螢幕高的色塊（.contact-stage）：淺色模式是淡藍灰的和紙色、深色模式是偏藍的墨色。
//     2026-11-28 使用者：「連絡先太黑了，太突兀了」→ 原本淺色模式也整區反白成深墨（data-theme="dark"），拿掉了
//   - 底部留 pb-24：右下角「↑ 回頂端」（bottom-8＋40px 高）不會蓋到最底下的航線（2026-11-28 使用者：被右下角的按鈕擋住）
//   - 捲到時從內縮的圓角卡片推成滿版（globals.css .contact-stage，CSS 捲動動畫，區塊填滿螢幕時剛好展開完）。
//     NavBar／封面的「聯絡我」只負責捲下來，展開是捲動自己播的；用滾輪捲的人也看得到
//   - 標題保留「連絡先 · Get in Touch」（決定 1），放大；Email 當主角；最底下高雄 → 福岡的航線收尾
// 2026-12-07 首頁改版第二批 #5：「一整屏（約 900px）」縮成約 450px 的一條——訪客 49% 十秒內離開、只有 16% 捲到底，
//   最底下不需要一整屏；保留 Email（主角）、社群、高雄 ✈ 福岡航線。拿掉 min-h-svh、說明句留一行（中文頁的英文那句拿掉）、標題縮小。
//   捲動展開動畫（.contact-stage）照留：區塊整個進到畫面時剛好展開完，短區塊一樣成立
// 信箱 EMAIL＝系統信箱 otemon（使用者 2026-11-30：「Contact 跟 llms.txt 也改 otemon」，之後全站都改；值在 site.config.ts）
import type { ReactNode } from "react";
import Magnetic from "@/shared/ui/Magnetic";
import Underline, { underlineLinkClass } from "@/shared/ui/Underline";
import { GitHubIcon, InstagramIcon, LinkedInIcon } from "@/shared/ui/icons";
import Eyebrow from "@/shared/ui/Eyebrow";
import Mascot from "@/shared/ui/Mascot";
import SectionNo from "@/features/home/components/SectionNo";
import CopyEmailButton from "@/features/home/components/CopyEmailButton";
import ContactRoute from "@/features/home/components/ContactRoute";
import { GITHUB_URL, INSTAGRAM_URL, LINKEDIN_URL, EMAIL } from "@/shared/site/site";
import { HOME_WIDTH } from "@/shared/layout/home-width";
import type { Locale } from "@/shared/i18n/config";

// 手機點擊範圍（2026-12-07 A21s／桌機 390px 量到文字連結只有 28px 高）：用透明偽元素把可點區上下各撐 8px（≥ 44px），版面與底線位置不變
const linkClass = `${underlineLinkClass} text-(--muted) hover:text-(--text) max-sm:after:absolute max-sm:after:-inset-y-2.5 max-sm:after:inset-x-0 max-sm:after:content-['']`;

// 「下載履歷 · Resume」按鈕 2026-11-05 依使用者要求先隱藏（public/resume.pdf 照常在部署時自動重印）。
// 要恢復：把下面這行加回 links 最前面，並 import DownloadIcon
//   { href: "/resume.pdf", label: "下載履歷 · Resume", icon: <DownloadIcon />, download: true },
const links: { href: string; label: string; icon: ReactNode; download?: boolean; rel?: string }[] = [
  { href: GITHUB_URL, label: "GitHub", icon: <GitHubIcon size={15} /> },
  { href: LINKEDIN_URL, label: "LinkedIn", icon: <LinkedInIcon size={15} />, rel: "me noopener noreferrer" },
  // Facebook 2026-11-05 依使用者要求先隱藏；要恢復：加回這行並 import FacebookIcon、FACEBOOK_URL
  //   { href: FACEBOOK_URL, label: "Facebook", icon: <FacebookIcon /> },
  { href: INSTAGRAM_URL, label: "Instagram", icon: <InstagramIcon /> },
];

// 英文首頁（/en，2026-12-01 雙語版）：標題、說明只放英文；信箱照舊只有 otemon（EMAIL）
export default function ContactSection({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja"; // 日文首頁（/ja，2026-12-02）
  return (
    <section id="contact" className="contact-stage relative flex bg-(--bg) text-(--text)">
      {/* pb-20：右下角「↑ 回頂端」（bottom-8＋40px 高）不會蓋到最底下的航線 */}
      {/* lg 以上兩欄（2026-12-14 八方討論共識 4／麻糬 H2：右半原本整片空白）：左邊標題＋Email＋社群，右邊放大版的高雄⇄福岡航線（同一個 ContactRoute，lg: 才變大） */}
      <div className={`contact-inner ${HOME_WIDTH} w-full mx-auto px-6 pt-10 sm:pt-16 pb-20 flex flex-col lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-x-16 3xl:gap-x-24 lg:items-center`}>
        <div className="relative flex flex-col">
          {/* 吉祥物ピコ（2026-12-16）像店門口的招牌公仔：手機、平板站在標題列右上（「05 — Contact」那一行右邊是空的）；lg 以上換到右欄航線上緣（下面那隻） */}
          <Mascot size={40} className="lg:hidden pointer-events-none absolute right-0 top-0 w-10 sm:w-12" />
          {/* 編號：中英文首頁 05（作品／工具／自介／記事之後），日文首頁沒有記事 → 04 */}
          <Eyebrow className="mb-4 sm:mb-5">
            <SectionNo n={ja ? 4 : 5} shift={!ja} /> — Contact
          </Eyebrow>
          <h2 className="contact-title font-serif font-light leading-[1.1] text-[clamp(2rem,8vw,3.5rem)] tracking-[0.01em] mb-4 sm:mb-5">
            {ja ? (
              <span className="block sm:inline">連絡先</span>
            ) : en ? (
              <span className="block sm:inline">Get in Touch</span>
            ) : (
              <>
                <span className="block sm:inline">連絡先</span>
                <span aria-hidden className="hidden sm:inline text-(--muted)"> · </span>
                <span className="block sm:inline">Get in Touch</span>
              </>
            )}
          </h2>
          {ja ? (
            <p className="font-light text-[0.9375rem] sm:text-base 3xl:text-lg max-w-xl leading-relaxed mb-6 sm:mb-8">
              共同制作や技術の話、あるいは AI・Web・飛行機の雑談まで、お気軽にメールをください。
            </p>
          ) : en ? (
            <p className="font-light text-[0.9375rem] sm:text-base 3xl:text-lg max-w-xl leading-relaxed mb-6 sm:mb-8">
              Collaborations, tech talk, or just a chat about AI, the web, or planes. My inbox is open.
            </p>
          ) : (
            <p className="font-light text-[0.9375rem] sm:text-base 3xl:text-lg max-w-xl leading-relaxed break-keep mb-6 sm:mb-8">
              想合作、聊技術，或只是聊聊 AI、網頁跟飛機，都歡迎寫信來。
            </p>
          )}

          {/* Email 是主角：大字，點一下複製；其他連結小字放下面。
              字級跟著這一欄的寬度（cqi）走，整行（圖示＋信箱）剛好塞得下：2026-11-30 換成較長的系統信箱（23 字）後，
              原本的 6.5vw 在 390px 貼到螢幕右緣、320px 超出畫面。÷14 ≈ 這個信箱實測的寬度（13.8em，含圖示）；換更長的信箱要重算。
              展開動畫用 clip-path，不改版面寬度，所以捲動時字級不會跟著變 */}
          <div className="@container">
            <CopyEmailButton
              email={EMAIL}
              className="group relative inline-flex items-center gap-3 sm:gap-4 pb-2 max-sm:min-h-11 text-[clamp(1.125rem,calc((100cqi_-_1rem)/14),3rem)] font-light tracking-wide text-(--text) hover:text-(--accent) transition-colors whitespace-nowrap [&>svg]:size-[0.7em]"
            />
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-3 mt-5 sm:mt-6">
            {links.map(({ href, label, icon, download, rel }) => (
              <Magnetic key={href}>
                <a
                  href={href}
                  className={linkClass}
                  {...(download ? { download: true } : { target: "_blank", rel: rel ?? "noopener noreferrer" })}
                >
                  {icon}
                  {label}
                  <Underline />
                </a>
              </Magnetic>
            ))}
          </div>
        </div>

        <div className="relative mt-8 sm:mt-10 lg:mt-0">
          {/* lg 以上：ピコ站在航線那條橫線上、靠右（絕對定位，不改版面） */}
          <Mascot size={56} className="max-lg:hidden pointer-events-none absolute right-0 bottom-full mb-1 w-14 3xl:w-16" />
          <ContactRoute />
        </div>
      </div>
    </section>
  );
}
